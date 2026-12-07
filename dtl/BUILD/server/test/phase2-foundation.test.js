process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/medicine_platform_test';
process.env.CRON_SECRET = process.env.CRON_SECRET || 'test-cron-secret-phase2';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const mongoose = require('mongoose');

const { app } = require('../src/server');
const {
  connectDB,
  User,
  Facility,
  Medicine,
  Inventory,
  Reservation,
  StaffJoinRequest,
  RateLimitBucket,
  AuditLog
} = require('../src/db/mongo');

let server;
let baseUrl;
const suffix = 'p2' + Date.now().toString(36);
let adminToken;

const adminId = `usr-p2-admin-${suffix}`;
const ownerStaffId = `usr-p2-owner-${suffix}`;
const verifiedFacId = `fac-p2-ver-${suffix}`;
const pendingFacId = `fac-p2-pend-${suffix}`;
const medId = `med-p2-${suffix}`;
const createdUserIds = [adminId, ownerStaffId];
const createdFacIds = [verifiedFacId, pendingFacId];

function hashPassword(pwd) {
  const salt = crypto.randomBytes(16).toString('hex');
  return `${salt}:${crypto.scryptSync(pwd, salt, 64).toString('hex')}`;
}

test.before(async () => {
  await connectDB();
  server = app.listen(0);
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;

  await User.create([
    {
      id: adminId,
      username: `p2_admin_${suffix}`,
      email: `p2_admin_${suffix}@swasthya.test`,
      password_hash: hashPassword('Admin!123'),
      name: 'P2 Admin',
      role: 'admin',
      status: 'active'
    },
    {
      id: ownerStaffId,
      username: `p2_owner_${suffix}`,
      email: `p2_owner_${suffix}@swasthya.test`,
      password_hash: hashPassword('Owner!123'),
      name: 'P2 Owner',
      role: 'staff',
      status: 'active'
    }
  ]);

  await Facility.create({
    id: verifiedFacId,
    name: `P2 Verified Store ${suffix}`,
    type: 'private_pharmacy',
    address: 'Indiranagar, Bengaluru',
    latitude: 12.9716,
    longitude: 77.6412,
    location: { type: 'Point', coordinates: [77.6412, 12.9716] },
    phone: '+918040000111',
    opening_hours: { timezone: 'Asia/Kolkata', is_24x7: true },
    status: 'verified',
    staff_members: [{ user_id: ownerStaffId, staff_role: 'owner' }]
  });

  await Medicine.create({
    id: medId,
    brand_name: `Phase2Med-${suffix}`,
    generic_name: 'Paracetamol',
    composition: 'Paracetamol 650mg',
    strength: '650mg',
    form: 'tablet',
    category: 'fever_pain',
    pack_size: '15 tablets',
    price: 30,
    manufacturer: 'Micro Labs',
    manufacturer_verified: true
  });

  await Inventory.create({
    id: `inv-p2-${suffix}`,
    facility_id: verifiedFacId,
    medicine_id: medId,
    status: 'in_stock',
    quantity: 10,
    reserved_quantity: 0,
    unit_price: 30,
    last_updated: new Date(),
    last_verified_at: new Date(),
    verification_method: 'manual'
  });

  const adminLogin = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: `p2_admin_${suffix}`, password: 'Admin!123' })
  });
  assert.equal(adminLogin.status, 200);
  const setCookie = adminLogin.headers.get('set-cookie') || '';
  assert.ok(setCookie.includes('swasthya_session='), 'Login must issue HttpOnly session cookie');
  assert.ok(setCookie.includes('HttpOnly'), 'Session cookie must include HttpOnly');
  assert.equal(adminLogin.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(adminLogin.headers.get('x-frame-options'), 'DENY');
  const loginData = await adminLogin.json();
  adminToken = loginData.accessToken;
});

test.after(async () => {
  await Reservation.deleteMany({ facility_id: { $in: createdFacIds } });
  await Inventory.deleteMany({ facility_id: { $in: createdFacIds } });
  await StaffJoinRequest.deleteMany({ facility_id: { $in: createdFacIds } });
  await AuditLog.deleteMany({ entity_id: { $in: createdFacIds } });
  await Facility.deleteMany({ id: { $in: createdFacIds } });
  await Medicine.deleteMany({ id: medId });
  await User.deleteMany({ id: { $in: createdUserIds } });
  await RateLimitBucket.deleteMany({ key: /reserve|lookup/ });
  if (server) server.close();
  await mongoose.disconnect();
});

test('public register cannot hijack an existing facility and requires admin approval', async () => {
  const joinEmail = `attacker_${suffix}@swasthya.test`;
  const joinRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: `joiner_${suffix}`,
      email: joinEmail,
      password: 'JoinPass!123',
      role: 'staff',
      facilityId: verifiedFacId
    })
  });
  assert.equal(joinRes.status, 202);
  const joinBody = await joinRes.json();
  assert.equal(joinBody.pending_approval, true);
  assert.equal(joinBody.accessToken, undefined);

  // Confirm caller was NOT added to facility.staff_members and cannot log in yet
  const facDoc = await Facility.findOne({ id: verifiedFacId }).lean();
  const userDoc = await User.findOne({ username: `joiner_${suffix}` }).lean();
  createdUserIds.push(userDoc.id);
  assert.equal(userDoc.status, 'pending_approval');
  assert.ok(!facDoc.staff_members.some(m => m.user_id === userDoc.id));

  const blockedLogin = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: joinEmail, password: 'JoinPass!123' })
  });
  assert.equal(blockedLogin.status, 403);
  const blockedBody = await blockedLogin.json();
  assert.equal(blockedBody.error.code, 'ACCOUNT_PENDING_APPROVAL');

  // Admin approves request -> user becomes active editor
  const approveRes = await fetch(`${baseUrl}/admin/staff-requests/${joinBody.request_id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${adminToken}`
    },
    body: JSON.stringify({ decision: 'approved' })
  });
  assert.equal(approveRes.status, 200);

  const okLogin = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: joinEmail, password: 'JoinPass!123' })
  });
  assert.equal(okLogin.status, 200);
});

