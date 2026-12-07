const { Reservation, Inventory, Medicine, Facility } = require('../db/mongo');
const Notifier = require('../modules/notifications/notifier');
const { runReconciliation } = require('./reconciler');
const { runRetentionSweep } = require('./retention');

async function runSweep() {
  const now = new Date();
  let expiredCount = 0;

  try {
    const candidates = await Reservation.find({
      status: { $in: ['pending', 'confirmed'] },
      hold_expires_at: { $lte: now }
    }).select('id').lean();

    for (const candidate of candidates) {
      // Atomic conditional transition guarantees each reservation releases stock at most once
      const expired = await Reservation.findOneAndUpdate(
        {
          id: candidate.id,
          status: { $in: ['pending', 'confirmed'] },
          hold_expires_at: { $lte: now }
        },
        {
          $set: { status: 'expired', expired_at: now },
          $push: { status_history: { status: 'expired', at: now, by: 'sweeper', reason: 'Hold period expired' } }
        },
        { returnDocument: 'after' }
      );

      if (!expired) continue;

      await Inventory.findOneAndUpdate(
        { facility_id: expired.facility_id, medicine_id: expired.medicine_id },
        [
          {
            $set: {
              reserved_quantity: {
                $max: [0, { $subtract: [{ $ifNull: ['$reserved_quantity', 0] }, expired.quantity] }]
              },
              version: { $add: [{ $ifNull: ['$version', 1] }, 1] }
            }
          }
        ],
        { updatePipeline: true }
      );

      expiredCount++;

      const med = await Medicine.findOne({ id: expired.medicine_id }).lean();
      const fac = await Facility.findOne({ id: expired.facility_id }).lean();

      console.log(`[SWEEPER] Expired reservation ${expired.id} (${expired.code}) for medicine ${med?.brand_name || expired.medicine_id}`);

      Notifier.send({
        userId: expired.user_id,
        type: 'RESERVATION_EXPIRED',
        channel: 'sms',
        payload: {
          title: 'Hold Expired',
          message: `Your hold period for ${med?.brand_name || 'medicine'} at ${fac?.name || 'facility'} has expired and quantity released.`,
          reservationId: expired.id
        }
      }).catch(() => {});
    }

    if (expiredCount > 0) {
      console.log(`[SWEEPER] Automatically cleared ${expiredCount} expired reservations.`);
    }
    return expiredCount;
  } catch (err) {
    console.error('[SWEEPER] Error during background sweep:', err);
    return 0;
  }
}

function startSweeperJob() {
  console.log('[SWEEPER] Starting background reservation, reconciliation & retention jobs (interval: 60s)');
  runSweep();
  const sweepTimer = setInterval(runSweep, 60000);
  const reconcileTimer = setInterval(() => {
    runReconciliation({ autoFix: false }).catch(() => {});
  }, 5 * 60000);
  const retentionTimer = setInterval(() => {
    runRetentionSweep().catch(() => {});
  }, 24 * 3600000);
  return { sweepTimer, reconcileTimer, retentionTimer };
}

module.exports = {
  startSweeperJob,
  runSweep
};
