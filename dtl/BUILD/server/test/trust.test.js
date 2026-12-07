process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/medicine_platform_test';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const mongoose = require('mongoose');

const { app } = require('../src/server');
const { connectDB, User, Facility, Medicine, Inventory, Feedback, Report, AuditLog } = require('../src/db/mongo');

let server;
let baseUrl;
const suffix = Date.now().toString(36);

let adminToken;
let adminId = `usr-p4-admin-${suffix}`;
let staffToken;
let staffId;
let pendingFacId;
let medId = `med-p4-${suffix}`;

test.before(async () => {
  await connectDB();
  server = app.listen(0);
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;

  const adminPwd = 'TrustAdmin!123';
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(adminPwd, salt, 64).toString('hex');
  await User.create({
    id: adminId,
    username: `p4_admin_${suffix}`,
    email: `p4_admin_${suffix}@swasthya.test`,
    password_hash: `${salt}:${hash}`,
    name: 'Trust Test Admin',
    role: 'admin',
    language: 'en'
  });

  await Medicine.create({
    id: medId,
    brand_name: `TrustTestMed-${suffix}`,
    generic_name: 'TrustGeneric',
    composition: 'TrustGeneric 500mg',
    strength: '500mg',
    form: 'tablet',
    price: 25
  });

  // Login as ephemeral test admin
  const adminRes = await (await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: `p4_admin_${suffix}`,
      password: adminPwd
    })
  })).json();
  adminToken = adminRes.accessToken;
  assert.ok(adminToken, 'Seeded admin login must succeed');

  // Register new staff facility (should default to pending)
  const regRes = await (await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: `p4_staff_${suffix}`,
      password: 'Password123',
      role: 'staff',
      facilityName: `Trust Pharmacy ${suffix}`,
      facilityAddress: 'Jayanagar, Bengaluru',
      facilityPhone: '+919845000222',
      opening_hours: { is_24x7: true, timezone: 'Asia/Kolkata' },
      facilityLat: 12.93,
      facilityLng: 77.58
    })
  })).json();
  staffToken = regRes.accessToken;
  staffId = regRes.user.id;
  pendingFacId = regRes.facilities[0].id;
  assert.equal(regRes.facilities[0].status, 'pending');

  // Add inventory to the pending facility
  await Inventory.create({
    id: `inv-p4-${suffix}`,
    facility_id: pendingFacId,
    medicine_id: medId,
    status: 'in_stock',
    quantity: 40,
    reserved_quantity: 0,
    unit_price: 25,
    last_updated: new Date(),
    last_verified_at: new Date(),
    verification_method: 'manual'
  });
});

test.after(async () => {
  await Feedback.deleteMany({ facility_id: pendingFacId });
  await Report.deleteMany({ facility_id: pendingFacId });
  await AuditLog.deleteMany({ entity_id: pendingFacId });
  await Inventory.deleteMany({ facility_id: pendingFacId });
  await Facility.deleteMany({ id: pendingFacId });
  await User.deleteMany({ id: { $in: [staffId, adminId] } });
  await Medicine.deleteMany({ id: medId });
  if (server) server.close();
  await mongoose.disconnect();
});

test('unverified facility does not rank for patients until admin verifies it', async () => {
  const beforeSearch = await (await fetch(`${baseUrl}/search/medicines?q=TrustTestMed-${suffix}&lat=12.93&lng=77.58`)).json();
  assert.equal(beforeSearch.results.some(r => r.facility?.id === pendingFacId), false);

  // Admin verifies facility
  const verifyRes = await fetch(`${baseUrl}/admin/facilities/${pendingFacId}/verify`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${adminToken}` }
  });
  assert.equal(verifyRes.status, 200);

  const afterSearch = await (await fetch(`${baseUrl}/search/medicines?q=TrustTestMed-${suffix}&lat=12.93&lng=77.58`)).json();
  const match = afterSearch.results.find(r => r.facility?.id === pendingFacId);
  assert.ok(match, 'Verified facility should appear in patient search');
  assert.equal(match.freshness, 'fresh');
});

test('report and negative feedback change reliability score and search reflects it', async () => {
  const initialSearch = await (await fetch(`${baseUrl}/search/medicines?q=TrustTestMed-${suffix}&lat=12.93&lng=77.58`)).json();
  const initialScore = initialSearch.results.find(r => r.facility?.id === pendingFacId).facility.reliability_score;

  // Submit report
  const repRes = await fetch(`${baseUrl}/reports`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      facility_id: pendingFacId,
      medicine_id: medId,
      reason: 'Stock shown in app was actually out of stock'
    })
  });
  assert.equal(repRes.status, 201);

  const afterReportSearch = await (await fetch(`${baseUrl}/search/medicines?q=TrustTestMed-${suffix}&lat=12.93&lng=77.58`)).json();
  const afterReportScore = afterReportSearch.results.find(r => r.facility?.id === pendingFacId).facility.reliability_score;
  assert.ok(afterReportScore < initialScore, `Expected score ${afterReportScore} < ${initialScore}`);

  // Submit negative feedback (was_available: false)
  const fbRes = await (await fetch(`${baseUrl}/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      facility_id: pendingFacId,
      was_available: false,
      rating: 1,
      comment: 'Counter said out of stock'
    })
  })).json();
  assert.equal(fbRes.success, true);

  const afterFbSearch = await (await fetch(`${baseUrl}/search/medicines?q=TrustTestMed-${suffix}&lat=12.93&lng=77.58`)).json();
  const afterFbScore = afterFbSearch.results.find(r => r.facility?.id === pendingFacId).facility.reliability_score;
  assert.ok(afterFbScore < afterReportScore, `Expected score ${afterFbScore} < ${afterReportScore}`);
});

test('high reliability score never makes stale (>48h) data look fresh', async () => {
  await Facility.updateOne({ id: pendingFacId }, { $set: { reliability_score: 100 } });
  const staleAt = new Date(Date.now() - 72 * 3600000);
  await Inventory.updateOne(
    { facility_id: pendingFacId, medicine_id: medId },
    { $set: { last_updated: staleAt, last_verified_at: staleAt } }
  );

  const searchRes = await (await fetch(`${baseUrl}/search/medicines?q=TrustTestMed-${suffix}&lat=12.93&lng=77.58`)).json();
  const match = searchRes.results.find(r => r.facility?.id === pendingFacId);
  assert.ok(match);
  assert.equal(match.facility.reliability_score, 100);
  assert.equal(match.freshness, 'stale');
  assert.equal(match.is_stale, true);
  assert.equal(match.reservation_allowed, false);
  assert.equal(match.availability_state, 'needs_confirmation');
  assert.equal(match.composite_score, undefined);
  assert.ok(match.facility.reliability && typeof match.facility.reliability.sample_count === 'number');
});

