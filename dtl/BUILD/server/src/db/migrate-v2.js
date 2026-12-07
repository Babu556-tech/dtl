const crypto = require('crypto');
require('../config/constants');
const mongoose = require('mongoose');
const { Inventory, Facility, Reservation, connectDB } = require('./mongo');
const { normalizeOpeningHours } = require('../domain/openingHours');

async function migrateV2({ disconnect = true } = {}) {
  await connectDB();
  const db = mongoose.connection.db;
  const now = new Date();

  // 1. Backfill Inventory: last_verified_at = last_updated, verification_method, version
  const invDocs = await Inventory.find({
    $or: [
      { last_verified_at: null },
      { last_verified_at: { $exists: false } },
      { version: { $exists: false } }
    ]
  }).lean();

  let invUpdated = 0;
  for (const inv of invDocs) {
    const setFields = {};
    if (!inv.last_verified_at && inv.last_updated) {
      setFields.last_verified_at = inv.last_updated;
    }
    if (!inv.verification_method) {
      setFields.verification_method = 'migration';
    }
    if (inv.version === undefined || inv.version === null) {
      setFields.version = 1;
    }
    if (Object.keys(setFields).length > 0) {
      await Inventory.updateOne({ id: inv.id }, { $set: setFields });
      invUpdated++;
    }
  }

  // 2. Backfill Facility: structured opening_hours (Asia/Kolkata)
  const facDocs = await Facility.find({}).lean();
  let facUpdated = 0;
  for (const fac of facDocs) {
    if (!fac.opening_hours || !fac.opening_hours.mon) {
      const normalized = normalizeOpeningHours(fac);
      await Facility.updateOne({ id: fac.id }, { $set: { opening_hours: normalized } });
      facUpdated++;
    }
  }

  // 3. Migrate Reservation: hash plaintext access_secret into access_secret_hash, backfill status_history & timestamps
  const resCol = db.collection('reservations');
  const rawReservations = await resCol.find({}).toArray();
  let resUpdated = 0;
  for (const r of rawReservations) {
    const setFields = {};
    const unsetFields = {};

    if (!r.access_secret_hash) {
      const rawSecret = r.access_secret || crypto.randomBytes(24).toString('hex');
      setFields.access_secret_hash = crypto.createHash('sha256').update(String(rawSecret)).digest('hex');
    }
    if (r.access_secret !== undefined) {
      unsetFields.access_secret = '';
    }
    if (!Array.isArray(r.status_history) || r.status_history.length === 0) {
      const hist = [{ status: r.status || 'pending', at: r.created_at || now, by: 'migration', reason: null }];
      setFields.status_history = hist;
    }
    if (r.status === 'rejected' && !r.rejected_at) setFields.rejected_at = r.created_at || now;
    if (r.status === 'cancelled' && !r.cancelled_at) setFields.cancelled_at = r.created_at || now;
    if (r.status === 'expired' && !r.expired_at) setFields.expired_at = r.hold_expires_at || now;

    if (Object.keys(setFields).length > 0 || Object.keys(unsetFields).length > 0) {
      const updateOp = {};
      if (Object.keys(setFields).length > 0) updateOp.$set = setFields;
      if (Object.keys(unsetFields).length > 0) updateOp.$unset = unsetFields;
      await resCol.updateOne({ _id: r._id }, updateOp);
      resUpdated++;
    }
  }

  // Ensure SearchEvent indexes exist cleanly
  await mongoose.connection.model('SearchEvent').syncIndexes().catch(() => {});

  const summary = { invUpdated, facUpdated, resUpdated };
  console.log('[MIGRATE v2] Completed:', summary);
  if (disconnect) {
    await mongoose.disconnect();
  }
  return summary;
}

if (require.main === module) {
  migrateV2({ disconnect: true })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[MIGRATE v2] Failed:', err);
      process.exit(1);
    });
}

module.exports = { migrateV2 };

