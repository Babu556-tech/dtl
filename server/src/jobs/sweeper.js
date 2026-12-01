const { Reservation, Inventory, Medicine, Facility } = require('../db/mongo');
const Notifier = require('../modules/notifications/notifier');

async function runSweep() {
  const now = new Date();

  try {
    // 1. Expire reservations where hold deadline has passed
    const expiredReservations = await Reservation.find({
      status: { $in: ['pending', 'confirmed'] },
      hold_expires_at: { $lte: now }
    });

    for (const r of expiredReservations) {
      // Release held quantity
      const inv = await Inventory.findOne({ facility_id: r.facility_id, medicine_id: r.medicine_id });
      if (inv) {
        inv.reserved_quantity = Math.max(0, (inv.reserved_quantity || 0) - r.quantity);
        await inv.save();
      }

      r.status = 'expired';
      await r.save();

      const med = await Medicine.findOne({ id: r.medicine_id }).lean();
      const fac = await Facility.findOne({ id: r.facility_id }).lean();

      console.log(`[SWEEPER] Expired reservation ${r.id} (${r.code}) for medicine ${med?.brand_name || r.medicine_id}`);

      // Notify patient
      Notifier.send({
        userId: r.user_id,
        type: 'RESERVATION_EXPIRED',
        channel: 'sms',
        payload: {
          title: 'Hold Expired',
          message: `Your hold period for ${med?.brand_name || 'medicine'} at ${fac?.name || 'facility'} has expired and quantity released.`,
          reservationId: r.id
        }
      }).catch(() => {});
    }

    if (expiredReservations.length > 0) {
      console.log(`[SWEEPER] Automatically cleared ${expiredReservations.length} expired reservations.`);
    }
    return { swept: expiredReservations.length };
  } catch (err) {
    console.error('[SWEEPER] Error during background sweep:', err);
    return { swept: 0, error: err.message };
  }
}

async function runSweepIfDue(minIntervalMs = 60000) {
  const now = Date.now();
  if (global.__lastSweepAt && now - global.__lastSweepAt < minIntervalMs) {
    return { swept: 0, skipped: true };
  }
  if (!global.__activeSweepPromise) {
    global.__lastSweepAt = now;
    global.__activeSweepPromise = runSweep().finally(() => {
      global.__activeSweepPromise = null;
    });
  }
  return global.__activeSweepPromise;
}

function startSweeperJob() {
  console.log('[SWEEPER] Starting background reservation & stale monitor job (interval: 60s)');
  runSweep();
  return setInterval(runSweep, 60000);
}

module.exports = {
  startSweeperJob,
  runSweep,
  runSweepIfDue
};
