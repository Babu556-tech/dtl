process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/medicine_platform_test';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const mongoose = require('mongoose');

const { app } = require('../src/server');
const {
  connectDB,
  User,
  Facility,
  Service,
  FacilityService,
  DiagnosticAppointment,
  AuditLog
} = require('../src/db/mongo');
const { evaluateServiceAvailability } = require('../src/modules/services/serviceAvailability');
const { CURATED_DIAGNOSTIC_SERVICES, SERVICE_CATEGORIES } = require('../src/modules/services/serviceCatalogData');

let server;
let baseUrl;
const suffix = Date.now().toString(36);
const fac1Id = `fac-diag-1-${suffix}`;
const fac2Id = `fac-diag-2-${suffix}`;
const facUnverifiedId = `fac-diag-unv-${suffix}`;
const staff1Id = `usr-diag-s1-${suffix}`;
const staff2Id = `usr-diag-s2-${suffix}`;
const adminId = `usr-diag-adm-${suffix}`;
let staff1Token;
let staff2Token;
let adminToken;

function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  return `${salt}:${crypto.scryptSync(pw, salt, 64).toString('hex')}`;
}

test.before(async () => {
  await connectDB();
  await Service.deleteMany({});
  await Service.insertMany(CURATED_DIAGNOSTIC_SERVICES);
  await FacilityService.deleteMany({ facility_id: { $in: [fac1Id, fac2Id, facUnverifiedId] } });
  await DiagnosticAppointment.deleteMany({ facility_id: { $in: [fac1Id, fac2Id] } });

  await Facility.create([
    {
      id: fac1Id,
      name: 'Diag Verified Center 1',
      type: 'diagnostic_center',
      address: 'Jayanagar, Bengaluru',
      latitude: 12.9298,
      longitude: 77.5838,
      location: { type: 'Point', coordinates: [77.5838, 12.9298] },
      phone: '+91-80-1111-0001',
      status: 'verified',
      staff_members: [{ user_id: staff1Id, staff_role: 'owner' }]
    },
    {
      id: fac2Id,
      name: 'Diag Verified Center 2',
      type: 'govt_hospital',
      address: 'Shivajinagar, Bengaluru',
      latitude: 12.9857,
      longitude: 77.6057,
      location: { type: 'Point', coordinates: [77.6057, 12.9857] },
      phone: '+91-80-1111-0002',
      status: 'verified',
      staff_members: [{ user_id: staff2Id, staff_role: 'owner' }]
    },
    {
      id: facUnverifiedId,
      name: 'Diag Pending Center',
      type: 'diagnostic_center',
      address: 'Pending Road',
      latitude: 12.95,
      longitude: 77.59,
      location: { type: 'Point', coordinates: [77.59, 12.95] },
      phone: '+91-80-1111-0003',
      status: 'pending',
      staff_members: []
    }
  ]);

  await User.create([
    { id: staff1Id, username: `diags1_${suffix}`, email: `diags1_${suffix}@t.test`, password_hash: hashPassword('TestPass123!'), name: 'S1', role: 'staff', status: 'active' },
    { id: staff2Id, username: `diags2_${suffix}`, email: `diags2_${suffix}@t.test`, password_hash: hashPassword('TestPass123!'), name: 'S2', role: 'staff', status: 'active' },
    { id: adminId, username: `diagadm_${suffix}`, email: `diagadm_${suffix}@t.test`, password_hash: hashPassword('TestPass123!'), name: 'Adm', role: 'admin', status: 'active' }
  ]);

  const now = new Date();
  const staleAt = new Date(now.getTime() - 60 * 3600000);
  await FacilityService.create([
    {
      id: `fs-1-${suffix}`,
      facility_id: fac1Id,
      service_id: 'srv-cbc',
      availability_status: 'AVAILABLE',
      available: true,
      price: 350,
      turnaround_time: '4 hours',
      home_collection_available: true,
      last_verified_at: now,
      verification_status: 'verified'
    },
    {
      id: `fs-stale-${suffix}`,
      facility_id: fac1Id,
      service_id: 'srv-mri-scan',
      availability_status: 'AVAILABLE',
      available: true,
      price: 4500,
      last_verified_at: staleAt,
      verification_status: 'verified'
    },
    {
      id: `fs-2-${suffix}`,
      facility_id: fac2Id,
      service_id: 'srv-mri-scan',
      availability_status: 'APPOINTMENT_REQUIRED',
      available: true,
      price: null,
      appointment_required: true,
      last_verified_at: now,
      verification_status: 'verified'
    }
  ]);

  server = app.listen(0);
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;

  const login = async (u) => {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: u, password: 'TestPass123!' })
    });
    return (await res.json()).accessToken;
  };
  staff1Token = await login(`diags1_${suffix}`);
  staff2Token = await login(`diags2_${suffix}`);
  adminToken = await login(`diagadm_${suffix}`);
});

