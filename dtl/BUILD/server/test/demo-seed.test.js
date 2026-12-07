const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const { seedDemo } = require('../src/db/demo-seed');
const { DEMO_URI } = require('../src/db/demo-reset');
const { Facility, Medicine, Inventory, Reservation, Feedback, Report, User } = require('../src/db/mongo');

const FIXED_REF = '2026-12-07T12:00:00.000Z';

test.after(async () => {
  await mongoose.disconnect();
});

const stripMongoIds = (obj) => JSON.parse(JSON.stringify(obj, (k, v) => (k === '_id' || k === '__v' ? undefined : v)));

test('demo:reseed is 100% deterministic with identical snapshot across repeated runs', async () => {
  await seedDemo({ disconnect: false, referenceNow: FIXED_REF });
  const snap1 = stripMongoIds({
    facilities: await Facility.find({}).sort({ id: 1 }).lean(),
    medicines: await Medicine.find({}).sort({ id: 1 }).lean(),
    inventories: await Inventory.find({}).sort({ id: 1 }).lean(),
    reservations: await Reservation.find({}).sort({ id: 1 }).lean(),
    users: await User.find({}).sort({ id: 1 }).lean()
  });

  await seedDemo({ disconnect: false, referenceNow: FIXED_REF });
  const snap2 = stripMongoIds({
    facilities: await Facility.find({}).sort({ id: 1 }).lean(),
    medicines: await Medicine.find({}).sort({ id: 1 }).lean(),
    inventories: await Inventory.find({}).sort({ id: 1 }).lean(),
    reservations: await Reservation.find({}).sort({ id: 1 }).lean(),
    users: await User.find({}).sort({ id: 1 }).lean()
  });

  assert.deepEqual(snap1, snap2);
  assert.equal(mongoose.connection.name, 'medicine_platform_demo');
  assert.ok(DEMO_URI.endsWith('/medicine_platform_demo'));
});

test('seeded F1-F4 facilities, scenarios, freshness distributions & reserved invariants match specification', async () => {
  const [facs, meds, invs, holds, fbs, reps] = await Promise.all([
    Facility.find({}).lean(),
    Medicine.find({}).lean(),
    Inventory.find({}).lean(),
    Reservation.find({ status: { $in: ['pending', 'confirmed'] } }).lean(),
    Feedback.find({}).lean(),
    Report.find({ status: 'open' }).lean()
  ]);

  assert.equal(facs.length, 8);
  assert.deepEqual(facs.map(f => f.id).sort(), ['F1', 'F2', 'F3', 'F4', 'H1', 'H2', 'H3', 'H4']);
  assert.equal(meds.length, 90);
  assert.ok(invs.length >= 340 && invs.length <= 360, `Expected ~350 inventory rows, got ${invs.length}`);

  const findInv = (fId, mId) => invs.find(i => i.facility_id === fId && i.medicine_id === mId);

  // Dolo 650 scenario
  assert.equal(findInv('F3', 'med-dolo-650').quantity, 120);
  assert.equal(findInv('F4', 'med-dolo-650').quantity, 6);
  assert.equal(findInv('F2', 'med-dolo-650').quantity, 0);
  assert.equal(findInv('F1', 'med-dolo-650'), undefined);

  // Azithral 500 + generic azithromycin scenario
  assert.equal(findInv('F2', 'med-azithral-500').quantity, 1);
  assert.equal(findInv('F4', 'med-azithral-500').quantity, 3);
  assert.equal(findInv('F3', 'med-azithral-500').quantity, 30);
  assert.equal(findInv('F1', 'med-azithral-500'), undefined);
  assert.equal(findInv('F1', 'med-ja-azith-500').quantity, 20);

  // Insulin glargine: no inventory record at any facility
  assert.equal(invs.filter(i => i.medicine_id === 'med-insulin-glargine').length, 0);

  // Amlodipine 5 reserved_quantity invariant == sum of active holds (4 + 6 = 10)
  const amlF3 = findInv('F3', 'med-amlodipine-5');
  assert.equal(amlF3.quantity, 50);
  assert.equal(amlF3.reserved_quantity, 10);
  const amlHolds = holds.filter(h => h.facility_id === 'F3' && h.medicine_id === 'med-amlodipine-5');
  assert.equal(amlHolds.length, 2);
  assert.equal(amlHolds.reduce((s, h) => s + h.quantity, 0), 10);

  // Every inventory row satisfies reserved_quantity === sum of active holds
  for (const inv of invs) {
    const activeSum = holds
      .filter(h => h.facility_id === inv.facility_id && h.medicine_id === inv.medicine_id)
      .reduce((s, h) => s + h.quantity, 0);
    assert.equal(inv.reserved_quantity, activeSum, `Mismatch on ${inv.facility_id}/${inv.medicine_id}`);
  }

  // Freshness profiles relative to FIXED_REF
  const refMs = new Date(FIXED_REF).getTime();
  const f3Invs = invs.filter(i => i.facility_id === 'F3');
  const f3FreshPct = f3Invs.filter(i => i.last_verified_at && refMs - new Date(i.last_verified_at).getTime() < 24 * 3600000).length / f3Invs.length;
  assert.ok(f3FreshPct >= 0.90, `F3 fresh ratio ${f3FreshPct} must be >= 0.90`);

  const f1Invs = invs.filter(i => i.facility_id === 'F1');
  const f1Aging26to40 = f1Invs.filter(i => {
    if (!i.last_verified_at) return false;
    const h = (refMs - new Date(i.last_verified_at).getTime()) / 3600000;
    return h >= 26 && h <= 40;
  });
  assert.ok(f1Aging26to40.length >= 10, `F1 must have >=10 aging rows (26-40h), got ${f1Aging26to40.length}`);

  const f2Invs = invs.filter(i => i.facility_id === 'F2');
  const f2Stale = f2Invs.filter(i => i.last_verified_at && (refMs - new Date(i.last_verified_at).getTime()) > 48 * 3600000);
  assert.ok(f2Stale.length / f2Invs.length >= 0.65, `F2 stale ratio must be ~70%`);

  // Feedback & Reports counts
  assert.equal(fbs.filter(f => f.facility_id === 'F3').length, 12);
  assert.equal(fbs.filter(f => f.facility_id === 'F1').length, 5);
  assert.equal(fbs.filter(f => f.facility_id === 'F2').length, 1);
  assert.equal(fbs.filter(f => f.facility_id === 'F4').length, 3);
  assert.equal(reps.filter(r => r.facility_id === 'F4').length, 1);
});
