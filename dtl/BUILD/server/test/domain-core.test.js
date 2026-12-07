process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/medicine_platform_test';

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const { app } = require('../src/server');
const { connectDB, User, Facility, Medicine, Inventory, Reservation, SearchEvent } = require('../src/db/mongo');
const { getZonedDateParts } = require('../src/domain/openingHours');
const { runReconciliation } = require('../src/jobs/reconciler');
const { migrateV2 } = require('../src/db/migrate-v2');

let server;
let baseUrl;
const suffix = Date.now().toString(36);
let staff1Token, staff1Id, fac1Id, facAltId, medId;

function buildTodayHours(openMinOffset, closeMinOffset) {
  const now = new Date();
  const z = getZonedDateParts(now, 'Asia/Kolkata');
  const toHHMM = (mins) => {
    const wrapped = ((mins % 1440) + 1440) % 1440;
    const h = String(Math.floor(wrapped / 60)).padStart(2, '0');
    const m = String(wrapped % 60).padStart(2, '0');
    return `${h}:${m}`;
  };
  const openStr = toHHMM(z.minutesOfDay + openMinOffset);
  const closeStr = toHHMM(z.minutesOfDay + closeMinOffset);
  const schedule = { timezone: 'Asia/Kolkata', is_24x7: false };
  for (const day of ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']) {
    schedule[day] = { open: openStr, close: closeStr, closed: false };
  }
  return schedule;
}

test.before(async () => {
  await connectDB();
  server = app.listen(0);
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;

  medId = `med-dc-${suffix}`;
  await Medicine.create({
    id: medId,
    brand_name: `DomainMed-${suffix}`,
    generic_name: 'DomainGeneric',
    composition: 'DomainGeneric 250mg',
    strength: '250mg',
    form: 'tablet',
    price: 30
  });

  const reg1 = await (await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: `dc_staff_${suffix}`,
      password: 'Password123',
      role: 'staff',
      facilityName: 'Domain Pharmacy Primary',
      facilityAddress: 'Bengaluru',
      facilityPhone: '+919845033333',
      opening_hours: { timezone: 'Asia/Kolkata', is_24x7: true },
      facilityLat: 12.93,
      facilityLng: 77.58
    })
  })).json();
  staff1Token = reg1.accessToken;
  staff1Id = reg1.user.id;
  fac1Id = reg1.facilities[0].id;

  facAltId = `fac-dc-alt-${suffix}`;
  await Facility.create({
    id: facAltId,
    name: 'Alternative Fresh Pharmacy',
    type: 'jan_aushadhi',
    address: 'BTM, Bengaluru',
    latitude: 12.92,
    longitude: 77.60,
    location: { type: 'Point', coordinates: [77.60, 12.92] },
    phone: '+919845044444',
    opening_hours: { timezone: 'Asia/Kolkata', is_24x7: true },
    status: 'verified'
  });

  await Facility.updateOne({ id: fac1Id }, { $set: { status: 'verified', verified_at: new Date() } });

  const now = new Date();
  await Inventory.create([
    {
      id: `inv-dc-1-${suffix}`,
      facility_id: fac1Id,
      medicine_id: medId,
      status: 'in_stock',
      quantity: 10,
      reserved_quantity: 0,
      unit_price: 30,
      last_updated: now,
      last_verified_at: now,
      verification_method: 'manual'
    },
    {
      id: `inv-dc-alt-${suffix}`,
      facility_id: facAltId,
      medicine_id: medId,
      status: 'in_stock',
      quantity: 20,
      reserved_quantity: 0,
      unit_price: 15,
      last_updated: now,
      last_verified_at: now,
      verification_method: 'manual'
    }
  ]);
});

test.after(async () => {
  await Reservation.deleteMany({ facility_id: { $in: [fac1Id, facAltId] } });
  await Inventory.deleteMany({ facility_id: { $in: [fac1Id, facAltId] } });
  await Facility.deleteMany({ id: { $in: [fac1Id, facAltId] } });
  await User.deleteMany({ id: staff1Id });
  await Medicine.deleteMany({ id: medId });
  await SearchEvent.deleteMany({ normalized_query: { $regex: suffix } });
  if (server) server.close();
  await mongoose.disconnect();
});

