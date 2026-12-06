const crypto = require('crypto');
const { Reservation, Inventory, Medicine, Facility } = require('../../db/mongo');
const { RESERVATION } = require('../../config/constants');
const Notifier = require('../notifications/notifier');

function generatePickupCode() {
  return crypto.randomInt(100000, 1000000).toString();
}

function generateAccessSecret() {
  return crypto.randomBytes(24).toString('hex');
}

function secretsMatch(provided, expected) {
  if (!provided || !expected) return false;
  const a = Buffer.from(String(provided));
  const b = Buffer.from(String(expected));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function releaseReservedQuantity(facilityId, medicineId, qty) {
  if (!qty || qty <= 0) return;
  await Inventory.findOneAndUpdate(
    { facility_id: facilityId, medicine_id: medicineId },
    [
      {
        $set: {
          reserved_quantity: {
            $max: [0, { $subtract: [{ $ifNull: ['$reserved_quantity', 0] }, qty] }]
          }
        }
      }
    ],
    { updatePipeline: true }
  );
}

async function getStaffFacilityIds(userId) {
  const facs = await Facility.find({ 'staff_members.user_id': userId }).select('id').lean();
  return new Set(facs.map(f => f.id));
}

const reservationsController = {
  // Create a new reservation / hold atomically
  async createReservation(req, res) {
    let lockedInventory = false;
    let lockedFacilityId = null;
    let lockedMedicineId = null;
    let lockedQty = 0;

    try {
      const { facility_id, medicine_id, quantity = 1, nickname, patient_nickname } = req.body;
      const qty = Number(quantity);

      if (!facility_id || !medicine_id) {
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Facility ID and Medicine ID are required' } });
      }
      if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
        return res.status(400).json({ error: { code: 'INVALID_QUANTITY', message: 'Quantity must be an integer between 1 and 20' } });
      }

      const fac = await Facility.findOne({ id: facility_id, status: 'verified' }).lean();
      if (!fac) {
        return res.status(404).json({ error: { code: 'FACILITY_NOT_FOUND', message: 'Verified facility not found' } });
      }

      const med = await Medicine.findOne({ id: medicine_id }).lean();
      if (!med) {
        return res.status(404).json({ error: { code: 'MEDICINE_NOT_FOUND', message: 'Medicine not found' } });
      }

      // Single atomic conditional update: only reserve if inventory exists, is stocked, and available >= qty
      const inv = await Inventory.findOneAndUpdate(
        {
          facility_id,
          medicine_id,
          status: { $in: ['in_stock', 'low'] },
          $expr: {
            $and: [
              { $ne: ['$quantity', null] },
              { $gte: [{ $subtract: ['$quantity', { $ifNull: ['$reserved_quantity', 0] }] }, qty] }
            ]
          }
        },
        { $inc: { reserved_quantity: qty } },
        { new: true }
      );

      if (!inv) {
        const existingInv = await Inventory.findOne({ facility_id, medicine_id }).lean();
        if (!existingInv) {
          return res.status(404).json({ error: { code: 'INVENTORY_NOT_FOUND', message: 'No inventory record exists for this medicine at this facility' } });
        }
        return res.status(409).json({
          error: {
            code: 'INSUFFICIENT_STOCK',
            message: 'Insufficient available stock to place this hold'
          }
        });
      }

      lockedInventory = true;
      lockedFacilityId = facility_id;
      lockedMedicineId = medicine_id;
      lockedQty = qty;

      const userId = req.user?.id || ('usr-guest-' + crypto.randomBytes(6).toString('hex'));
      const cleanNickname = (nickname || patient_nickname || '').toString().trim().slice(0, 40) || null;
      const holdHours = RESERVATION.HOLD_HOURS || 4;
      const now = new Date();
      const holdExpiresAt = new Date(now.getTime() + holdHours * 3600000);
      const accessSecret = generateAccessSecret();
      const resId = 'res-' + Date.now() + '-' + crypto.randomBytes(4).toString('hex');

      let reservation = null;
      let code = null;
      for (let attempt = 0; attempt < 5; attempt++) {
        code = generatePickupCode();
        try {
          reservation = await Reservation.create({
            id: resId,
            code,
            access_secret: accessSecret,
            user_id: userId,
            patient_nickname: cleanNickname,
            facility_id,
            medicine_id,
            quantity: qty,
            status: 'pending',
            hold_expires_at: holdExpiresAt,
            created_at: now
          });
          break;
        } catch (createErr) {
          if (createErr?.code === 11000 && attempt < 4) continue;
          throw createErr;
        }
      }

      Notifier.send({
        userId,
        type: 'RESERVATION_REQUESTED',
        channel: 'sms',
        payload: {
          title: 'Hold Requested',
          message: `Your hold request for ${med.brand_name} at ${fac.name} has been placed. Pickup code: ${code}. Valid for ${holdHours} hours.`,
          code,
          reservationId: resId
        }
      }).catch(() => {});

      const resolvedPrice = inv.unit_price ?? med.price ?? null;

      return res.status(201).json({
        success: true,
        reservation: {
          id: reservation.id,
          code: reservation.code,
          pickup_code: reservation.code,
          access_secret: accessSecret,
          patient_nickname: cleanNickname,
          facility_id,
          facility_name: fac.name,
          facility_address: fac.address,
          facility_phone: fac.phone || '',
          facility_type: fac.type,
          latitude: fac.latitude,
          longitude: fac.longitude,
          medicine_id,
          medicine_name: med.brand_name,
          brand_name: med.brand_name,
          generic_name: med.generic_name,
          composition: med.composition || '',
          price: resolvedPrice,
          quantity: qty,
          status: reservation.status,
          hold_expires_at: holdExpiresAt.toISOString(),
          expires_at: holdExpiresAt.toISOString(),
          created_at: now.toISOString()
        }
      });
    } catch (err) {
      if (lockedInventory) {
        await releaseReservedQuantity(lockedFacilityId, lockedMedicineId, lockedQty).catch(() => {});
      }
      console.error('[RESERVATIONS] Create error:', err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Get current authenticated user's reservations
  async getMyReservations(req, res) {
    try {
      const userId = req.user.id;
      const reservations = await Reservation.find({ user_id: userId })
        .sort({ created_at: -1 })
        .lean();

      const medIds = [...new Set(reservations.map(r => r.medicine_id))];
      const facIds = [...new Set(reservations.map(r => r.facility_id))];

      const medicines = await Medicine.find({ id: { $in: medIds } }).lean();
      const facilities = await Facility.find({ id: { $in: facIds } }).lean();

      const medMap = new Map(medicines.map(m => [m.id, m]));
      const facMap = new Map(facilities.map(f => [f.id, f]));

      const results = reservations.map(r => {
        const med = medMap.get(r.medicine_id) || {};
        const fac = facMap.get(r.facility_id) || {};
        const expDate = r.hold_expires_at ? new Date(r.hold_expires_at) : new Date(Date.now() + 4 * 3600000);

        return {
          ...r,
          pickup_code: r.code,
          hold_expires_at: expDate.toISOString(),
          expires_at: expDate.toISOString(),
          brand_name: med.brand_name || 'Medicine',
          medicine_name: med.brand_name || 'Medicine',
          generic_name: med.generic_name || '',
          strength: med.strength || '',
          facility_name: fac.name || 'Healthcare Facility',
          facility_address: fac.address || '',
          facility_phone: fac.phone || '',
          latitude: fac.latitude,
          longitude: fac.longitude
        };
      });

      return res.json({ reservations: results });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Get reservations for a facility (Staff view)
  async getFacilityReservations(req, res) {
    try {
      const facilityId = req.params.id;
      const reservations = await Reservation.find({ facility_id: facilityId })
        .select('-access_secret')
        .sort({ created_at: -1 })
        .lean();

      const medIds = [...new Set(reservations.map(r => r.medicine_id))];
      const medicines = await Medicine.find({ id: { $in: medIds } }).lean();
      const medMap = new Map(medicines.map(m => [m.id, m]));

      const results = reservations.map(r => {
        const med = medMap.get(r.medicine_id) || {};
        return {
          ...r,
          medicine_name: med.brand_name || 'Medicine',
          generic_name: med.generic_name || '',
          strength: med.strength || ''
        };
      });

      return res.json({ reservations: results });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Confirm reservation (facility staff or admin only)
  async confirmReservation(req, res) {
    try {
      const { id } = req.params;
      const reservation = await Reservation.findOne({ id });
      if (!reservation) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Reservation not found' } });
      }

      if (req.user.role !== 'admin') {
        const allowedFacIds = await getStaffFacilityIds(req.user.id);
        if (!allowedFacIds.has(reservation.facility_id)) {
          return res.status(403).json({ error: { code: 'FACILITY_ACCESS_DENIED', message: 'You are not authorized to confirm this reservation' } });
        }
      }

      const updated = await Reservation.findOneAndUpdate(
        { id, status: 'pending' },
        { $set: { status: 'confirmed', confirmed_at: new Date() } },
        { new: true }
      );
      if (!updated) {
        return res.status(400).json({ error: { code: 'INVALID_STATUS', message: `Cannot confirm reservation in status '${reservation.status}'` } });
      }

      const med = await Medicine.findOne({ id: updated.medicine_id }).lean();
      const fac = await Facility.findOne({ id: updated.facility_id }).lean();

      Notifier.send({
        userId: updated.user_id,
        type: 'RESERVATION_CONFIRMED',
        channel: 'sms',
        payload: {
          title: `Hold Confirmed! Pickup Code: ${updated.code}`,
          message: `Your hold for ${med?.brand_name || 'medicine'} at ${fac?.name || 'facility'} is confirmed! Please show Pickup Code: ${updated.code} upon arrival.`,
          code: updated.code,
          reservationId: updated.id
        }
      }).catch(() => {});

      return res.json({ success: true, message: 'Reservation confirmed', reservation: updated });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Reject reservation (facility staff or admin only, idempotent release)
  async rejectReservation(req, res) {
    try {
      const { id } = req.params;
      const { reason = 'Stock depleted or reserved for emergency' } = req.body;

      const reservation = await Reservation.findOne({ id }).lean();
      if (!reservation) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Reservation not found' } });
      }

      if (req.user.role !== 'admin') {
        const allowedFacIds = await getStaffFacilityIds(req.user.id);
        if (!allowedFacIds.has(reservation.facility_id)) {
          return res.status(403).json({ error: { code: 'FACILITY_ACCESS_DENIED', message: 'You are not authorized to reject this reservation' } });
        }
      }

      const updated = await Reservation.findOneAndUpdate(
        { id, status: { $in: ['pending', 'confirmed'] } },
        { $set: { status: 'rejected', reject_reason: reason } },
        { new: true }
      );
      if (!updated) {
        return res.status(400).json({ error: { code: 'INVALID_STATUS', message: `Reservation is already ${reservation.status}` } });
      }

      await releaseReservedQuantity(updated.facility_id, updated.medicine_id, updated.quantity);

      return res.json({ success: true, message: 'Reservation rejected and hold quantity released' });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Collect reservation at dispense desk (scoped to staff's owning facility, zero fallback)
  async collectReservation(req, res) {
    try {
      const { id } = req.params;
      const { code, facility_id } = req.body || {};
      const rawCode = String(code || '').trim();

      if ((!id || id === 'code') && !rawCode) {
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Pickup code or reservation ID is required' } });
      }

      let allowedFacIds = null;
      if (req.user.role !== 'admin') {
        allowedFacIds = await getStaffFacilityIds(req.user.id);
        if (allowedFacIds.size === 0) {
          return res.status(403).json({ error: { code: 'FACILITY_ACCESS_DENIED', message: 'No managed facility assigned to this staff account' } });
        }
        if (facility_id && !allowedFacIds.has(facility_id)) {
          return res.status(403).json({ error: { code: 'FACILITY_ACCESS_DENIED', message: 'You are not authorized to dispense for this facility' } });
        }
      }

      const query = {};
      if (facility_id) {
        query.facility_id = facility_id;
      } else if (allowedFacIds) {
        query.facility_id = { $in: [...allowedFacIds] };
      }

      if (id && id !== 'code') {
        query.id = id;
      } else {
        query.code = rawCode;
      }

      const existing = await Reservation.findOne(query).lean();
      if (!existing) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'No matching reservation found for your facility with this pickup code' } });
      }

      if (existing.status === 'collected') {
        return res.status(400).json({ error: { code: 'ALREADY_COLLECTED', message: 'This hold pass has already been collected' } });
      }

      if (['expired', 'cancelled', 'rejected'].includes(existing.status)) {
        return res.status(400).json({ error: { code: 'INVALID_STATUS', message: `Reservation is ${existing.status}` } });
      }

      if (existing.hold_expires_at && new Date(existing.hold_expires_at) <= new Date()) {
        return res.status(400).json({ error: { code: 'RESERVATION_EXPIRED', message: 'This hold pass has expired' } });
      }

      const collected = await Reservation.findOneAndUpdate(
        { id: existing.id, status: { $in: ['pending', 'confirmed'] } },
        { $set: { status: 'collected', collected_at: new Date() } },
        { new: true }
      ).select('-access_secret');

      if (!collected) {
        return res.status(409).json({ error: { code: 'INVALID_STATUS', message: 'Reservation could not be collected (status changed)' } });
      }

      // Reduce quantity and reserved_quantity together atomically
      const now = new Date();
      await Inventory.findOneAndUpdate(
        { facility_id: collected.facility_id, medicine_id: collected.medicine_id },
        [
          {
            $set: {
              reserved_quantity: {
                $max: [0, { $subtract: [{ $ifNull: ['$reserved_quantity', 0] }, collected.quantity] }]
              },
              quantity: {
                $cond: [
                  { $eq: ['$quantity', null] },
                  null,
                  { $max: [0, { $subtract: ['$quantity', collected.quantity] }] }
                ]
              },
              last_updated: now
            }
          },
          {
            $set: {
              status: {
                $cond: [
                  { $eq: ['$quantity', 0] },
                  'out_of_stock',
                  {
                    $cond: [
                      { $and: [{ $ne: ['$quantity', null] }, { $lt: ['$quantity', 20] }] },
                      'low',
                      '$status'
                    ]
                  }
                ]
              }
            }
          }
        ],
        { updatePipeline: true }
      );

      Notifier.send({
        userId: collected.user_id,
        type: 'FEEDBACK_PROMPT',
        channel: 'sms',
        payload: {
          title: 'Did you get your medicine?',
          message: 'Please take 5 seconds to confirm medicine availability and rate your experience.',
          reservationId: collected.id,
          facilityId: collected.facility_id
        }
      }).catch(() => {});

      return res.json({
        success: true,
        message: 'Medicine collected successfully and inventory updated!',
        reservation: collected
      });
    } catch (err) {
      console.error('[RESERVATIONS] Collect error:', err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Cancel reservation (requires matching access_secret or owning authenticated user; idempotent release)
  async cancelReservation(req, res) {
    try {
      const { id } = req.params;
      const providedSecret = req.body?.secret || req.query?.secret || req.headers['x-reservation-secret'];

      const existing = await Reservation.findOne({ id }).lean();
      if (!existing) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Reservation not found' } });
      }

      const isOwner = req.user && req.user.id === existing.user_id;
      const hasValidSecret = secretsMatch(providedSecret, existing.access_secret);
      if (!isOwner && !hasValidSecret) {
        return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Valid reservation secret or owner authentication required' } });
      }

      if (existing.status === 'cancelled') {
        return res.json({ success: true, message: 'Reservation already cancelled' });
      }

      if (!['pending', 'confirmed'].includes(existing.status)) {
        return res.status(400).json({ error: { code: 'INVALID_STATUS', message: `Cannot cancel reservation in status '${existing.status}'` } });
      }

      const cancelled = await Reservation.findOneAndUpdate(
        { id, status: { $in: ['pending', 'confirmed'] } },
        { $set: { status: 'cancelled' } },
        { new: true }
      );

      if (cancelled) {
        await releaseReservedQuantity(cancelled.facility_id, cancelled.medicine_id, cancelled.quantity);
      }

      return res.json({ success: true, message: 'Reservation cancelled' });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // View reservation (requires secret or owning user / managing staff / admin)
  async getReservationById(req, res) {
    try {
      const { id } = req.params;
      const providedSecret = req.query?.secret || req.headers['x-reservation-secret'];

      const reservation = await Reservation.findOne({ id }).lean();
      if (!reservation) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Reservation not found' } });
      }

      const isOwner = req.user && req.user.id === reservation.user_id;
      const isAdmin = req.user && req.user.role === 'admin';
      let isStaff = false;
      if (req.user && req.user.role === 'staff') {
        const facIds = await getStaffFacilityIds(req.user.id);
        isStaff = facIds.has(reservation.facility_id);
      }
      const hasValidSecret = secretsMatch(providedSecret, reservation.access_secret);

      if (!isOwner && !isAdmin && !isStaff && !hasValidSecret) {
        return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Valid reservation secret or authorization required' } });
      }

      const { access_secret: _hidden, ...safeReservation } = reservation;
      return res.json({ reservation: safeReservation });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  }
};

module.exports = reservationsController;