test.after(async () => {
  await DiagnosticAppointment.deleteMany({ facility_id: { $in: [fac1Id, fac2Id] } });
  await FacilityService.deleteMany({ facility_id: { $in: [fac1Id, fac2Id, facUnverifiedId] } });
  await Facility.deleteMany({ id: { $in: [fac1Id, fac2Id, facUnverifiedId] } });
  await User.deleteMany({ id: { $in: [staff1Id, staff2Id, adminId] } });
  await AuditLog.deleteMany({ actor_id: { $in: [staff1Id, staff2Id, adminId] } });
  if (server) {
    await new Promise((r) => server.close(r));
  }
  await mongoose.disconnect();
});

test('master catalog exposes exactly 14 curated services across 5 categories with rich educational fields', async () => {
  assert.equal(CURATED_DIAGNOSTIC_SERVICES.length, 14);
  assert.equal(SERVICE_CATEGORIES.length, 5);

  const res = await fetch(`${baseUrl}/services`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.services.length, 14);
  assert.deepEqual(body.categories, SERVICE_CATEGORIES);

  for (const s of body.services) {
    assert.ok(s.shortDescription.length > 20);
    assert.ok(s.fullDescription.length > 40);
    assert.ok(s.whatItMeasures.length >= 2);
    assert.ok(s.commonUses.length >= 2);
    assert.ok(s.sampleOrProcedure.length > 5);
    assert.ok(s.preparation.length > 15);
    assert.ok(s.educationalSources.length >= 1);
  }
});

test('service search supports abbreviations and category filters', async () => {
  const cbcRes = await (await fetch(`${baseUrl}/services/search?q=CBC`)).json();
  assert.equal(cbcRes.services[0].id, 'srv-cbc');

  const mriRes = await (await fetch(`${baseUrl}/services/search?q=MRI&category=Imaging`)).json();
  assert.equal(mriRes.services.length, 1);
  assert.equal(mriRes.services[0].id, 'srv-mri-scan');
});

test('facility-service availability evaluator marks unverified and >48h stale records honestly', () => {
  const unv = evaluateServiceAvailability({ availability_status: 'AVAILABLE', verification_status: 'verified', last_verified_at: new Date() }, { status: 'pending_verification' });
  assert.equal(unv.effectiveStatus, 'UNVERIFIED');
  assert.equal(unv.canRequestAppointment, false);

  const stale = evaluateServiceAvailability(
    { availability_status: 'AVAILABLE', verification_status: 'verified', last_verified_at: new Date(Date.now() - 55 * 3600000) },
    { status: 'verified' }
  );
  assert.equal(stale.effectiveStatus, 'STALE');
  assert.equal(stale.canRequestAppointment, false);
});

