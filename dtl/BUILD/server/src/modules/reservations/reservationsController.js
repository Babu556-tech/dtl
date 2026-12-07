const crypto = require('crypto');
const { Reservation, Inventory, Medicine, Facility, AuditLog, withMongoTransaction } = require('../../db/mongo');
const { RESERVATION, FRESHNESS } = require('../../config/constants');
const { evaluateAvailability } = require('../../domain/availability');
const { evaluateOpeningHours } = require('../../domain/openingHours');
const { sendReservationPush } = require('../../services/pushService');
const Notifier = require('../notifications/notifier');
const {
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
  getAutoConfirmFresh
} = require('../../services/reservationService');

const reservationsController = {
  // Create a new reservation / hold atomically with idempotency_key + closing-time cap
  async createReservation(req, res) {
    let lockedInventory = false;
    let lockedFacilityId = null;
    let lockedMedicineId = null;
    let lockedQty = 0;

    try {
      const { facility_id, medicine_id, quantity = 1, nickname, patient_nickname, idempotency_key } = req.body || {};
      const idempKey = typeof idempotency_key === 'string' && idempotency_key.trim()
        ? idempotency_key.trim()
        : (req.headers['idempotency-key'] ? String(req.headers['idempotency-key']).trim() : '');

      if (!idempKey) {
        return res.status(400).json({
          error: { code: 'IDEMPOTENCY_KEY_REQUIRED', message: 'An idempotency_key is required to safely place a hold' }
        });
      }

      // Check existing idempotent reservation first
      const existingByKey = await Reservation.findOne({ idempotency_key: idempKey }).lean();
      if (existingByKey) {
        const [med, fac, inv] = await Promise.all([
          Medicine.findOne({ id: existingByKey.medicine_id }).lean(),
          Facility.findOne({ id: existingByKey.facility_id }).lean(),
          Inventory.findOne({ facility_id: existingByKey.facility_id, medicine_id: existingByKey.medicine_id }).lean()
        ]);
        return res.status(200).json({
          success: true,
          idempotent_replay: true,
          reservation: formatReservationResponse({ reservation: existingByKey, med, fac, inv })
        });
      }

      const qty = Number(quantity);
      if (!facility_id || !medicine_id) {
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Facility ID and Medicine ID are required' } });
      }
      if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
        return res.status(400).json({ error: { code: 'INVALID_QUANTITY', message: 'Quantity must be an integer between 1 and 20' } });
      }

      // Serverless-safe lazy expiry before evaluating stock or locking inventory
      await expireOverdueReservations({ facilityId: facility_id, medicineId: medicine_id });

      const fac = await Facility.findOne({ id: facility_id, status: 'verified' }).lean();
      if (!fac) {
        return res.status(404).json({ error: { code: 'FACILITY_NOT_FOUND', message: 'Verified facility not found' } });
      }

      const med = await Medicine.findOne({ id: medicine_id }).lean();
      if (!med) {
        return res.status(404).json({ error: { code: 'MEDICINE_NOT_FOUND', message: 'Medicine not found' } });
      }

      const currentInv = await Inventory.findOne({ facility_id, medicine_id }).lean();
      const now = new Date();
      const availability = evaluateAvailability({ inventory: currentInv, facility: fac, requestedQuantity: qty, now });

      if (availability.state !== 'reservable') {
        const reasonToResponse = {
          NO_INVENTORY_RECORD: [404, 'INVENTORY_NOT_FOUND', 'No inventory record exists for this medicine at this facility'],
          OUT_OF_STOCK: [409, 'INSUFFICIENT_STOCK', 'Medicine is currently out of stock'],
          INSUFFICIENT_STOCK: [409, 'INSUFFICIENT_STOCK', 'Insufficient available stock to place this hold'],
          INCONSISTENT_STOCK: [409, 'INSUFFICIENT_STOCK', 'Stock count needs pharmacy confirmation before holding'],
          QUANTITY_UNTRACKED: [409, 'INSUFFICIENT_STOCK', 'Exact unit count not verified by pharmacy'],
          CLOSING_SOON: [409, 'CLOSING_SOON', 'Pharmacy closes within 60 minutes; holds are closed for today'],
          PHARMACY_CLOSED: [409, 'PHARMACY_CLOSED', 'Pharmacy is currently closed'],
          AGING_STOCK: [409, 'STOCK_NOT_FRESH', 'Stock verified over 24 hours ago cannot be held'],
          STALE_STOCK: [409, 'STOCK_NOT_FRESH', 'Stale stock (>48h) cannot be held; call pharmacy first'],
          UNVERIFIED_FRESHNESS: [409, 'STOCK_NOT_FRESH', 'Stock has not been physically verified recently']
        };
        const [httpStatus, code, message] = reasonToResponse[availability.reasonCode] || [409, 'INSUFFICIENT_STOCK', 'Cannot place hold right now'];
        return res.status(httpStatus).json({ error: { code, message } });
      }

      const freshCutoff = new Date(now.getTime() - FRESHNESS.FRESH_MS);
      const hoursInfo = evaluateOpeningHours(fac, now);
      const maxHoldAt = new Date(now.getTime() + (RESERVATION.HOLD_HOURS || 4) * 3600000);
      const holdExpiresAt = hoursInfo.closingAt && hoursInfo.closingAt < maxHoldAt
        ? hoursInfo.closingAt
        : maxHoldAt;

      const userId = req.user?.id || ('usr-guest-' + crypto.randomBytes(6).toString('hex'));
      const cleanNickname = (nickname || patient_nickname || '').toString().trim().slice(0, 40) || null;
      const accessSecret = generateAccessSecret();
      const accessSecretHash = hashAccessSecret(accessSecret);
      const resId = 'res-' + Date.now() + '-' + crypto.randomBytes(4).toString('hex');

      const autoConfirm = getAutoConfirmFresh();
      const initialStatus = autoConfirm ? 'confirmed' : 'pending';
      const statusHistory = [{ status: 'pending', at: now, by: 'system', reason: 'Reservation requested' }];
      if (autoConfirm) {
        statusHistory.push({ status: 'confirmed', at: now, by: 'system', reason: 'Auto-confirmed fresh verified stock' });
      }

      let inv = null;
      let reservation = null;
      let code = null;
      let idempotentDuplicate = null;

      await withMongoTransaction(async (session) => {
        const opts = session ? { session } : {};
        inv = await Inventory.findOneAndUpdate(
          {
            facility_id,
            medicine_id,
            status: { $in: ['in_stock', 'low'] },
            last_verified_at: { $gte: freshCutoff },
            $expr: {
              $and: [
                { $ne: ['$quantity', null] },
                { $gte: [{ $subtract: ['$quantity', { $ifNull: ['$reserved_quantity', 0] }] }, qty] }
              ]
            }
          },
          { $inc: { reserved_quantity: qty, version: 1 } },
          { returnDocument: 'after', ...opts }
        );

        if (!inv) {
          return;
        }

        if (!session) {
          lockedInventory = true;
          lockedFacilityId = facility_id;
          lockedMedicineId = medicine_id;
          lockedQty = qty;
        }

        for (let attempt = 0; attempt < 5; attempt++) {
          code = generatePickupCode();
          try {
            const created = await Reservation.create([{
              id: resId,
              code,
              idempotency_key: idempKey,
              access_secret_hash: accessSecretHash,
              user_id: userId,
              patient_nickname: cleanNickname,
              facility_id,
              medicine_id,
              quantity: qty,
              status: initialStatus,
              status_history: statusHistory,
              hold_expires_at: holdExpiresAt,
              created_at: now,
              confirmed_at: autoConfirm ? now : null
            }], opts);
            reservation = created[0];
            break;
          } catch (createErr) {
            if (createErr?.code === 11000) {
              if (createErr?.keyPattern?.idempotency_key || String(createErr.message).includes('idempotency_key')) {
                if (!session && lockedInventory) {
                  await releaseReservedQuantity(lockedFacilityId, lockedMedicineId, lockedQty);
                  lockedInventory = false;
                }
                idempotentDuplicate = await Reservation.findOne({ idempotency_key: idempKey }).lean();
                return;
              }
              if (attempt < 4) continue;
            }
            throw createErr;
          }
        }
      });

      if (idempotentDuplicate) {
        return res.status(200).json({
          success: true,
          idempotent_replay: true,
          reservation: formatReservationResponse({ reservation: idempotentDuplicate, med, fac, inv })
        });
      }

      if (!inv || !reservation) {
        return res.status(409).json({
          error: {
            code: 'INSUFFICIENT_STOCK',
            message: 'Insufficient fresh available stock to place this reservation'
          }
        });
      }

      Notifier.send({
        userId,
        type: autoConfirm ? 'RESERVATION_CONFIRMED' : 'RESERVATION_REQUESTED',
        channel: 'sms',
        payload: {
          title: autoConfirm ? `Hold Confirmed! Pickup Code: ${code}` : 'Hold Requested',
          message: `Your hold for ${med.brand_name} at ${fac.name} (code: ${code}) is valid until ${holdExpiresAt.toISOString()}.`,
          code,
          reservationId: resId
        }
      }).catch(() => {});

      const secretLink = `/r/${reservation.id}#${accessSecret}`;
      const formatted = formatReservationResponse({
        reservation,
        med,
        fac,
        inv,
        extra: {
          access_secret: accessSecret,
          secret_link: secretLink
        }
      });

      return res.status(201).json({
        success: true,
        secret_link: secretLink,
        reservation: formatted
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
        .select('-access_secret_hash')
        .sort({ created_at: -1 })
        .lean();

      const medIds = [...new Set(reservations.map(r => r.medicine_id))];
      const facIds = [...new Set(reservations.map(r => r.facility_id))];

      const [medicines, facilities] = await Promise.all([
        Medicine.find({ id: { $in: medIds } }).lean(),
        Facility.find({ id: { $in: facIds } }).lean()
      ]);

      const medMap = new Map(medicines.map(m => [m.id, m]));
      const facMap = new Map(facilities.map(f => [f.id, f]));

      const results = reservations.map(r => formatReservationResponse({
        reservation: r,
        med: medMap.get(r.medicine_id),
        fac: facMap.get(r.facility_id)
      }));

      return res.json({ reservations: results });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Get reservations for a facility sorted by expiry soonest first (Staff view)
  async getFacilityReservations(req, res) {
    try {
      const facilityId = req.params.id;
      await expireOverdueReservations({ facilityId });
      const statusFilter = req.query.status;
      const query = { facility_id: facilityId };
      if (statusFilter) query.status = statusFilter;

      const reservations = await Reservation.find(query)
        .select('-access_secret_hash')
        .sort({ hold_expires_at: 1, created_at: -1 })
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
          strength: med.strength || '',
          form: med.form || 'tablet',
          expires_at: r.hold_expires_at ? new Date(r.hold_expires_at).toISOString() : null
        };
      });

      return res.json({ reservations: results });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Staff pickup code lookup scoped strictly to owning facility (rate-limited)
  async lookupByCode(req, res) {
    try {
      const code = String(req.query.code || req.body?.code || '').trim();
      const requestedFacilityId = req.params.id || req.body?.facility_id || req.query.facility_id;

      if (!code || !/^\d{6}$/.test(code)) {
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Valid 6-digit pickup code is required' } });
      }

      await expireOverdueReservations({ facilityId: requestedFacilityId || null });

      let allowedFacIds = null;
      if (req.user.role !== 'admin') {
        allowedFacIds = await getStaffFacilityIds(req.user.id);
        if (allowedFacIds.size === 0) {
          return res.status(403).json({ error: { code: 'FORBIDDEN_FACILITY', message: 'No managed facility assigned to this staff account' } });
        }
        if (requestedFacilityId && !allowedFacIds.has(requestedFacilityId)) {
          return res.status(403).json({ error: { code: 'FORBIDDEN_FACILITY', message: 'You are not authorized to lookup holds for this facility' } });
        }
      }

      const query = { code };
      if (requestedFacilityId) {
        query.facility_id = requestedFacilityId;
      } else if (allowedFacIds) {
        query.facility_id = { $in: [...allowedFacIds] };
      }

      const reservation = await Reservation.findOne(query).select('-access_secret_hash').lean();
      if (!reservation) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'No hold found at your facility for this pickup code' } });
      }

      const [med, fac, inv] = await Promise.all([
        Medicine.findOne({ id: reservation.medicine_id }).lean(),
        Facility.findOne({ id: reservation.facility_id }).lean(),
        Inventory.findOne({ facility_id: reservation.facility_id, medicine_id: reservation.medicine_id }).lean()
      ]);

      return res.json({
        reservation: formatReservationResponse({ reservation, med, fac, inv })
      });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Confirm reservation (pending -> confirmed; NEVER extends hold_expires_at)
  async confirmReservation(req, res) {
    try {
      const { id } = req.params;
      const reservation = await Reservation.findOne({ id }).lean();
      if (!reservation) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Reservation not found' } });
      }

      if (req.user.role !== 'admin') {
        const allowedFacIds = await getStaffFacilityIds(req.user.id);
        if (!allowedFacIds.has(reservation.facility_id)) {
          return res.status(403).json({ error: { code: 'FORBIDDEN_FACILITY', message: 'You are not authorized to confirm this reservation' } });
        }
      }

      const now = new Date();
      const updated = await Reservation.findOneAndUpdate(
        { id, status: 'pending' },
        {
          $set: { status: 'confirmed', confirmed_at: now },
          $push: { status_history: { status: 'confirmed', at: now, by: req.user.id, reason: 'Staff confirmed hold' } }
        },
        { returnDocument: 'after' }
      ).select('-access_secret_hash');

      if (!updated) {
        return res.status(409).json({
          error: {
            code: 'INVALID_STATE_TRANSITION',
            message: `Cannot confirm reservation in status '${reservation.status}'`
          }
        });
      }

      const med = await Medicine.findOne({ id: updated.medicine_id }).lean();
      const fac = await Facility.findOne({ id: updated.facility_id }).lean();

      Notifier.send({
        userId: updated.user_id,
        type: 'RESERVATION_CONFIRMED',
        channel: 'sms',
        payload: {
          title: `Hold Confirmed! Pickup Code: ${updated.code}`,
          message: `Your hold for ${med?.brand_name || 'medicine'} at ${fac?.name || 'facility'} is confirmed! Show code: ${updated.code}.`,
          code: updated.code,
          reservationId: updated.id
        }
      }).catch(() => {});

      await AuditLog.create({
        actor_id: req.user.id,
        action: 'CONFIRM_RESERVATION',
        entity: 'reservation',
        entity_id: updated.id,
        details: { facility_id: updated.facility_id, medicine_id: updated.medicine_id, quantity: updated.quantity },
        created_at: now
      }).catch(() => {});

      sendReservationPush(updated.id, {
        title: 'Reservation Confirmed',
        body: `Pickup code ${updated.code} is ready at ${fac?.name || 'your pharmacy'}.`
      }).catch(() => {});

      return res.json({ success: true, message: 'Reservation confirmed', reservation: updated });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Reject reservation (pending|confirmed -> rejected; releases stock once & returns up to 3 alternative pharmacies)
  async rejectReservation(req, res) {
    try {
      const { id } = req.params;
      const { reason = 'Stock depleted or reserved for emergency' } = req.body || {};

      const reservation = await Reservation.findOne({ id }).lean();
      if (!reservation) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Reservation not found' } });
      }

      if (req.user.role !== 'admin') {
        const allowedFacIds = await getStaffFacilityIds(req.user.id);
        if (!allowedFacIds.has(reservation.facility_id)) {
          return res.status(403).json({ error: { code: 'FORBIDDEN_FACILITY', message: 'You are not authorized to reject this reservation' } });
        }
      }

      const now = new Date();
      let updated = null;
      await withMongoTransaction(async (session) => {
        const opts = session ? { session } : {};
        updated = await Reservation.findOneAndUpdate(
          { id, status: { $in: ['pending', 'confirmed'] } },
          {
            $set: { status: 'rejected', reject_reason: reason, rejected_at: now },
            $push: { status_history: { status: 'rejected', at: now, by: req.user.id, reason } }
          },
          { returnDocument: 'after', ...opts }
        ).select('-access_secret_hash');

        if (!updated) return;
        await releaseReservedQuantity(updated.facility_id, updated.medicine_id, updated.quantity, session);
      });

      if (!updated) {
        return res.status(409).json({
          error: {
            code: 'INVALID_STATE_TRANSITION',
            message: `Cannot reject reservation in status '${reservation.status}'`
          }
        });
      }

      await AuditLog.create({
        actor_id: req.user.id,
        action: 'REJECT_RESERVATION',
        entity: 'reservation',
        entity_id: updated.id,
        details: { facility_id: updated.facility_id, medicine_id: updated.medicine_id, reason },
        created_at: now
      }).catch(() => {});

      sendReservationPush(updated.id, {
        title: 'Reservation Rejected',
        body: `Reservation ${updated.code} was declined (${reason}). Tap to find another pharmacy.`
      }).catch(() => {});

      const currentFac = await Facility.findOne({ id: updated.facility_id }).lean();
      const alternatives = await findAlternativePharmacies({
        medicineId: updated.medicine_id,
        excludeFacilityId: updated.facility_id,
        userLat: currentFac?.latitude || 12.9298,
        userLng: currentFac?.longitude || 77.5838,
        quantity: updated.quantity,
        limit: 3
      });

      return res.json({
        success: true,
        message: 'Reservation rejected and hold quantity released',
        reservation: updated,
        alternatives
      });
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
          return res.status(403).json({ error: { code: 'FORBIDDEN_FACILITY', message: 'No managed facility assigned to this staff account' } });
        }
        if (facility_id && !allowedFacIds.has(facility_id)) {
          return res.status(403).json({ error: { code: 'FORBIDDEN_FACILITY', message: 'You are not authorized to dispense for this facility' } });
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

      if (['collected', 'expired', 'cancelled', 'rejected'].includes(existing.status)) {
        return res.status(409).json({
          error: {
            code: 'INVALID_STATE_TRANSITION',
            message: `Cannot collect reservation in status '${existing.status}'`
          }
        });
      }

      const now = new Date();
      await expireOverdueReservations({ facilityId: existing.facility_id, medicineId: existing.medicine_id, now });
      const freshExisting = await Reservation.findOne({ id: existing.id }).lean();
      if (!freshExisting || !['pending', 'confirmed'].includes(freshExisting.status)) {
        return res.status(409).json({
          error: { code: 'INVALID_STATE_TRANSITION', message: `Reservation is ${freshExisting?.status || 'expired'} and cannot be collected` }
        });
      }

      let collected = null;
      await withMongoTransaction(async (session) => {
        const opts = session ? { session } : {};
        collected = await Reservation.findOneAndUpdate(
          { id: existing.id, status: { $in: ['pending', 'confirmed'] } },
          {
            $set: { status: 'collected', collected_at: now },
            $push: { status_history: { status: 'collected', at: now, by: req.user.id, reason: 'Dispensed at counter' } }
          },
          { returnDocument: 'after', ...opts }
        ).select('-access_secret_hash');

        if (!collected) return;

        // Reduce quantity and reserved_quantity together atomically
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
                last_updated: now,
                last_verified_at: now,
                verification_method: 'dispense',
                verified_by: req.user.id,
                version: { $add: [{ $ifNull: ['$version', 1] }, 1] }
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
          { updatePipeline: true, ...opts }
        );
      });

      if (!collected) {
        return res.status(409).json({ error: { code: 'INVALID_STATE_TRANSITION', message: 'Reservation could not be collected (status changed)' } });
      }

      await AuditLog.create({
        actor_id: req.user.id,
        action: 'COLLECT_RESERVATION',
        entity: 'reservation',
        entity_id: collected.id,
        details: { facility_id: collected.facility_id, medicine_id: collected.medicine_id, quantity: collected.quantity },
        created_at: now
      }).catch(() => {});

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

  // Cancel reservation (verified against access_secret_hash or owning authenticated user; idempotent)
  async cancelReservation(req, res) {
    try {
      const { id } = req.params;
      const providedSecret = req.body?.secret || req.query?.secret || req.headers['x-reservation-secret'];

      const existing = await Reservation.findOne({ id }).lean();
      if (!existing) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Reservation not found' } });
      }

      const isOwner = req.user && req.user.id === existing.user_id;
      const hasValidSecret = verifyAccessSecret(providedSecret, existing.access_secret_hash);
      if (!isOwner && !hasValidSecret) {
        return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Valid reservation secret or owner authentication required' } });
      }

      if (existing.status === 'cancelled') {
        return res.json({ success: true, message: 'Reservation already cancelled' });
      }

      if (!['pending', 'confirmed'].includes(existing.status)) {
        return res.status(409).json({
          error: {
            code: 'INVALID_STATE_TRANSITION',
            message: `Cannot cancel reservation in status '${existing.status}'`
          }
        });
      }

      const now = new Date();
      await withMongoTransaction(async (session) => {
        const opts = session ? { session } : {};
        const cancelled = await Reservation.findOneAndUpdate(
          { id, status: { $in: ['pending', 'confirmed'] } },
          {
            $set: { status: 'cancelled', cancelled_at: now },
            $push: { status_history: { status: 'cancelled', at: now, by: req.user?.id || 'guest', reason: 'Cancelled by patient' } }
          },
          { returnDocument: 'after', ...opts }
        );

        if (cancelled) {
          await releaseReservedQuantity(cancelled.facility_id, cancelled.medicine_id, cancelled.quantity, session);
        }
      });

      return res.json({ success: true, message: 'Reservation cancelled' });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // View reservation (requires secret verified against hash, or owning user / managing staff / admin)
  async getReservationById(req, res) {
    try {
      const { id } = req.params;
      const providedSecret = req.query?.secret || req.headers['x-reservation-secret'];

      await expireOverdueReservations();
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
      const hasValidSecret = verifyAccessSecret(providedSecret, reservation.access_secret_hash);

      if (!isOwner && !isAdmin && !isStaff && !hasValidSecret) {
        return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Valid reservation secret or authorization required' } });
      }

      const [med, fac, inv] = await Promise.all([
        Medicine.findOne({ id: reservation.medicine_id }).lean(),
        Facility.findOne({ id: reservation.facility_id }).lean(),
        Inventory.findOne({ facility_id: reservation.facility_id, medicine_id: reservation.medicine_id }).lean()
      ]);

      let alternatives = [];
      if (['rejected', 'expired'].includes(reservation.status)) {
        alternatives = await findAlternativePharmacies({
          medicineId: reservation.medicine_id,
          excludeFacilityId: reservation.facility_id,
          userLat: fac?.latitude || 12.9298,
          userLng: fac?.longitude || 77.5838,
          quantity: reservation.quantity,
          limit: 3
        });
      }

      const { access_secret_hash: _hiddenHash, access_secret: _hiddenPlain, ...cleanDoc } = reservation;
      return res.json({
        reservation: formatReservationResponse({
          reservation: cleanDoc,
          med,
          fac,
          inv,
          extra: alternatives.length > 0 ? { alternatives } : {}
        })
      });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Download .ics calendar file for a reservation (same secret/auth gate)
  async downloadReservationIcs(req, res) {
    try {
      const { id } = req.params;
      const providedSecret = req.query?.secret || req.headers['x-reservation-secret'];
      const reservation = await Reservation.findOne({ id }).lean();
      if (!reservation) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Reservation not found' } });
      }

      const isOwner = req.user && req.user.id === reservation.user_id;
      const isAdmin = req.user && req.user.role === 'admin';
      const hasValidSecret = verifyAccessSecret(providedSecret, reservation.access_secret_hash);
      if (!isOwner && !isAdmin && !hasValidSecret) {
        return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Valid reservation secret or authorization required' } });
      }

      const [med, fac] = await Promise.all([
        Medicine.findOne({ id: reservation.medicine_id }).lean(),
        Facility.findOne({ id: reservation.facility_id }).lean()
      ]);

      const ics = generateIcsCalendarEvent({ reservation, med, fac });
      res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="swasthya-reservation-${reservation.id}.ics"`);
      return res.status(200).send(ics);
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  }
};

module.exports = reservationsController;
