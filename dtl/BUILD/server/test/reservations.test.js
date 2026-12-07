process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/medicine_platform_test';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const mongoose = require('mongoose');

const { app } = require('../src/server');
const { connectDB, User, Facility, Medicine, Inventory, Reservation } = require('../src/db/mongo');
const { runSweep } = require('../src/jobs/sweeper');

let server;
let baseUrl;
const suffix = Date.now().toString(36);

const medId = `med-p3-${suffix}`;
const missingMedId = `med-p3-none-${suffix}`;
let staff1Token;
let staff2Token;
let staff1Id;
let staff2Id;

const open24Hours = { timezone: 'Asia/Kolkata', is_24x7: true };

test.before(async () => {
  await connectDB();
  server = app.listen(0);
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;

  await Medicine.create([
    {
      id: medId,
      brand_name: `TestMed-${suffix}`,
      generic_name: 'TestGeneric',
      composition: 'TestGeneric 500mg',
      strength: '500mg',
      form: 'tablet',
      price: 40
    },
    {
      id: missingMedId,
      brand_name: `UnstockedMed-${suffix}`,
      generic_name: 'UnstockedSalt',
      composition: 'UnstockedSalt 10mg',
      strength: '10mg',
      form: 'tablet'
    }
  ]);

  const reg1 = await (await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: `p3_staff1_${suffix}`,
      password: 'Password123',
      role: 'staff',
      facilityName: 'Test Pharmacy One',
      facilityAddress: 'Bengaluru',
      facilityPhone: '+919845011111',
      opening_hours: open24Hours,
      facilityLat: 12.95,
      facilityLng: 77.55
    })
  })).json();
  staff1Token = reg1.accessToken;
  staff1Id = reg1.user.id;
  global.__p3Fac1 = reg1.facilities[0].id;

  const reg2 = await (await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: `p3_staff2_${suffix}`,
      password: 'Password123',
      role: 'staff',
      facilityName: 'Test Pharmacy Two',
      facilityAddress: 'Bengaluru',
      facilityPhone: '+919845022222',
      opening_hours: open24Hours,
      facilityLat: 12.96,
      facilityLng: 77.56
    })
  })).json();
  staff2Token = reg2.accessToken;
  staff2Id = reg2.user.id;
  global.__p3Fac2 = reg2.facilities[0].id;

  await Facility.updateMany(
    { id: { $in: [global.__p3Fac1, global.__p3Fac2] } },
    { $set: { status: 'verified', verified_at: new Date(), opening_hours: open24Hours } }
  );
});

test.after(async () => {
  await Reservation.deleteMany({ facility_id: { $in: [global.__p3Fac1, global.__p3Fac2] } });
  await Inventory.deleteMany({ facility_id: { $in: [global.__p3Fac1, global.__p3Fac2] } });
  await Facility.deleteMany({ id: { $in: [global.__p3Fac1, global.__p3Fac2] } });
  await User.deleteMany({ id: { $in: [staff1Id, staff2Id] } });
  await Medicine.deleteMany({ id: { $in: [medId, missingMedId] } });
  if (server) server.close();
  await mongoose.disconnect();
});

test('never auto-creates inventory when medicine is unstocked', async () => {
  const res = await fetch(`${baseUrl}/reservations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      facility_id: global.__p3Fac1,
      medicine_id: missingMedId,
      quantity: 1,
      idempotency_key: `unstocked-${suffix}`
    })
  });
  assert.equal(res.status, 404);
  const body = await res.json();
  assert.equal(body.error.code, 'INVENTORY_NOT_FOUND');
  const invCount = await Inventory.countDocuments({ facility_id: global.__p3Fac1, medicine_id: missingMedId });
  assert.equal(invCount, 0);
});

test('two concurrent requests for the last unit: exactly one succeeds', async () => {
  await Inventory.deleteMany({ facility_id: global.__p3Fac1, medicine_id: medId });
  const now = new Date();
  await Inventory.create({
    id: `inv-p3-last-${suffix}`,
    facility_id: global.__p3Fac1,
    medicine_id: medId,
    status: 'low',
    quantity: 1,
    reserved_quantity: 0,
    unit_price: 40,
    last_updated: now,
    last_verified_at: now,
    verification_method: 'manual'
  });

  const [r1, r2] = await Promise.all([
    fetch(`${baseUrl}/reservations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        facility_id: global.__p3Fac1,
        medicine_id: medId,
        quantity: 1,
        nickname: 'Raju',
        idempotency_key: `last1-${suffix}`
      })
    }),
    fetch(`${baseUrl}/reservations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        facility_id: global.__p3Fac1,
        medicine_id: medId,
        quantity: 1,
        nickname: 'Raju2',
        idempotency_key: `last2-${suffix}`
      })
    })
  ]);

  const statuses = [r1.status, r2.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [201, 409]);

  const inv = await Inventory.findOne({ facility_id: global.__p3Fac1, medicine_id: medId }).lean();
  assert.equal(inv.reserved_quantity, 1);

  const winnerBody = r1.status === 201 ? await r1.json() : await r2.json();
  assert.ok(winnerBody.reservation.access_secret);
  assert.ok(winnerBody.secret_link.includes(`/r/${winnerBody.reservation.id}#`));
  assert.match(winnerBody.reservation.code, /^\d{6}$/);
  global.__winnerSecret = winnerBody.reservation.access_secret;
  global.__winnerId = winnerBody.reservation.id;
});

