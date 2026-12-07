require('../config/constants');
const mongoose = require('mongoose');
const { Inventory, Facility, connectDB } = require('./mongo');

/**
 * Rollback Swasthya 2.0 schema additions safely without dropping core collections or reservations.
 * Note: Plaintext access_secret values hashed during v2 cannot be un-hashed; active holds remain safely tracked.
 */
async function rollbackV2({ disconnect = true } = {}) {
  await connectDB();
  const db = mongoose.connection.db;

  const invRes = await Inventory.updateMany(
    {},
    { $unset: { last_verified_at: '', verification_method: '', verified_by: '', version: '' } }
  );

  const facRes = await Facility.updateMany(
    {},
    { $unset: { opening_hours: '' } }
  );

  const resRes = await db.collection('reservations').updateMany(
    { idempotency_key: null },
    { $unset: { idempotency_key: '' } }
  );

  const summary = {
    inventoriesRolledBack: invRes.modifiedCount,
    facilitiesRolledBack: facRes.modifiedCount,
    reservationsCleaned: resRes.modifiedCount
  };
  console.log('[ROLLBACK v2] Completed:', summary);
  if (disconnect) {
    await mongoose.disconnect();
  }
  return summary;
}

if (require.main === module) {
  rollbackV2({ disconnect: true })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[ROLLBACK v2] Failed:', err);
      process.exit(1);
    });
}

module.exports = { rollbackV2 };

