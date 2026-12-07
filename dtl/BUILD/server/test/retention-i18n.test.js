process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/medicine_platform_test';

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const { connectDB, SearchEvent, Reservation } = require('../src/db/mongo');
const { runRetentionSweep } = require('../src/jobs/retention');

const suffix = Date.now().toString(36);
const oldSearchId = `se-ret-old-${suffix}`;
const freshSearchId = `se-ret-new-${suffix}`;
const oldResId = `res-ret-old-${suffix}`;

test.before(async () => {
  await connectDB();
});

test.after(async () => {
  await SearchEvent.deleteMany({ id: { $in: [oldSearchId, freshSearchId] } });
  await Reservation.deleteMany({ id: oldResId });
  await mongoose.disconnect();
});

test('en/kn/hi translation keys have exact parity', () => {
  const out = execFileSync(process.execPath, [path.resolve(__dirname, 'check-i18n.mjs')], { encoding: 'utf8' });
  assert.ok(out.includes('i18n parity check passed'));
});

test('90-day privacy retention job anonymizes old SearchEvent and terminal Reservation records only', async () => {
  const oldDate = new Date(Date.now() - 95 * 24 * 3600000);
  const recentDate = new Date(Date.now() - 5 * 24 * 3600000);

  await SearchEvent.create([
    { id: oldSearchId, normalized_query: 'dolo', raw_query_redacted: 'Dolo 650', result_count: 2, timestamp: oldDate },
    { id: freshSearchId, normalized_query: 'dolo', raw_query_redacted: 'Dolo 650', result_count: 2, timestamp: recentDate }
  ]);

  await Reservation.create({
    id: oldResId,
    code: String(Math.floor(100000 + Math.random() * 899999)),
    access_secret_hash: '00'.repeat(32),
    user_id: 'usr-old-patient',
    patient_nickname: 'RajuOld',
    facility_id: 'fac-old',
    medicine_id: 'med-old',
    quantity: 1,
    status: 'collected',
    hold_expires_at: oldDate,
    created_at: oldDate
  });

  const summary = await runRetentionSweep({ retentionDays: 90 });
  assert.ok(summary.searchEventsAnonymised >= 1);
  assert.ok(summary.reservationsAnonymised >= 1);

  const oldSe = await SearchEvent.findOne({ id: oldSearchId }).lean();
  const newSe = await SearchEvent.findOne({ id: freshSearchId }).lean();
  const oldRes = await Reservation.findOne({ id: oldResId }).lean();

  assert.equal(oldSe.raw_query_redacted, null);
  assert.ok(oldSe.anonymised_at);
  assert.equal(newSe.raw_query_redacted, 'Dolo 650');
  assert.equal(newSe.anonymised_at, null);
  assert.equal(oldRes.patient_nickname, null);
  assert.equal(oldRes.user_id, 'anonymised-90d');
});