test('pending facility cannot publish inventory until admin verifies it (Scenario 8 gate)', async () => {
  const regRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: `pend_staff_${suffix}`,
      email: `pend_staff_${suffix}@swasthya.test`,
      password: 'PendPass!123',
      role: 'staff',
      facilityName: `Pending Pharmacy ${suffix}`,
      facilityAddress: 'Hebbal, Bengaluru',
      facilityPhone: '+918040000222',
      opening_hours: { timezone: 'Asia/Kolkata', is_24x7: true }
    })
  });
  assert.equal(regRes.status, 201);
  const regData = await regRes.json();
  createdUserIds.push(regData.user.id);
  const newFacId = regData.facilities[0].id;
  createdFacIds.push(newFacId);
  assert.equal(regData.facilities[0].status, 'pending');

  // Attempt to publish inventory while facility is pending -> must be 403 FACILITY_NOT_VERIFIED
  const publishBlocked = await fetch(`${baseUrl}/facilities/${newFacId}/inventory`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${regData.accessToken}`
    },
    body: JSON.stringify({ medicine_id: medId, status: 'in_stock', quantity: 25 })
  });
  assert.equal(publishBlocked.status, 403);
  const blockedJson = await publishBlocked.json();
  assert.equal(blockedJson.error.code, 'FACILITY_NOT_VERIFIED');

  // Admin verifies facility -> publish succeeds
  const verifyRes = await fetch(`${baseUrl}/admin/facilities/${newFacId}/verify`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${adminToken}` }
  });
  assert.equal(verifyRes.status, 200);

  const publishOk = await fetch(`${baseUrl}/facilities/${newFacId}/inventory`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${regData.accessToken}`
    },
    body: JSON.stringify({ medicine_id: medId, status: 'in_stock', quantity: 25 })
  });
  assert.equal(publishOk.status, 201);
});

test('lazy expiry releases overdue hold before medicine read and serves .ics download', async () => {
  const createRes = await fetch(`${baseUrl}/reservations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      facility_id: verifiedFacId,
      medicine_id: medId,
      quantity: 3,
      idempotency_key: `idemp-lazy-${suffix}`
    })
  });
  assert.equal(createRes.status, 201);
  const created = await createRes.json();
  const resId = created.reservation.id;
  const secret = created.reservation.access_secret;

  // Verify .ics download works with secret
  const icsRes = await fetch(`${baseUrl}/reservations/${resId}/ics?secret=${encodeURIComponent(secret)}`);
  assert.equal(icsRes.status, 200);
  const icsBody = await icsRes.text();
  assert.ok(icsBody.includes('BEGIN:VCALENDAR'));
  assert.ok(icsBody.includes(created.reservation.code));

  // Force hold_expires_at into the past without any background timer running
  await Reservation.updateOne({ id: resId }, { $set: { hold_expires_at: new Date(Date.now() - 60_000) } });

  // Call GET /medicines/:id -> lazy expiry must automatically expire overdue hold & restore available_quantity to 10
  const medRes = await fetch(`${baseUrl}/medicines/${medId}`);
  assert.equal(medRes.status, 200);
  const medData = await medRes.json();
  assert.equal(medData.medicine.id, medId);
  const storeRow = medData.availability.find(a => a.facility_id === verifiedFacId);
  assert.ok(storeRow);
  assert.equal(storeRow.reserved_quantity, 0);
  assert.equal(storeRow.available_quantity, 10);

  const updatedHold = await Reservation.findOne({ id: resId }).lean();
  assert.equal(updatedHold.status, 'expired');
});

test('protected maintenance endpoint enforces CRON_SECRET', async () => {
  const unauthRes = await fetch(`${baseUrl}/maintenance`, { method: 'POST' });
  assert.equal(unauthRes.status, 401);

  const badRes = await fetch(`${baseUrl}/maintenance`, {
    method: 'POST',
    headers: { 'Authorization': 'Bearer wrong-secret' }
  });
  assert.equal(badRes.status, 401);

  const okRes = await fetch(`${baseUrl}/maintenance`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${process.env.CRON_SECRET}` }
  });
  assert.equal(okRes.status, 200);
  const okBody = await okRes.json();
  assert.equal(okBody.success, true);
  assert.ok(okBody.executed_at);
});

test('persistent MongoDB rate limiter enforces limits via RateLimitBucket', async () => {
  const { createRateLimiter } = require('../src/middleware/rateLimit');
  const limiter = createRateLimiter({
    windowMs: 60_000,
    max: 2,
    namespace: `p2rl_${suffix}`,
    keyGenerator: () => `user_${suffix}`
  });

  const makeRes = () => {
    const out = { statusCode: 200, body: null };
    out.status = (c) => { out.statusCode = c; return out; };
    out.json = (b) => { out.body = b; return out; };
    return out;
  };

  let passed = 0;
  for (let i = 0; i < 3; i++) {
    const resObj = makeRes();
    let calledNext = false;
    await limiter({}, resObj, () => { calledNext = true; });
    if (calledNext) passed++;
    else {
      assert.equal(resObj.statusCode, 429);
      assert.equal(resObj.body.error.code, 'RATE_LIMITED');
    }
  }
  assert.equal(passed, 2);
  await limiter.reset();
});
