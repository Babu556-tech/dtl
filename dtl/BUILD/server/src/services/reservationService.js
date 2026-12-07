const crypto = require('crypto');
const { Reservation, Inventory, Medicine, Facility, haversineDistance, withMongoTransaction } = require('../db/mongo');
const constants = require('../config/constants');
const { evaluateAvailability } = require('../domain/availability');
const { evaluateOpeningHours } = require('../domain/openingHours');
const { sendReservationPush } = require('./pushService');
const Notifier = require('../modules/notifications/notifier');

function generatePickupCode() {
  return crypto.randomInt(100000, 1000000).toString();
}

function generateAccessSecret() {
  return crypto.randomBytes(24).toString('hex');
}

function hashAccessSecret(secret) {
  return crypto.createHash('sha256').update(String(secret)).digest('hex');
}

function verifyAccessSecret(providedSecret, storedHash) {
  if (!providedSecret || !storedHash) return false;
  const candidateHash = hashAccessSecret(providedSecret);
  const a = Buffer.from(candidateHash, 'hex');
  const b = Buffer.from(String(storedHash), 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function getStaffFacilityIds(userId) {
  const facs = await Facility.find({ 'staff_members.user_id': userId }).select('id').lean();
  return new Set(facs.map(f => f.id));
}

async function releaseReservedQuantity(facilityId, medicineId, qty, session = null) {
  if (!qty || qty <= 0) return;
  await Inventory.findOneAndUpdate(
    { facility_id: facilityId, medicine_id: medicineId },
    [
      {
        $set: {
          reserved_quantity: {
            $max: [0, { $subtract: [{ $ifNull: ['$reserved_quantity', 0] }, qty] }]
          },
          version: { $add: [{ $ifNull: ['$version', 1] }, 1] }
        }
      }
    ],
    { updatePipeline: true, ...(session ? { session } : {}) }
  );
}

/**
 * Serverless-safe idempotent lazy expiry.
 * Transitions overdue pending/confirmed holds -> expired and releases reserved stock atomically.
 * Safe to invoke on every availability lookup, reserve request, or maintenance sweep.
 */
async function expireOverdueReservations({ facilityId = null, medicineId = null, now = new Date() } = {}) {
  const filter = {
    status: { $in: ['pending', 'confirmed'] },
    hold_expires_at: { $lte: now }
  };
  if (facilityId) filter.facility_id = facilityId;
  if (medicineId) filter.medicine_id = medicineId;

  const candidates = await Reservation.find(filter).select('id').limit(100).lean();
  if (!candidates.length) return 0;

  let expiredCount = 0;

  for (const candidate of candidates) {
    let expiredDoc = null;

    await withMongoTransaction(async (session) => {
      const opts = { returnDocument: 'after', ...(session ? { session } : {}) };
      const resDoc = await Reservation.findOneAndUpdate(
        {
          id: candidate.id,
          status: { $in: ['pending', 'confirmed'] },
          hold_expires_at: { $lte: now }
        },
        {
          $set: { status: 'expired', expired_at: now },
          $push: { status_history: { status: 'expired', at: now, by: 'lazy_expiry', reason: 'Reservation period expired' } }
        },
        opts
      );

      if (!resDoc) return;
      expiredDoc = resDoc;
      await releaseReservedQuantity(resDoc.facility_id, resDoc.medicine_id, resDoc.quantity, session);
    });

    if (expiredDoc) {
      expiredCount++;
      const [med, fac] = await Promise.all([
        Medicine.findOne({ id: expiredDoc.medicine_id }).lean(),
        Facility.findOne({ id: expiredDoc.facility_id }).lean()
      ]);

      Notifier.send({
        userId: expiredDoc.user_id,
        type: 'RESERVATION_EXPIRED',
        channel: 'sms',
        payload: {
          title: 'Reservation Expired',
          message: `Your reservation for ${med?.brand_name || 'medicine'} at ${fac?.name || 'pharmacy'} expired and stock was released.`,
          reservationId: expiredDoc.id
        }
      }).catch(() => {});

      sendReservationPush(expiredDoc.id, {
        title: 'Reservation Expired',
        body: `Your hold for ${med?.brand_name || 'medicine'} at ${fac?.name || 'pharmacy'} has expired.`
      }).catch(() => {});
    }
  }

  return expiredCount;
}

/**
 * Find up to 3 alternative verified pharmacies holding reservable stock for the same medicine
 * or exact same composition + strength + dosage form.
 */
async function findAlternativePharmacies({ medicineId, excludeFacilityId, userLat = 12.9298, userLng = 77.5838, quantity = 1, limit = 3 }) {
  const med = await Medicine.findOne({ id: medicineId }).lean();
  if (!med) return [];

  const candidateMeds = await Medicine.find({
    composition: med.composition,
    strength: med.strength,
    form: med.form
  }).lean();
  const medIds = candidateMeds.map(m => m.id);
  if (!medIds.includes(medicineId)) medIds.push(medicineId);
  const medMap = new Map(candidateMeds.map(m => [m.id, m]));
  medMap.set(med.id, med);

  const inventories = await Inventory.find({
    medicine_id: { $in: medIds },
    facility_id: { $ne: excludeFacilityId },
    status: { $in: ['in_stock', 'low'] }
  }).lean();

  if (inventories.length === 0) return [];
  const facIds = [...new Set(inventories.map(i => i.facility_id))];
  const facilities = await Facility.find({ id: { $in: facIds }, status: 'verified' }).lean();
  const facMap = new Map(facilities.map(f => [f.id, f]));

  const now = new Date();
  const matches = [];

  for (const inv of inventories) {
    const fac = facMap.get(inv.facility_id);
    const m = medMap.get(inv.medicine_id);
    if (!fac || !m) continue;

    const avail = evaluateAvailability({ inventory: inv, facility: fac, requestedQuantity: quantity, now });
    if (avail.state !== 'reservable') continue;

    const distanceKm = haversineDistance(userLat, userLng, fac.latitude, fac.longitude);
    matches.push({
      facility_id: fac.id,
      facility_name: fac.name,
      facility_type: fac.type,
      facility_address: fac.address,
      facility_phone: fac.phone,
      opening_hours: fac.opening_hours,
      today_hours: avail.todayHoursLabel,
      medicine_id: m.id,
      brand_name: m.brand_name,
      generic_name: m.generic_name,
      composition: m.composition,
      strength: m.strength,
      form: m.form,
      is_generic: Boolean(m.is_generic || fac.type === 'jan_aushadhi'),
      unit_price: inv.unit_price ?? m.price ?? null,
      available_quantity: avail.availableQuantity,
      freshness: avail.freshness,
      freshness_label: avail.freshnessLabel,
      last_verified_at: avail.lastVerifiedAt,
      distance_km: parseFloat(distanceKm.toFixed(2))
    });
  }

  matches.sort((a, b) => a.distance_km - b.distance_km);
  return matches.slice(0, limit);
}

function formatIcsDate(date) {
  return new Date(date).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function escapeIcsText(val) {
  return String(val || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

function generateIcsCalendarEvent({ reservation, med, fac }) {
  const start = reservation.created_at ? new Date(reservation.created_at) : new Date();
  const end = reservation.hold_expires_at ? new Date(reservation.hold_expires_at) : new Date(start.getTime() + 4 * 3600000);
  const summary = `Collect ${med?.brand_name || 'Medicine'} (${reservation.quantity}x) — ${fac?.name || 'Pharmacy'}`;
  const description = [
    `Swasthya Reservation ID: ${reservation.id}`,
    `Pickup Code: ${reservation.code}`,
    `Medicine: ${med?.brand_name || 'Medicine'} (${med?.composition || ''} ${med?.strength || ''})`,
    `Pharmacy: ${fac?.name || ''}, ${fac?.address || ''}`,
    `Phone: ${fac?.phone || 'N/A'}`,
    `Collect before deadline.`
  ].join('\n');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Swasthya//Medicine Reservation//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${reservation.id}@swasthya.local`,
    `DTSTAMP:${formatIcsDate(new Date())}`,
    `DTSTART:${formatIcsDate(start)}`,
    `DTEND:${formatIcsDate(end)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `LOCATION:${escapeIcsText(`${fac?.name || ''}, ${fac?.address || ''}`)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');
}

function formatReservationResponse({ reservation, med, fac, inv, extra = {} }) {
  const expDate = reservation.hold_expires_at ? new Date(reservation.hold_expires_at) : new Date(Date.now() + 4 * 3600000);
  const hoursInfo = fac ? evaluateOpeningHours(fac, new Date()) : null;
  const resolvedPrice = inv?.unit_price ?? med?.price ?? null;

  return {
    id: reservation.id,
    code: reservation.code,
    pickup_code: reservation.code,
    idempotency_key: reservation.idempotency_key || null,
    patient_nickname: reservation.patient_nickname || null,
    facility_id: reservation.facility_id,
    facility_name: fac?.name || 'Healthcare Facility',
    facility_address: fac?.address || '',
    facility_phone: fac?.phone || '',
    facility_type: fac?.type || 'private_pharmacy',
    opening_hours: fac?.opening_hours || null,
    today_hours: hoursInfo?.todayHoursLabel || null,
    closing_at: hoursInfo?.closingAt ? hoursInfo.closingAt.toISOString() : null,
    latitude: fac?.latitude ?? null,
    longitude: fac?.longitude ?? null,
    medicine_id: reservation.medicine_id,
    medicine_name: med?.brand_name || 'Medicine',
    brand_name: med?.brand_name || 'Medicine',
    generic_name: med?.generic_name || '',
    composition: med?.composition || '',
    strength: med?.strength || '',
    form: med?.form || 'tablet',
    requires_prescription: Boolean(med?.requires_prescription),
    pack_size: med?.pack_size || '10 units',
    price: resolvedPrice,
    quantity: reservation.quantity,
    status: reservation.status,
    status_history: reservation.status_history || [],
    reject_reason: reservation.reject_reason || null,
    hold_expires_at: expDate.toISOString(),
    expires_at: expDate.toISOString(),
    created_at: reservation.created_at ? new Date(reservation.created_at).toISOString() : null,
    confirmed_at: reservation.confirmed_at ? new Date(reservation.confirmed_at).toISOString() : null,
    collected_at: reservation.collected_at ? new Date(reservation.collected_at).toISOString() : null,
    rejected_at: reservation.rejected_at ? new Date(reservation.rejected_at).toISOString() : null,
    cancelled_at: reservation.cancelled_at ? new Date(reservation.cancelled_at).toISOString() : null,
    expired_at: reservation.expired_at ? new Date(reservation.expired_at).toISOString() : null,
    ...extra
  };
}

module.exports = {
  generatePickupCode,
  generateAccessSecret,
  hashAccessSecret,
  verifyAccessSecret,
  getStaffFacilityIds,
  releaseReservedQuantity,
  expireOverdueReservations,
  findAlternativePharmacies,
  generateIcsCalendarEvent,
  formatReservationResponse,
  getAutoConfirmFresh: () => process.env.AUTO_CONFIRM_FRESH !== 'false',
  FRESHNESS: constants.FRESHNESS,
  RESERVATION: constants.RESERVATION
};
