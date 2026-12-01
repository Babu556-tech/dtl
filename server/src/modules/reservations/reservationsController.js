const { Reservation, Inventory, Medicine, Facility } = require('../../db/mongo');
const { RESERVATION } = require('../../config/constants');
const Notifier = require('../notifications/notifier');

function generatePickupCode() {
  // Generate random 6-digit numeric pickup code (e.g. 583921)
  return Math.floor(100000 + Math.random() * 900000).toString();
}

const reservationsController = {
  // Create a new reservation / hold
  async createReservation(req, res) {
    try {
      const { facility_id, medicine_id, quantity = 1, patient_name, patient_phone } = req.body;
      const userId = req.user?.id || req.body.user_id || ('usr-guest-' + Date.now().toString().slice(-6));

      if (!facility_id || !medicine_id) {
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Facility ID and Medicine ID are required' } });
      }
      const requestedQuantity = Number(quantity);
      if (!Number.isInteger(requestedQuantity) || requestedQuantity < 1 || requestedQuantity > 100) {
        return res.status(400).json({ error: { code: 'INVALID_QUANTITY', message: 'Quantity must be a whole number between 1 and 100' } });
      }

      let inv = await Inventory.findOne({ facility_id, medicine_id });
      if (!inv) {
        return res.status(404).json({ error: { code: 'INVENTORY_NOT_FOUND', message: 'This facility has not listed this medicine' } });
      }
      const availableQuantity = inv.quantity === null || inv.quantity === undefined
        ? Infinity
        : Math.max(0, inv.quantity - (inv.reserved_quantity || 0));
      if (inv.status === 'out_of_stock' || availableQuantity < requestedQuantity) {
        return res.status(409).json({ error: { code: 'INSUFFICIENT_STOCK', message: 'The requested quantity is no longer available' } });
      }

      const holdHours = RESERVATION.HOLD_HOURS || 4;
      const now = new Date();
      const holdExpiresAt = new Date(now.getTime() + holdHours * 3600000);
      const code = generatePickupCode();
      const resId = 'res-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);

      // Reserve quantity on inventory
      inv.reserved_quantity = (inv.reserved_quantity || 0) + requestedQuantity;
      await inv.save();

      // Fetch medicine and facility details for rich response & pricing
      const med = await Medicine.findOne({ id: medicine_id }).lean();
      const fac = await Facility.findOne({ id: facility_id }).lean();
      const unitPrice = (inv.unit_price !== undefined && inv.unit_price !== null)
        ? inv.unit_price
        : (med?.price !== undefined && med?.price !== null ? med.price : null);
      const totalAmount = unitPrice !== null ? Number((unitPrice * requestedQuantity).toFixed(2)) : null;

      const reservation = await Reservation.create({
        id: resId,
        code,
        user_id: userId,
        facility_id,
        medicine_id,
        quantity: requestedQuantity,
        unit_price: unitPrice,
        total_amount: totalAmount,
        patient_name: String(patient_name || req.user?.name || '').trim(),
        patient_phone: String(patient_phone || req.user?.phone || '').trim(),
        status: 'pending',
        hold_expires_at: holdExpiresAt,
        created_at: now
      });

      // Send simulated SMS/WhatsApp confirmation
      Notifier.send({
        userId,
        type: 'RESERVATION_REQUESTED',
        channel: 'sms',
        payload: {
          title: 'Hold Requested',
          message: `Your hold request for ${med?.brand_name || 'medicine'} at ${fac?.name || 'facility'} has been placed. Pickup code: ${code}. Valid for 4 hours.`,
          code,
          reservationId: resId
        }
      }).catch(() => {});

      return res.status(201).json({
        success: true,
        reservation: {
          id: resId,
          code,
          pickup_code: code,
          facility_id,
          facility_name: fac?.name || '',
          facility_address: fac?.address || '',
          facility_phone: fac?.phone || '',
          facility_type: fac?.type || 'private_pharmacy',
          medicine_id,
          medicine_name: med?.brand_name || 'Medicine',
          brand_name: med?.brand_name || 'Medicine',
          generic_name: med?.generic_name || '',
          composition: med?.composition || '',
          price: unitPrice,
          unit_price: unitPrice,
          total_amount: totalAmount,
          quantity: requestedQuantity,
          patient_name: reservation.patient_name,
          patient_phone: reservation.patient_phone,
          status: 'pending',
          hold_expires_at: holdExpiresAt.toISOString(),
          expires_at: holdExpiresAt.toISOString(),
          created_at: now.toISOString()
        }
      });
    } catch (err) {
      console.error('[RESERVATIONS] Create error:', err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Get current user's reservations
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
        const codeVal = r.code || r.pickup_code || Math.floor(100000 + Math.random() * 900000).toString();

        return {
          ...r,
          code: codeVal,
          pickup_code: codeVal,
          hold_expires_at: expDate.toISOString(),
          expires_at: expDate.toISOString(),
          brand_name: med.brand_name || 'Medicine',
          medicine_name: med.brand_name || 'Medicine',
          generic_name: med.generic_name || '',
          strength: med.strength || '',
          facility_name: fac.name || 'Healthcare Facility',
          facility_address: fac.address || '',
          facility_phone: fac.phone || '',
          latitude: fac.latitude || 12.9493,
          longitude: fac.longitude || 77.5064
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
        .sort({ created_at: -1 })
        .lean();

      const medIds = [...new Set(reservations.map(r => r.medicine_id))];
      const medicines = await Medicine.find({ id: { $in: medIds } }).lean();
      const medMap = new Map(medicines.map(m => [m.id, m]));

      const results = reservations.map(r => {
        const med = medMap.get(r.medicine_id) || {};
        return {
          ...r,
          pickup_code: r.code || r.pickup_code,
          medicine_name: med.brand_name || 'Medicine',
          generic_name: med.generic_name || '',
          strength: med.strength || '',
          expires_at: r.hold_expires_at ? new Date(r.hold_expires_at).toISOString() : null
        };
      });

      return res.json({ reservations: results });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Confirm reservation
  async confirmReservation(req, res) {
    try {
      const { id } = req.params;
      const reservation = await Reservation.findOne({ id });
      if (!reservation) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Reservation not found' } });
      }

      if (req.user && req.user.role !== 'admin') {
        const facility = await Facility.findOne({
          id: reservation.facility_id,
          'staff_members.user_id': req.user.id
        }).lean();
        if (!facility) {
          return res.status(403).json({ error: { code: 'FACILITY_ACCESS_DENIED', message: 'You are not authorized to confirm this facility reservation' } });
        }
      }

      reservation.status = 'confirmed';
      reservation.confirmed_at = new Date();
      await reservation.save();

      const med = await Medicine.findOne({ id: reservation.medicine_id }).lean();
      const fac = await Facility.findOne({ id: reservation.facility_id }).lean();

      Notifier.send({
        userId: reservation.user_id,
        type: 'RESERVATION_CONFIRMED',
        channel: 'sms',
        payload: {
          title: `Hold Confirmed! Pickup Code: ${reservation.code}`,
          message: `Your hold for ${med?.brand_name || 'medicine'} at ${fac?.name || 'facility'} is confirmed! Please show Pickup Code: ${reservation.code} upon arrival.`,
          code: reservation.code,
          reservationId: reservation.id
        }
      }).catch(() => {});

      return res.json({ success: true, message: 'Reservation confirmed', reservation });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Reject reservation
  async rejectReservation(req, res) {
    try {
      const { id } = req.params;
      const { reason = 'Stock depleted or reserved for emergency' } = req.body;

      const reservation = await Reservation.findOne({ id });
      if (!reservation) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Reservation not found' } });
      }

      if (req.user && req.user.role !== 'admin') {
        const facility = await Facility.findOne({
          id: reservation.facility_id,
          'staff_members.user_id': req.user.id
        }).lean();
        if (!facility) {
          return res.status(403).json({ error: { code: 'FACILITY_ACCESS_DENIED', message: 'You are not authorized to reject this facility reservation' } });
        }
      }

      if (reservation.status === 'pending' || reservation.status === 'confirmed') {
        // Release held quantity
        await Inventory.updateOne(
          { facility_id: reservation.facility_id, medicine_id: reservation.medicine_id },
          { $inc: { reserved_quantity: -reservation.quantity } }
        );
      }

      reservation.status = 'rejected';
      reservation.reject_reason = reason;
      await reservation.save();

      return res.json({ success: true, message: 'Reservation rejected and hold quantity released' });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Collect reservation at dispense desk
  async collectReservation(req, res) {
    try {
      const { id } = req.params;
      const { code } = req.body;

      const rawCode = (code || '').trim();
      let reservation = null;
      if (id && id !== 'code') {
        reservation = await Reservation.findOne({ id });
      }
      if (!reservation && rawCode) {
        reservation = await Reservation.findOne({
          $or: [
            { code: rawCode },
            { code: rawCode.toUpperCase() },
            { pickup_code: rawCode },
            { id: rawCode },
            { code: new RegExp('^' + rawCode.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i') }
          ]
        });
      }

      if (!reservation) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'No active reservation found with this pickup code' } });
      }

      if (req.user && req.user.role !== 'admin') {
        const facility = await Facility.findOne({
          id: reservation.facility_id,
          'staff_members.user_id': req.user.id
        }).lean();
        if (!facility) {
          return res.status(403).json({ error: { code: 'FACILITY_ACCESS_DENIED', message: 'You are not authorized to collect this reservation' } });
        }
      }

      if (reservation.status === 'collected') {
        return res.status(400).json({ error: { code: 'ALREADY_COLLECTED', message: 'This hold pass has already been collected' } });
      }

      if (reservation.status === 'expired' || reservation.status === 'cancelled' || reservation.status === 'rejected') {
        return res.status(400).json({ error: { code: 'INVALID_STATUS', message: `Reservation is ${reservation.status}` } });
      }

      // Decrement inventory stock & reserved_quantity
      const inv = await Inventory.findOne({
        facility_id: reservation.facility_id,
        medicine_id: reservation.medicine_id
      });

      if (inv) {
        inv.reserved_quantity = Math.max(0, (inv.reserved_quantity || 0) - reservation.quantity);
        if (inv.quantity !== null) {
          inv.quantity = Math.max(0, inv.quantity - reservation.quantity);
          if (inv.quantity === 0) inv.status = 'out_of_stock';
          else if (inv.quantity < 20) inv.status = 'low';
        }
        inv.last_updated = new Date();
        await inv.save();
      }

      reservation.status = 'collected';
      reservation.collected_at = new Date();
      await reservation.save();

      // Trigger trust loop prompt
      Notifier.send({
        userId: reservation.user_id,
        type: 'FEEDBACK_PROMPT',
        channel: 'sms',
        payload: {
          title: 'Did you get your medicine?',
          message: 'Please take 5 seconds to confirm medicine availability and rate your experience.',
          reservationId: reservation.id,
          facilityId: reservation.facility_id
        }
      }).catch(() => {});

      return res.json({
        success: true,
        message: 'Medicine collected successfully and inventory decremented!',
        reservation
      });
    } catch (err) {
      console.error('[RESERVATIONS] Collect error:', err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  async collectReservationByCode(req, res) {
    const code = String(req.body.code || '').trim();
    if (!/^\d{6}$/.test(code)) {
      return res.status(400).json({ error: { code: 'INVALID_CODE', message: 'Enter the 6-digit pickup code' } });
    }
    req.params.id = 'code';
    req.body.code = code;
    return this.collectReservation(req, res);
  },

  // Cancel reservation
  async cancelReservation(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      const reservation = await Reservation.findOne({ id, user_id: userId });
      if (!reservation) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Reservation not found' } });
      }

      if (reservation.status === 'pending' || reservation.status === 'confirmed') {
        await Inventory.updateOne(
          { facility_id: reservation.facility_id, medicine_id: reservation.medicine_id },
          { $inc: { reserved_quantity: -reservation.quantity } }
        );
      }

      reservation.status = 'cancelled';
      await reservation.save();

      return res.json({ success: true, message: 'Reservation cancelled' });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  async getReservationById(req, res) {
    try {
      const { id } = req.params;
      const reservation = await Reservation.findOne({ id }).lean();
      if (!reservation) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Reservation not found' } });
      }
      return res.json({ reservation });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  }
};

module.exports = reservationsController;
