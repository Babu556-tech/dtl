const { expireOverdueReservations } = require('../services/reservationService');
const { runReconciliation } = require('./reconciler');
const { runRetentionSweep } = require('./retention');
const { IS_SERVERLESS } = require('../config/constants');

async function runSweep() {
  try {
    const expiredCount = await expireOverdueReservations();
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
  if (IS_SERVERLESS || process.env.DISABLE_BACKGROUND_JOBS === 'true') {
    console.log('[SWEEPER] Serverless mode active — relying on lazy expiry + /api/v1/maintenance.');
    return null;
  }

  console.log('[SWEEPER] Starting local background reservation, reconciliation & retention jobs (interval: 60s)');
  runSweep();
  const sweepTimer = setInterval(runSweep, 60000);
  if (typeof sweepTimer.unref === 'function') sweepTimer.unref();

  setTimeout(() => runReconciliation().catch(() => {}), 5000);
  const reconcileTimer = setInterval(() => runReconciliation().catch(() => {}), 15 * 60 * 1000);
  if (typeof reconcileTimer.unref === 'function') reconcileTimer.unref();

  setTimeout(() => runRetentionSweep().catch(() => {}), 10000);
  const retentionTimer = setInterval(() => runRetentionSweep().catch(() => {}), 24 * 60 * 60 * 1000);
  if (typeof retentionTimer.unref === 'function') retentionTimer.unref();

  return sweepTimer;
}

module.exports = { runSweep, startSweeperJob };