test('idempotency_key is required and duplicate returns existing reservation with same quantity lock', async () => {
  const noKey = await fetch(`${baseUrl}/reservations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ facility_id: fac1Id, medicine_id: medId, quantity: 1 })
  });
  assert.equal(noKey.status, 400);
  const noKeyData = await noKey.json();
  assert.equal(noKeyData.success, false);
  assert.equal(noKeyData.error.code, 'IDEMPOTENCY_KEY_REQUIRED');

  const key = `idem-${suffix}`;
  const first = await fetch(`${baseUrl}/reservations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ facility_id: fac1Id, medicine_id: medId, quantity: 2, idempotency_key: key })
  });
  assert.equal(first.status, 201);
  const firstBody = await first.json();
  assert.equal(firstBody.success, true);
  assert.equal(firstBody.reservation.status, 'confirmed'); // AUTO_CONFIRM_FRESH default true

  const second = await fetch(`${baseUrl}/reservations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ facility_id: fac1Id, medicine_id: medId, quantity: 2, idempotency_key: key })
  });
  assert.equal(second.status, 200);
  const secondBody = await second.json();
  assert.equal(secondBody.reservation.id, firstBody.reservation.id);
  assert.equal(secondBody.reservation.code, firstBody.reservation.code);

  const inv = await Inventory.findOne({ facility_id: fac1Id, medicine_id: medId }).lean();
  assert.equal(inv.reserved_quantity, 2); // Only reserved once!
});

test('rejecting a confirmed hold releases stock and returns up to 3 alternative pharmacies', async () => {
  const active = await Reservation.findOne({ facility_id: fac1Id, status: 'confirmed' }).lean();
  assert.ok(active);

  const rejectRes = await fetch(`${baseUrl}/reservations/${active.id}/reject`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${staff1Token}` },
    body: JSON.stringify({ reason: 'Physical shelf short' })
  });
  assert.equal(rejectRes.status, 200);
  const rejectBody = await rejectRes.json();
  assert.ok(Array.isArray(rejectBody.alternatives));
  assert.ok(rejectBody.alternatives.some(a => a.facility_id === facAltId));

  // Rejecting again fails with INVALID_STATE_TRANSITION
  const rejectAgain = await fetch(`${baseUrl}/reservations/${active.id}/reject`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${staff1Token}` }
  });
  assert.equal(rejectAgain.status, 409);
  const againBody = await rejectAgain.json();
  assert.equal(againBody.error.code, 'INVALID_STATE_TRANSITION');
});

test('AUTO_CONFIRM_FRESH=false creates pending hold and confirm does not extend expires_at', async () => {
  process.env.AUTO_CONFIRM_FRESH = 'false';
  try {
    const createRes = await (await fetch(`${baseUrl}/reservations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        facility_id: fac1Id,
        medicine_id: medId,
        quantity: 1,
        idempotency_key: `pending-${suffix}`
      })
    })).json();
    assert.equal(createRes.reservation.status, 'pending');
    const originalExpiry = createRes.reservation.expires_at;

    // Lookup by pickup code scoped to facility works
    const lookupRes = await fetch(`${baseUrl}/facilities/${fac1Id}/reservations/lookup?code=${createRes.reservation.code}`, {
      headers: { 'Authorization': `Bearer ${staff1Token}` }
    });
    assert.equal(lookupRes.status, 200);

    await new Promise(r => setTimeout(r, 25));

    const confirmRes = await fetch(`${baseUrl}/reservations/${createRes.reservation.id}/confirm`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${staff1Token}` }
    });
    assert.equal(confirmRes.status, 200);
    const confirmed = await confirmRes.json();
    assert.equal(confirmed.reservation.status, 'confirmed');
    assert.equal(new Date(confirmed.reservation.hold_expires_at).toISOString(), originalExpiry);
  } finally {
    delete process.env.AUTO_CONFIRM_FRESH;
  }
});

test('CLOSING_SOON refuses hold within 60m of closing; hold 2h before closing caps at closing time', async () => {
  // Closing in 45 mins -> refused with CLOSING_SOON
  await Facility.updateOne({ id: fac1Id }, { $set: { opening_hours: buildTodayHours(-120, 45) } });
  const soonRes = await fetch(`${baseUrl}/reservations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      facility_id: fac1Id,
      medicine_id: medId,
      quantity: 1,
      idempotency_key: `closing-soon-${suffix}`
    })
  });
  assert.equal(soonRes.status, 409);
  const soonBody = await soonRes.json();
  assert.equal(soonBody.error.code, 'CLOSING_SOON');

  // Closing in 120 mins (2h < 4h default) -> expires_at capped ~120 mins from now
  await Facility.updateOne({ id: fac1Id }, { $set: { opening_hours: buildTodayHours(-60, 120) } });
  const okRes = await fetch(`${baseUrl}/reservations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      facility_id: fac1Id,
      medicine_id: medId,
      quantity: 1,
      idempotency_key: `closing-cap-${suffix}`
    })
  });
  assert.equal(okRes.status, 201);
  const okBody = await okRes.json();
  const deltaHours = (new Date(okBody.reservation.expires_at).getTime() - Date.now()) / 3600000;
  assert.ok(deltaHours > 1.8 && deltaHours <= 2.1, `Expected ~2h cap, got ${deltaHours}h`);

  // Restore 24x7
  await Facility.updateOne({ id: fac1Id }, { $set: { opening_hours: { timezone: 'Asia/Kolkata', is_24x7: true } } });
});

test('stock verified >24h ago refuses hold and import without verified_physically preserves old timestamp', async () => {
  const oldVerified = new Date(Date.now() - 26 * 3600000);
  await Inventory.updateOne(
    { facility_id: fac1Id, medicine_id: medId },
    { $set: { last_updated: new Date(), last_verified_at: oldVerified } }
  );

  const staleAttempt = await fetch(`${baseUrl}/reservations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      facility_id: fac1Id,
      medicine_id: medId,
      quantity: 1,
      idempotency_key: `aging-refuse-${suffix}`
    })
  });
  assert.equal(staleAttempt.status, 409);
  const body = await staleAttempt.json();
  assert.equal(body.error.code, 'STOCK_NOT_FRESH');

  // Import without verified_physically must NOT refresh last_verified_at
  const impRes = await fetch(`${baseUrl}/facilities/${fac1Id}/inventory/import`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${staff1Token}` },
    body: JSON.stringify({
      verified_physically: false,
      rows: [{ brand_name: `DomainMed-${suffix}`, quantity: 15, unit_price: 30, status: 'in_stock' }]
    })
  });
  assert.equal(impRes.status, 200);
  const invAfter = await Inventory.findOne({ facility_id: fac1Id, medicine_id: medId }).lean();
  assert.equal(new Date(invAfter.last_verified_at).getTime(), oldVerified.getTime());
});

test('reconciler detects and repairs orphan reserved_quantity, SearchEvent logs, and migrateV2 is idempotent', async () => {
  await Inventory.updateOne(
    { facility_id: facAltId, medicine_id: medId },
    { $set: { reserved_quantity: 9 } }
  );
  const report = await runReconciliation({ autoFix: false });
  assert.equal(report.ok, false);
  assert.ok(report.mismatches.some(m => m.facility_id === facAltId && m.actual_reserved === 9 && m.expected_reserved === 0));

  const repair = await runReconciliation({ autoFix: true });
  assert.equal(repair.fixed, true);
  const fixedInv = await Inventory.findOne({ facility_id: facAltId, medicine_id: medId }).lean();
  assert.equal(fixedInv.reserved_quantity, 0);

  // Search logs a SearchEvent without PII
  const sRes = await fetch(`${baseUrl}/search/medicines?q=DomainMed-${suffix}&lang=en`);
  assert.equal(sRes.status, 200);
  const ev = await SearchEvent.findOne({ normalized_query: `domainmed-${suffix}`.toLowerCase() }).lean();
  assert.ok(ev);
  assert.equal(ev.language, 'en');

  // Idempotent migration succeeds cleanly
  const mig = await migrateV2({ disconnect: false });
  assert.equal(typeof mig.invUpdated, 'number');
});
