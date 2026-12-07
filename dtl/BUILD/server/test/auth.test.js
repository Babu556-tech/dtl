process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/medicine_platform_test';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const mongoose = require('mongoose');

const { app } = require('../src/server');
const { connectDB, User, Facility } = require('../src/db/mongo');

let server;
let baseUrl;
const suffix = Date.now().toString(36);
const adminUsername = `p0_admin_${suffix}`;
const adminPassword = 'AdminPass!123';
const staffUsername = `p0_staff_${suffix}`;
const staffEmail = `p0_staff_${suffix}@pharmacy.test`;
const staffPassword = 'StaffPass!123';
let staffToken;
let adminToken;
let createdUserIds = [];
let createdFacIds = [];

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

test.before(async () => {
  await connectDB();
  server = app.listen(0);
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;

  const adminId = `usr-p0-admin-${suffix}`;
  await User.create({
    id: adminId,
    username: adminUsername,
    email: `${adminUsername}@swasthya.test`,
    password_hash: hashPassword(adminPassword),
    name: 'Test Admin',
    role: 'admin',
    language: 'en'
  });
  createdUserIds.push(adminId);
});

test.after(async () => {
  await Facility.deleteMany({ id: { $in: createdFacIds } });
  await User.deleteMany({ id: { $in: createdUserIds } });
  if (server) server.close();
  await mongoose.disconnect();
});

test('staff registration creates a pending facility and rejects admin self-registration', async () => {
  const res = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: staffUsername,
      email: staffEmail,
      password: staffPassword,
      role: 'admin', // Must be rejected
      facilityName: `P0 Pharmacy ${suffix}`,
      facilityType: 'private_pharmacy',
      facilityAddress: 'Jayanagar, Bengaluru',
      facilityLat: 12.93,
      facilityLng: 77.58
    })
  });
  assert.equal(res.status, 403);
  const body = await res.json();
  assert.equal(body.error.code, 'FORBIDDEN_ROLE');

  // Staff registration without phone/opening_hours is rejected
  const missingFieldsRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: `${staffUsername}_bad`,
      password: staffPassword,
      role: 'staff',
      facilityName: 'No Phone Pharmacy'
    })
  });
  assert.equal(missingFieldsRes.status, 400);
  const missingBody = await missingFieldsRes.json();
  assert.equal(missingBody.success, false);
  assert.equal(missingBody.error.code, 'INVALID_INPUT');

  // Register actual staff account with required facilityPhone and opening_hours
  const staffRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: `${staffUsername}_real`,
      email: `real_${staffEmail}`,
      password: staffPassword,
      role: 'staff',
      facilityName: `P0 Verified Pending Pharmacy ${suffix}`,
      facilityType: 'private_pharmacy',
      facilityAddress: 'Jayanagar, Bengaluru',
      facilityPhone: '+919845000111',
      opening_hours: { is_24x7: true, timezone: 'Asia/Kolkata' },
      facilityLat: 12.93,
      facilityLng: 77.58
    })
  });
  assert.equal(staffRes.status, 201);
  const staffBody = await staffRes.json();
  assert.equal(staffBody.user.role, 'staff');
  assert.equal(staffBody.facilities.length, 1);
  assert.equal(staffBody.facilities[0].status, 'pending');
  staffToken = staffBody.accessToken;
  createdUserIds.push(staffBody.user.id);
  createdFacIds.push(staffBody.facilities[0].id);
});

test('staff can login by username or email and cannot access admin routes', async () => {
  const loginRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: `real_${staffEmail}`,
      password: staffPassword,
      role: 'staff'
    })
  });
  assert.equal(loginRes.status, 200);
  const loginBody = await loginRes.json();
  assert.ok(loginBody.accessToken);
  assert.equal(loginBody.user.role, 'staff');

  // Wrong password rejected
  const badRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: `${staffUsername}_real`, password: 'WrongPassword!' })
  });
  assert.equal(badRes.status, 401);

  // Staff blocked from /admin/metrics
  const adminBlocked = await fetch(`${baseUrl}/admin/metrics`, {
    headers: { 'Authorization': `Bearer ${staffToken}` }
  });
  assert.equal(adminBlocked.status, 403);
});

test('seeded admin login succeeds and unauthenticated /me is rejected', async () => {
  const noAuth = await fetch(`${baseUrl}/me`);
  assert.equal(noAuth.status, 401);

  const adminRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: adminUsername, password: adminPassword })
  });
  assert.equal(adminRes.status, 200);
  const adminBody = await adminRes.json();
  assert.equal(adminBody.user.role, 'admin');
  adminToken = adminBody.accessToken;

  const metricsRes = await fetch(`${baseUrl}/admin/metrics`, {
    headers: { 'Authorization': `Bearer ${adminToken}` }
  });
  assert.equal(metricsRes.status, 200);
});