test('service detail keeps unpriced facility as "Price not provided by facility" and blocks stale appointments', async () => {
  const detailRes = await fetch(`${baseUrl}/services/srv-mri-scan?lat=12.93&lng=77.58`);
  assert.equal(detailRes.status, 200);
  const detail = await detailRes.json();

  const f2Row = detail.facilities.find((f) => f.facilityId === fac2Id);
  const f1Row = detail.facilities.find((f) => f.facilityId === fac1Id);
  assert.equal(f2Row.availabilityStatus, 'APPOINTMENT_REQUIRED');
  assert.equal(f2Row.price, null);
  assert.equal(f2Row.priceDisplay, 'Price not provided by facility');
  assert.equal(f1Row.availabilityStatus, 'STALE');
  assert.equal(f1Row.canRequestAppointment, false);

  // Attempting appointment against STALE record must be refused
  const staleReq = await fetch(`${baseUrl}/diagnostic-appointments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      patientName: 'Test Patient',
      patientContact: '9876543210',
      serviceId: 'srv-mri-scan',
      facilityId: fac1Id,
      preferredDate: '2026-12-10'
    })
  });
  assert.equal(staleReq.status, 409);
});

test('diagnostic appointment lifecycle prevents duplicates, enforces secret IDOR checks, and supports cancellation', async () => {
  const idem = `idem-${suffix}`;
  const createRes = await fetch(`${baseUrl}/diagnostic-appointments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idem },
    body: JSON.stringify({
      patientName: 'Ananya',
      patientContact: '+91-9988776655',
      serviceId: 'srv-cbc',
      facilityId: fac1Id,
      preferredDate: '2026-12-12',
      preferredTime: '09:00 AM',
      message: 'Morning slot preferred'
    })
  });
  assert.equal(createRes.status, 201);
  const created = await createRes.json();
  assert.equal(created.appointment.status, 'REQUESTED');
  assert.ok(created.accessSecret);
  assert.ok(created.appointment.referenceNumber.startsWith('DA-'));

  // Idempotent retry returns same request cleanly
  const dupRes = await fetch(`${baseUrl}/diagnostic-appointments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idem },
    body: JSON.stringify({
      patientName: 'Ananya',
      patientContact: '+91-9988776655',
      serviceId: 'srv-cbc',
      facilityId: fac1Id,
      preferredDate: '2026-12-12'
    })
  });
  assert.equal(dupRes.status, 200);
  const dupBody = await dupRes.json();
  assert.equal(dupBody.duplicate, true);
  assert.equal(dupBody.appointment.id, created.appointment.id);

  // Unauthenticated access without secret must be rejected (IDOR defense)
  const noSecretRes = await fetch(`${baseUrl}/diagnostic-appointments/${created.appointment.id}`);
  assert.equal(noSecretRes.status, 403);

  // Valid secret works
  const withSecretRes = await fetch(
    `${baseUrl}/diagnostic-appointments/${created.appointment.id}?secret=${encodeURIComponent(created.accessSecret)}`
  );
  assert.equal(withSecretRes.status, 200);

  // Cancel works with secret
  const cancelRes = await fetch(`${baseUrl}/diagnostic-appointments/${created.appointment.id}/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: created.accessSecret, reason: 'Rescheduled' })
  });
  assert.equal(cancelRes.status, 200);
  const cancelBody = await cancelRes.json();
  assert.equal(cancelBody.appointment.status, 'CANCELLED');
});

test('staff service management and admin catalog/moderation enforce strict RBAC and facility ownership', async () => {
  // Staff2 cannot modify Staff1's facility
  const crossFac = await fetch(`${baseUrl}/staff/services`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${staff2Token}` },
    body: JSON.stringify({
      facilityId: fac1Id,
      serviceId: 'srv-ecg',
      availabilityStatus: 'AVAILABLE',
      price: 200,
      markVerified: true
    })
  });
  assert.equal(crossFac.status, 403);

  // Staff1 can add, update, and verify its own service
  const addRes = await fetch(`${baseUrl}/staff/services`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${staff1Token}` },
    body: JSON.stringify({
      serviceId: 'srv-ecg',
      availabilityStatus: 'AVAILABLE',
      price: 220,
      turnaroundTime: '30 mins',
      markVerified: true
    })
  });
  assert.equal(addRes.status, 200);
  const added = await addRes.json();
  assert.equal(added.service.price, 220);
  assert.equal(added.service.availabilityStatus, 'AVAILABLE');

  // Staff1 can remove its own service
  const delRes = await fetch(`${baseUrl}/staff/services/srv-ecg`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${staff1Token}` }
  });
  assert.equal(delRes.status, 200);
  const delBody = await delRes.json();
  assert.equal(delBody.removedServiceId, 'srv-ecg');

  // Non-admin rejected from admin endpoints
  const staffAdminRes = await fetch(`${baseUrl}/admin/service-reports`, {
    headers: { Authorization: `Bearer ${staff1Token}` }
  });
  assert.equal(staffAdminRes.status, 403);

  // Admin sees stale MRI record at fac1Id and can inspect audit logs
  const admRep = await (await fetch(`${baseUrl}/admin/service-reports`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  })).json();
  assert.ok(admRep.staleRecords.some((r) => r.facilityId === fac1Id && r.serviceId === 'srv-mri-scan'));
});