test('wrong pickup code is rejected and never falls back to another pending reservation', async () => {
  const wrongRes = await fetch(`${baseUrl}/reservations/code/collect`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${staff1Token}`
    },
    body: JSON.stringify({ code: '000000', facility_id: global.__p3Fac1 })
  });
  assert.equal(wrongRes.status, 404);
});

test('other facility staff is rejected when viewing, confirming, or collecting a reservation', async () => {
  const active = await Reservation.findOne({ id: global.__winnerId }).lean();
  assert.ok(active);
  assert.ok(active.access_secret_hash);
  assert.equal(active.access_secret, undefined); // plaintext is never stored

  // Unauthenticated view without secret is forbidden
  const noSecretView = await fetch(`${baseUrl}/reservations/${active.id}`);
  assert.equal(noSecretView.status, 403);

  // View with valid secret succeeds and does not leak hash
  const secretView = await fetch(`${baseUrl}/reservations/${active.id}`, {
    headers: { 'X-Reservation-Secret': global.__winnerSecret }
  });
  assert.equal(secretView.status, 200);
  const viewData = await secretView.json();
  assert.equal(viewData.reservation.access_secret, undefined);
  assert.equal(viewData.reservation.access_secret_hash, undefined);

  // Staff 2 attempting to collect Staff 1's code fails
  const wrongFacCollect = await fetch(`${baseUrl}/reservations/code/collect`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${staff2Token}`
    },
    body: JSON.stringify({ code: active.code })
  });
  assert.equal(wrongFacCollect.status, 404);

  // Staff 2 explicitly targeting Staff 1's facility fails with 403 FORBIDDEN_FACILITY
  const crossFacCollect = await fetch(`${baseUrl}/reservations/code/collect`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${staff2Token}`
    },
    body: JSON.stringify({ code: active.code, facility_id: global.__p3Fac1 })
  });
  assert.equal(crossFacCollect.status, 403);
  const crossData = await crossFacCollect.json();
  assert.equal(crossData.error.code, 'FORBIDDEN_FACILITY');

  // Staff 2 attempting to reject Staff 1's reservation fails with 403
  const crossReject = await fetch(`${baseUrl}/reservations/${active.id}/reject`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${staff2Token}` }
  });
  assert.equal(crossReject.status, 403);
});

test('cancel then sweeper releases reserved stock exactly once', async () => {
  const active = await Reservation.findOne({ id: global.__winnerId }).lean();
  assert.ok(active);

  const badCancel = await fetch(`${baseUrl}/reservations/${active.id}/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: 'wrong-secret' })
  });
  assert.equal(badCancel.status, 403);

  const cancelRes = await fetch(`${baseUrl}/reservations/${active.id}/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: global.__winnerSecret })
  });
  assert.equal(cancelRes.status, 200);

  const cancelAgain = await fetch(`${baseUrl}/reservations/${active.id}/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: global.__winnerSecret })
  });
  assert.equal(cancelAgain.status, 200);

  await Reservation.updateOne({ id: active.id }, { $set: { hold_expires_at: new Date(Date.now() - 60000) } });
  await runSweep();
  await runSweep();

  const inv = await Inventory.findOne({ facility_id: global.__p3Fac1, medicine_id: medId }).lean();
  assert.equal(inv.reserved_quantity, 0);
  assert.equal(inv.quantity, 1);
});

test('sweeper expires overdue hold idempotently', async () => {
  const createRes = await (await fetch(`${baseUrl}/reservations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      facility_id: global.__p3Fac1,
      medicine_id: medId,
      quantity: 1,
      idempotency_key: `sweep-${suffix}`
    })
  })).json();
  assert.ok(createRes.reservation?.id);

  await Reservation.updateOne({ id: createRes.reservation.id }, { $set: { hold_expires_at: new Date(Date.now() - 1000) } });
  const count1 = await runSweep();
  const count2 = await runSweep();
  assert.equal(count1 >= 1, true);
  assert.equal(count2, 0);

  const inv = await Inventory.findOne({ facility_id: global.__p3Fac1, medicine_id: medId }).lean();
  assert.equal(inv.reserved_quantity, 0);
  assert.equal(inv.quantity, 1);
});

test('collect updates quantity and reserved_quantity together consistently', async () => {
  await Inventory.updateOne(
    { facility_id: global.__p3Fac1, medicine_id: medId },
    { $set: { quantity: 3, reserved_quantity: 0, status: 'low', last_verified_at: new Date() } }
  );

  const createRes = await (await fetch(`${baseUrl}/reservations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      facility_id: global.__p3Fac1,
      medicine_id: medId,
      quantity: 2,
      idempotency_key: `collect-${suffix}`
    })
  })).json();

  const collectRes = await fetch(`${baseUrl}/reservations/code/collect`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${staff1Token}`
    },
    body: JSON.stringify({ code: createRes.reservation.code, facility_id: global.__p3Fac1 })
  });
  assert.equal(collectRes.status, 200);

  const inv = await Inventory.findOne({ facility_id: global.__p3Fac1, medicine_id: medId }).lean();
  assert.equal(inv.quantity, 1);
  assert.equal(inv.reserved_quantity, 0);
  assert.equal(inv.status, 'low');

  const updated = await Reservation.findOne({ id: createRes.reservation.id }).lean();
  assert.equal(updated.status, 'collected');
  assert.ok(updated.collected_at);
});
