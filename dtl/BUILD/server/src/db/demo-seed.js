const crypto = require('crypto');
const mongoose = require('mongoose');
const { resetDemoDb, DEMO_URI } = require('./demo-reset');

if (process.env.VERCEL !== '1' && process.env.MONGODB_DB !== 'medicine_platform_demo') {
  process.env.MONGODB_URI = DEMO_URI;
}
const constants = require('../config/constants');
const {
  User, Facility, GenericGroup, Medicine, Inventory,
  Reservation, Feedback, Report, SearchEvent, AuditLog, StaffJoinRequest,
  Service, FacilityService, DiagnosticAppointment
} = require('./mongo');
const { DEMO_MEDICINES } = require('./demo-catalog');
const { CURATED_DIAGNOSTIC_SERVICES } = require('../modules/services/serviceCatalogData');
const { hashAccessSecret } = require('../services/reservationService');

// Deterministic scrypt hashing (zero Math.random)
function hashDeterministicPassword(password, saltSeed) {
  const salt = crypto.createHash('sha256').update(`swasthya-demo-salt:${saltSeed}`).digest('hex').slice(0, 32);
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function makeHours(is24x7, open = '08:00', close = '21:00', sunClosed = false) {
  if (is24x7) return { timezone: 'Asia/Kolkata', is_24x7: true };
  return {
    timezone: 'Asia/Kolkata',
    is_24x7: false,
    mon: { open, close, closed: false },
    tue: { open, close, closed: false },
    wed: { open, close, closed: false },
    thu: { open, close, closed: false },
    fri: { open, close, closed: false },
    sat: { open, close, closed: false },
    sun: { open: '09:00', close: '14:00', closed: sunClosed }
  };
}

function deterministicSecret(tag) {
  return crypto.createHash('sha256').update(`swasthya-demo-secret:${tag}`).digest('hex').slice(0, 48);
}

async function seedDemo({ disconnect = true, preserveConnection = false, referenceNow = null } = {}) {
  await resetDemoDb({ disconnect: false, preserveConnection });

  const baseTs = referenceNow
    ? new Date(referenceNow)
    : (process.env.DEMO_REFERENCE_TIME ? new Date(process.env.DEMO_REFERENCE_TIME) : new Date());

  const hoursAgo = (h) => new Date(baseTs.getTime() - h * 3600000);
  const hoursAhead = (h) => new Date(baseTs.getTime() + h * 3600000);
  const demoPassword = process.env.DEMO_PASSWORD || constants.DEMO_PASSWORD || 'Swasthya@Demo26';

  // 1. Exact 4 Initial Facilities (F1-F4)
  const facilities = [
    {
      id: 'F1',
      name: 'Arogya Jan Aushadhi Kendra',
      type: 'jan_aushadhi',
      address: '9th Main, 4th Block, Jayanagar, Bengaluru 560011 (Demo Facility)',
      locality: 'Jayanagar, Bengaluru',
      latitude: 12.9298,
      longitude: 77.5838,
      location: { type: 'Point', coordinates: [77.5838, 12.9298] },
      phone: '+91-80-0000-0101',
      opening_hours: makeHours(false, '08:00', '21:00', false),
      hours: { mon_sat: '08:00 - 21:00', sun: '09:00 - 14:00' },
      status: 'verified',
      reliability_score: 84,
      verified_at: hoursAgo(72),
      staff_members: [{ user_id: 'usr-demo-f1', staff_role: 'owner' }]
    },
    {
      id: 'F2',
      name: 'Sanjeevini PHC Dispensary',
      type: 'phc',
      address: 'Bellary Road, Hebbal, Bengaluru 560024 (Demo Facility)',
      locality: 'Hebbal, Bengaluru',
      latitude: 13.0358,
      longitude: 77.5970,
      location: { type: 'Point', coordinates: [77.5970, 13.0358] },
      phone: '+91-80-0000-0102',
      opening_hours: makeHours(false, '08:30', '21:00', false),
      hours: { mon_sat: '08:30 - 21:00', sun: '09:00 - 14:00' },
      status: 'verified',
      reliability_score: 48,
      verified_at: hoursAgo(96),
      staff_members: [{ user_id: 'usr-demo-f2', staff_role: 'owner' }]
    },
    {
      id: 'F3',
      name: 'Nirmaya 24x7 Pharmacy',
      type: 'private_pharmacy',
      address: '100 Feet Road, Indiranagar, Bengaluru 560038 (Demo Facility)',
      locality: 'Indiranagar, Bengaluru',
      latitude: 12.9784,
      longitude: 77.6408,
      location: { type: 'Point', coordinates: [77.6408, 12.9784] },
      phone: '+91-80-0000-0103',
      opening_hours: makeHours(true),
      hours: { mon_sun: 'Open 24 Hours' },
      status: 'verified',
      reliability_score: 96,
      verified_at: hoursAgo(24),
      staff_members: [{ user_id: 'usr-demo-f3', staff_role: 'owner' }]
    },
    {
      id: 'F4',
      name: 'City General Hospital Pharmacy',
      type: 'govt_hospital',
      address: 'Lady Curzon Road, Shivajinagar, Bengaluru 560001 (Demo Facility)',
      locality: 'Shivajinagar, Bengaluru',
      latitude: 12.9857,
      longitude: 77.6057,
      location: { type: 'Point', coordinates: [77.6057, 12.9857] },
      phone: '+91-80-0000-0104',
      opening_hours: makeHours(true),
      hours: { mon_sun: '24x7 Hospital Dispensary' },
      status: 'verified',
      reliability_score: 72,
      verified_at: hoursAgo(48),
      staff_members: [{ user_id: 'usr-demo-f4', staff_role: 'owner' }]
    },
    {
      id: 'H1',
      name: 'Victoria Hospital Diagnostics',
      type: 'govt_hospital',
      address: 'Fort Road, Kalasipalyam, Bengaluru 560002 (Demo Hospital)',
      locality: 'Kalasipalyam, Bengaluru',
      latitude: 12.9634,
      longitude: 77.5736,
      location: { type: 'Point', coordinates: [77.5736, 12.9634] },
      phone: '+91-80-0000-0201',
      opening_hours: makeHours(true),
      hours: { mon_sun: '24x7 Hospital Diagnostics' },
      status: 'verified',
      reliability_score: 86,
      verified_at: hoursAgo(24),
      staff_members: [{ user_id: 'usr-demo-h1', staff_role: 'owner' }]
    },
    {
      id: 'H2',
      name: 'Bowring & Lady Curzon Hospital',
      type: 'govt_hospital',
      address: 'Shivajinagar, Bengaluru 560001 (Demo Hospital)',
      locality: 'Shivajinagar, Bengaluru',
      latitude: 12.9822,
      longitude: 77.6042,
      location: { type: 'Point', coordinates: [77.6042, 12.9822] },
      phone: '+91-80-0000-0202',
      opening_hours: makeHours(true),
      hours: { mon_sun: '24x7 Hospital Lab & Imaging' },
      status: 'verified',
      reliability_score: 82,
      verified_at: hoursAgo(24),
      staff_members: [{ user_id: 'usr-demo-h2', staff_role: 'owner' }]
    },
    {
      id: 'H3',
      name: 'Jayadeva Cardiac & Diagnostic Centre',
      type: 'diagnostic_center',
      address: 'Bannerghatta Road, Jayanagar 9th Block, Bengaluru 560069 (Demo Hospital)',
      locality: 'Jayanagar, Bengaluru',
      latitude: 12.9177,
      longitude: 77.5999,
      location: { type: 'Point', coordinates: [77.5999, 12.9177] },
      phone: '+91-80-0000-0203',
      opening_hours: makeHours(false, '07:00', '21:00', false),
      hours: { mon_sat: '07:00 - 21:00', sun: '08:00 - 14:00' },
      status: 'verified',
      reliability_score: 94,
      verified_at: hoursAgo(12),
      staff_members: [{ user_id: 'usr-demo-h3', staff_role: 'owner' }]
    },
    {
      id: 'H4',
      name: "St. Martha's Imaging & Lab Wing",
      type: 'diagnostic_center',
      address: 'Nrupathunga Road, Sampangi Rama Nagar, Bengaluru 560001 (Demo Hospital)',
      locality: 'Sampangi Rama Nagar, Bengaluru',
      latitude: 12.9718,
      longitude: 77.5861,
      location: { type: 'Point', coordinates: [77.5861, 12.9718] },
      phone: '+91-80-0000-0204',
      opening_hours: makeHours(true),
      hours: { mon_sun: '24x7 Diagnostics & Radiology' },
      status: 'verified',
      reliability_score: 90,
      verified_at: hoursAgo(18),
      staff_members: [{ user_id: 'usr-demo-h4', staff_role: 'owner' }]
    }
  ];
  await Facility.insertMany(facilities);

  // 2. Exact Demo Accounts (scrypt-hashed DEMO_PASSWORD)
  const users = [
    {
      id: 'usr-demo-f1',
      username: 'kendra.jayanagar',
      email: 'kendra.jayanagar@swasthya.demo',
      password_hash: hashDeterministicPassword(demoPassword, 'kendra.jayanagar@swasthya.demo'),
      name: 'Arogya Kendra Pharmacist',
      role: 'staff',
      status: 'active',
      language: 'kn',
      created_at: hoursAgo(120)
    },
    {
      id: 'usr-demo-f2',
      username: 'phc.hebbal',
      email: 'phc.hebbal@swasthya.demo',
      password_hash: hashDeterministicPassword(demoPassword, 'phc.hebbal@swasthya.demo'),
      name: 'Sanjeevini PHC Pharmacist',
      role: 'staff',
      status: 'active',
      language: 'en',
      created_at: hoursAgo(120)
    },
    {
      id: 'usr-demo-f3',
      username: 'nirmaya.indiranagar',
      email: 'nirmaya.indiranagar@swasthya.demo',
      password_hash: hashDeterministicPassword(demoPassword, 'nirmaya.indiranagar@swasthya.demo'),
      name: 'Nirmaya Store Manager',
      role: 'staff',
      status: 'active',
      language: 'en',
      created_at: hoursAgo(120)
    },
    {
      id: 'usr-demo-f4',
      username: 'cgh.pharmacy',
      email: 'cgh.pharmacy@swasthya.demo',
      password_hash: hashDeterministicPassword(demoPassword, 'cgh.pharmacy@swasthya.demo'),
      name: 'City Hospital Dispenser',
      role: 'staff',
      status: 'active',
      language: 'hi',
      created_at: hoursAgo(120)
    },
    {
      id: 'usr-demo-admin',
      username: 'admin',
      email: 'admin@swasthya.demo',
      password_hash: hashDeterministicPassword(demoPassword, 'admin@swasthya.demo'),
      name: 'Health Directorate Admin',
      role: 'admin',
      status: 'active',
      language: 'en',
      created_at: hoursAgo(120)
    },
    {
      id: 'usr-demo-h1',
      username: 'victoria.hosp',
      email: 'victoria.hosp@swasthya.demo',
      password_hash: hashDeterministicPassword(demoPassword, 'victoria.hosp@swasthya.demo'),
      name: 'Victoria Hospital Lab Lead',
      role: 'staff',
      status: 'active',
      language: 'kn',
      created_at: hoursAgo(120)
    },
    {
      id: 'usr-demo-h2',
      username: 'bowring.hosp',
      email: 'bowring.hosp@swasthya.demo',
      password_hash: hashDeterministicPassword(demoPassword, 'bowring.hosp@swasthya.demo'),
      name: 'Bowring Hospital Diagnostics',
      role: 'staff',
      status: 'active',
      language: 'en',
      created_at: hoursAgo(120)
    },
    {
      id: 'usr-demo-h3',
      username: 'jayadeva.hosp',
      email: 'jayadeva.hosp@swasthya.demo',
      password_hash: hashDeterministicPassword(demoPassword, 'jayadeva.hosp@swasthya.demo'),
      name: 'Jayadeva Cardiac Desk',
      role: 'staff',
      status: 'active',
      language: 'en',
      created_at: hoursAgo(120)
    },
    {
      id: 'usr-demo-h4',
      username: 'marthas.hosp',
      email: 'marthas.hosp@swasthya.demo',
      password_hash: hashDeterministicPassword(demoPassword, 'marthas.hosp@swasthya.demo'),
      name: "St. Martha's Radiology Lead",
      role: 'staff',
      status: 'active',
      language: 'en',
      created_at: hoursAgo(120)
    }
  ];
  await User.insertMany(users);

  // 3. Curated 90-Medicine Catalogue + Generic Groups
  const groupSet = new Map();
  for (const m of DEMO_MEDICINES) {
    const key = `${m.composition}|${m.strength}|${m.form}`.toLowerCase();
    if (!groupSet.has(key)) {
      groupSet.set(key, {
        id: `gg-${groupSet.size + 1}`,
        name: `${m.generic_name} ${m.strength} ${m.form}`,
        description: `Exact equivalent group for ${m.composition}`
      });
    }
  }
  await GenericGroup.insertMany([...groupSet.values()]);

  const medDocs = DEMO_MEDICINES.map(m => ({
    ...m,
    generic_group_id: groupSet.get(`${m.composition}|${m.strength}|${m.form}`.toLowerCase()).id
  }));
  await Medicine.insertMany(medDocs);

  // 4. Deterministic 354 Inventory Records matching Scenarios 1-8 & Freshness Profiles
  const invRows = [];
  const pushInv = ({ facilityId, med, quantity, reserved = 0, ageHours = null, statusOverride = null, unitPriceOverride = null }) => {
    const verifiedAt = ageHours === null ? null : hoursAgo(ageHours);
    const updatedAt = verifiedAt || hoursAgo(50);
    const method = verifiedAt ? 'seed' : null;
    const status = statusOverride || (quantity === 0 ? 'out_of_stock' : (quantity <= 10 ? 'low' : 'in_stock'));

    invRows.push({
      id: `inv-${facilityId.toLowerCase()}-${med.id}`,
      facility_id: facilityId,
      medicine_id: med.id,
      status,
      quantity,
      reserved_quantity: reserved,
      unit_price: unitPriceOverride !== null ? unitPriceOverride : med.price,
      last_updated: updatedAt,
      last_verified_at: verifiedAt,
      verification_method: method,
      verified_by: verifiedAt ? `usr-demo-${facilityId.toLowerCase()}` : null,
      version: 1
    });
  };

  // Explicit scenario index overrides
  const scenarioOverrides = {
    'F3:med-dolo-650': { quantity: 120, ageHours: 2, statusOverride: 'in_stock' },
    'F4:med-dolo-650': { quantity: 6, ageHours: 30, statusOverride: 'low' },
    'F2:med-dolo-650': { quantity: 0, ageHours: 3, statusOverride: 'out_of_stock' },

    'F1:med-ja-para-650': { quantity: 80, ageHours: 5, statusOverride: 'in_stock' },
    'F3:med-ja-para-650': { quantity: 40, ageHours: 2, statusOverride: 'in_stock' },
    'F2:med-ja-para-650': { quantity: 25, ageHours: 96, statusOverride: 'in_stock' },

    'F2:med-azithral-500': { quantity: 1, ageHours: 3, statusOverride: 'low' },
    'F4:med-azithral-500': { quantity: 3, ageHours: 4, statusOverride: 'low' },
    'F3:med-azithral-500': { quantity: 30, ageHours: 1, statusOverride: 'in_stock' },
    'F1:med-ja-azith-500': { quantity: 20, ageHours: 6, statusOverride: 'in_stock' },

    'F1:med-metformin-500': { quantity: 8, ageHours: 4, statusOverride: 'low' },
    'F3:med-metformin-500': { quantity: 200, ageHours: 2, statusOverride: 'in_stock' },
    'F4:med-metformin-500': { quantity: 150, ageHours: 28, statusOverride: 'in_stock' },
    'F2:med-metformin-500': { quantity: 90, ageHours: 80, statusOverride: 'in_stock' },

    'F3:med-amlodipine-5': { quantity: 50, reserved: 10, ageHours: 2, statusOverride: 'in_stock' },
    'F4:med-calpol-500': { quantity: 35, reserved: 1, ageHours: 2, statusOverride: 'in_stock' }
  };

  // Track aging slot indices on F1 so F1 has: ~60% fresh (52/87), ~15% aging (13/87, with 10+ aged 26-40h), ~25% unknown (22/87)
  let f1NonScenarioIdx = 0;
  let f2NonScenarioIdx = 0;
  let f3NonScenarioIdx = 0;
  let f4NonScenarioIdx = 0;

  for (let idx = 0; idx < medDocs.length; idx++) {
    const med = medDocs[idx];
    // Insulin glargine: zero inventory across all 4 facilities
    if (med.id === 'med-insulin-glargine') continue;

    for (const fac of facilities) {
      // Explicit F1 omissions: no Dolo 650, no branded Azithral 500
      if (fac.id === 'F1' && (med.id === 'med-dolo-650' || med.id === 'med-azithral-500')) continue;

      const ovKey = `${fac.id}:${med.id}`;
      const ov = scenarioOverrides[ovKey];
      if (ov) {
        pushInv({ facilityId: fac.id, med, ...ov });
        continue;
      }

      if (fac.id === 'F1') {
        // Remaining 84 F1 items: need +49 fresh (total 52 = 59.8%), +13 aging (total 13 = 14.9%), +22 unknown (25.3%)
        const k = f1NonScenarioIdx++;
        if (k < 49) {
          pushInv({ facilityId: 'F1', med, quantity: 15 + ((k * 7) % 60), ageHours: 2 + (k % 16) });
        } else if (k < 62) {
          // 13 deterministic rows verified between 26h and 40h ago (covers Scenario 6 10-row verify check!)
          pushInv({ facilityId: 'F1', med, quantity: 18 + (k % 25), ageHours: 26 + ((k - 49) % 15) });
        } else {
          pushInv({ facilityId: 'F1', med, quantity: 12 + (k % 20), ageHours: null });
        }
      } else if (fac.id === 'F2') {
        // Remaining 85 F2 items: Scenario 1-4 gave 2 fresh & 2 stale -> need +25 fresh (total 27 = 30.3%) & +60 stale (total 62 = 69.7%)
        const k = f2NonScenarioIdx++;
        if (k < 25) {
          pushInv({ facilityId: 'F2', med, quantity: k % 9 === 0 ? 5 : 22 + (k % 40), ageHours: 3 + (k % 14) });
        } else {
          pushInv({ facilityId: 'F2', med, quantity: 10 + (k % 45), ageHours: 60 + ((k - 25) % 37) });
        }
      } else if (fac.id === 'F3') {
        // Remaining 84 F3 items: 5 scenario items are fresh -> seed 80 fresh + 4 aging = 85/89 = 95.5% fresh (>=90%)
        const k = f3NonScenarioIdx++;
        const ageHours = k < 80 ? 1 + (k % 11) : 26 + (k % 10);
        pushInv({ facilityId: 'F3', med, quantity: 25 + ((k * 11) % 120), ageHours });
      } else if (fac.id === 'F4') {
        // Remaining 85 F4 items: mixed freshness (43 fresh, 22 aging, 20 stale)
        const k = f4NonScenarioIdx++;
        let ageHours = 4 + (k % 16);
        if (k >= 43 && k < 65) ageHours = 26 + ((k - 43) % 18);
        else if (k >= 65) ageHours = 54 + ((k - 65) % 36);
        pushInv({ facilityId: 'F4', med, quantity: k % 8 === 0 ? 4 : 20 + (k % 55), ageHours });
      }
    }
  }

  await Inventory.insertMany(invRows);

  // 5. Seed Exact Active Reservations (Amlodipine 5 at F3: 4 + 6 = 10, plus 1 eligible F4 hold for Scenario 4)
  const seededReservations = [
    {
      id: 'res-demo-aml-1',
      code: '710401',
      idempotency_key: 'demo-seed-aml-1',
      access_secret_hash: hashAccessSecret(deterministicSecret('res-demo-aml-1')),
      user_id: 'usr-demo-guest-1',
      patient_nickname: 'Ramesh',
      facility_id: 'F3',
      medicine_id: 'med-amlodipine-5',
      quantity: 4,
      status: 'confirmed',
      status_history: [
        { status: 'pending', at: hoursAgo(1), by: 'seed', reason: 'Demo active reservation (1/2)' },
        { status: 'confirmed', at: hoursAgo(1), by: 'seed', reason: 'Auto-confirmed fresh verified stock' }
      ],
      hold_expires_at: hoursAhead(3),
      created_at: hoursAgo(1),
      confirmed_at: hoursAgo(1)
    },
    {
      id: 'res-demo-aml-2',
      code: '710402',
      idempotency_key: 'demo-seed-aml-2',
      access_secret_hash: hashAccessSecret(deterministicSecret('res-demo-aml-2')),
      user_id: 'usr-demo-guest-2',
      patient_nickname: 'Lakshmi',
      facility_id: 'F3',
      medicine_id: 'med-amlodipine-5',
      quantity: 6,
      status: 'confirmed',
      status_history: [
        { status: 'pending', at: hoursAgo(0.5), by: 'seed', reason: 'Demo active reservation (2/2)' },
        { status: 'confirmed', at: hoursAgo(0.5), by: 'seed', reason: 'Auto-confirmed fresh verified stock' }
      ],
      hold_expires_at: hoursAhead(3.5),
      created_at: hoursAgo(0.5),
      confirmed_at: hoursAgo(0.5)
    },
    {
      id: 'res-demo-f4-eligible',
      code: '822617',
      idempotency_key: 'demo-seed-f4-eligible',
      access_secret_hash: hashAccessSecret(deterministicSecret('res-demo-f4-eligible')),
      user_id: 'usr-demo-guest-3',
      patient_nickname: 'Kavitha',
      facility_id: 'F4',
      medicine_id: 'med-calpol-500',
      quantity: 1,
      status: 'confirmed',
      status_history: [
        { status: 'pending', at: hoursAgo(0.25), by: 'seed', reason: 'Eligible demo reservation at F4' },
        { status: 'confirmed', at: hoursAgo(0.25), by: 'seed', reason: 'Confirmed for counter pickup' }
      ],
      hold_expires_at: hoursAhead(3.75),
      created_at: hoursAgo(0.25),
      confirmed_at: hoursAgo(0.25)
    }
  ];
  await Reservation.insertMany(seededReservations);

  // 6. Seed Exact Feedback & Report Profiles (§9.6)
  // F3: 12 feedback (11 positive, 0 reports) -> Established feedback
  // F1: 5 feedback -> Limited feedback
  // F2: 1 feedback -> Insufficient evidence
  // F4: 3 feedback + 1 open inaccurate-stock report
  const feedbackRows = [];
  for (let i = 1; i <= 12; i++) {
    feedbackRows.push({
      id: `fb-demo-f3-${i}`,
      user_id: `usr-fb-f3-${i}`,
      facility_id: 'F3',
      was_available: i <= 11,
      rating: i <= 11 ? 5 : 2,
      comment: i <= 11 ? 'Fast collection and matching shelf price.' : 'Queue took 10 minutes.',
      created_at: hoursAgo(i * 4)
    });
  }
  for (let i = 1; i <= 5; i++) {
    feedbackRows.push({
      id: `fb-demo-f1-${i}`,
      user_id: `usr-fb-f1-${i}`,
      facility_id: 'F1',
      was_available: i <= 4,
      rating: i <= 4 ? 5 : 3,
      comment: i <= 4 ? 'Affordable Jan Aushadhi generic available.' : 'Closing time earlier than expected.',
      created_at: hoursAgo(i * 6)
    });
  }
  feedbackRows.push({
    id: 'fb-demo-f2-1',
    user_id: 'usr-fb-f2-1',
    facility_id: 'F2',
    was_available: false,
    rating: 2,
    comment: 'Stock list needed verification.',
    created_at: hoursAgo(20)
  });
  for (let i = 1; i <= 3; i++) {
    feedbackRows.push({
      id: `fb-demo-f4-${i}`,
      user_id: `usr-fb-f4-${i}`,
      facility_id: 'F4',
      was_available: i <= 2,
      rating: i <= 2 ? 4 : 2,
      comment: i <= 2 ? 'Dispensed at OPD counter.' : 'Counter ran out before verification update.',
      created_at: hoursAgo(i * 8)
    });
  }
  await Feedback.insertMany(feedbackRows);

  await Report.create({
    id: 'rep-demo-f4-open',
    user_id: 'usr-rep-demo',
    facility_id: 'F4',
    medicine_id: 'med-dolo-650',
    reason: 'Listed Dolo 650 in stock but counter requested checking stock physically.',
    status: 'open',
    created_at: hoursAgo(6)
  });

  // 7. Seed deterministic SearchEvents + AuditLogs so admin analytics renders live DB records immediately
  const sampleQueries = [
    ['dolo 650', 3, false, 'en'],
    ['paracetamol', 6, false, 'en'],
    ['azithral 500', 3, false, 'kn'],
    ['metformin 500', 4, false, 'hi'],
    ['fever headache', 0, true, 'en']
  ];
  await SearchEvent.insertMany(
    sampleQueries.map(([nq, rc, isSym, lang], i) => ({
      id: `se-demo-${i + 1}`,
      normalized_query: nq,
      raw_query_redacted: nq,
      result_count: rc,
      is_symptom_intent: isSym,
      language: lang,
      timestamp: hoursAgo((i + 1) * 5)
    }))
  );

  await AuditLog.insertMany([
    {
      actor_id: 'usr-demo-admin',
      action: 'VERIFY_FACILITY',
      entity: 'facility',
      entity_id: 'F3',
      details: { facility_name: 'Nirmaya 24x7 Pharmacy' },
      created_at: hoursAgo(24)
    },
    {
      actor_id: 'usr-demo-admin',
      action: 'VERIFY_FACILITY',
      entity: 'facility',
      entity_id: 'F1',
      details: { facility_name: 'Arogya Jan Aushadhi Kendra' },
      created_at: hoursAgo(72)
    }
  ]);

  // 8. Seed 14 Curated Diagnostic Services + Synthetic Facility-Service Availability (Demo Only)
  await Service.insertMany(
    CURATED_DIAGNOSTIC_SERVICES.map((s) => ({
      ...s,
      createdAt: hoursAgo(48),
      updatedAt: hoursAgo(2)
    }))
  );

  const syntheticFacServices = [
    // F2 Sanjeevini PHC (Free govt diagnostics; mix of AVAILABLE and TEMPORARILY_UNAVAILABLE)
    { id: 'fs-demo-f2-cbc', facility_id: 'F2', service_id: 'srv-cbc', availability_status: 'AVAILABLE', available: true, price: 0, turnaround_time: 'Same day (demo)', appointment_required: false, home_collection_available: false, last_verified_at: hoursAgo(3), verification_status: 'verified', verified_by: 'usr-demo-f2', notes: 'Synthetic demo PHC lab schedule' },
    { id: 'fs-demo-f2-sugar', facility_id: 'F2', service_id: 'srv-blood-sugar', availability_status: 'AVAILABLE', available: true, price: 0, turnaround_time: '30 mins (demo)', appointment_required: false, home_collection_available: false, last_verified_at: hoursAgo(2), verification_status: 'verified', verified_by: 'usr-demo-f2', notes: 'Synthetic demo NCD corner' },
    { id: 'fs-demo-f2-urine', facility_id: 'F2', service_id: 'srv-urine-routine', availability_status: 'AVAILABLE', available: true, price: 0, turnaround_time: 'Same day (demo)', appointment_required: false, home_collection_available: false, last_verified_at: hoursAgo(5), verification_status: 'verified', verified_by: 'usr-demo-f2', notes: 'Synthetic demo PHC entry' },
    { id: 'fs-demo-f2-ecg', facility_id: 'F2', service_id: 'srv-ecg', availability_status: 'TEMPORARILY_UNAVAILABLE', available: false, price: 0, turnaround_time: null, appointment_required: false, home_collection_available: false, last_verified_at: hoursAgo(4), verification_status: 'verified', verified_by: 'usr-demo-f2', notes: 'Demo paper roll restock in progress' },

    // F3 Nirmaya 24x7 (Private clinic: Blood tests + Cardiac + Ultrasound; includes home collection + STALE + UNVERIFIED)
    { id: 'fs-demo-f3-cbc', facility_id: 'F3', service_id: 'srv-cbc', availability_status: 'AVAILABLE', available: true, price: 350, turnaround_time: '4–6 hours (demo)', appointment_required: false, home_collection_available: true, last_verified_at: hoursAgo(2), verification_status: 'verified', verified_by: 'usr-demo-f3', notes: 'Synthetic demo price' },
    { id: 'fs-demo-f3-sugar', facility_id: 'F3', service_id: 'srv-blood-sugar', availability_status: 'AVAILABLE', available: true, price: 120, turnaround_time: '2 hours (demo)', appointment_required: false, home_collection_available: true, last_verified_at: hoursAgo(3), verification_status: 'verified', verified_by: 'usr-demo-f3', notes: 'Synthetic demo price' },
    { id: 'fs-demo-f3-hba1c', facility_id: 'F3', service_id: 'srv-hba1c', availability_status: 'AVAILABLE', available: true, price: 480, turnaround_time: 'Same evening (demo)', appointment_required: false, home_collection_available: true, last_verified_at: hoursAgo(4), verification_status: 'verified', verified_by: 'usr-demo-f3', notes: 'Synthetic demo price' },
    { id: 'fs-demo-f3-lipid', facility_id: 'F3', service_id: 'srv-lipid-profile', availability_status: 'AVAILABLE', available: true, price: 650, turnaround_time: 'Same day (demo)', appointment_required: false, home_collection_available: true, last_verified_at: hoursAgo(60), verification_status: 'verified', verified_by: 'usr-demo-f3', notes: 'Deliberate STALE demo record (>48h)' },
    { id: 'fs-demo-f3-tsh', facility_id: 'F3', service_id: 'srv-thyroid-tsh', availability_status: 'AVAILABLE', available: true, price: null, turnaround_time: 'Next day (demo)', appointment_required: false, home_collection_available: true, last_verified_at: null, verification_status: 'unverified', notes: 'Deliberate UNVERIFIED & unpriced demo record' },
    { id: 'fs-demo-f3-lft', facility_id: 'F3', service_id: 'srv-lft', availability_status: 'AVAILABLE', available: true, price: 600, turnaround_time: 'Same evening (demo)', appointment_required: false, home_collection_available: true, last_verified_at: hoursAgo(4), verification_status: 'verified', verified_by: 'usr-demo-f3', notes: 'Synthetic demo price' },
    { id: 'fs-demo-f3-kft', facility_id: 'F3', service_id: 'srv-kft', availability_status: 'AVAILABLE', available: true, price: 620, turnaround_time: 'Same evening (demo)', appointment_required: false, home_collection_available: true, last_verified_at: hoursAgo(4), verification_status: 'verified', verified_by: 'usr-demo-f3', notes: 'Synthetic demo price' },
    { id: 'fs-demo-f3-echo', facility_id: 'F3', service_id: 'srv-2d-echo', availability_status: 'APPOINTMENT_REQUIRED', available: true, price: 1800, turnaround_time: 'Same day (demo)', appointment_required: true, home_collection_available: false, last_verified_at: hoursAgo(3), verification_status: 'verified', verified_by: 'usr-demo-f3', notes: 'Cardiologist slot required (demo)' },
    { id: 'fs-demo-f3-mri', facility_id: 'F3', service_id: 'srv-mri-scan', availability_status: 'APPOINTMENT_REQUIRED', available: true, price: 5200, turnaround_time: '24 hours (demo)', appointment_required: true, home_collection_available: false, last_verified_at: hoursAgo(3), verification_status: 'verified', verified_by: 'usr-demo-f3', notes: 'MRI safety check required (demo)' },

    // F4 City General Hospital (Full Hospital Diagnostics: Blood, Organ, Urine, Cardiac, X-Ray, USG, CT, MRI)
    { id: 'fs-demo-f4-cbc', facility_id: 'F4', service_id: 'srv-cbc', availability_status: 'AVAILABLE', available: true, price: 150, turnaround_time: '2–4 hours (demo)', appointment_required: false, home_collection_available: false, last_verified_at: hoursAgo(2), verification_status: 'verified', verified_by: 'usr-demo-f4', notes: 'Synthetic demo hospital rate' },
    { id: 'fs-demo-f4-hba1c', facility_id: 'F4', service_id: 'srv-hba1c', availability_status: 'AVAILABLE', available: true, price: 280, turnaround_time: 'Same day (demo)', appointment_required: false, home_collection_available: false, last_verified_at: hoursAgo(2), verification_status: 'verified', verified_by: 'usr-demo-f4', notes: 'Synthetic demo hospital rate' },
    { id: 'fs-demo-f4-lipid', facility_id: 'F4', service_id: 'srv-lipid-profile', availability_status: 'AVAILABLE', available: true, price: 320, turnaround_time: 'Same day (demo)', appointment_required: false, home_collection_available: false, last_verified_at: hoursAgo(3), verification_status: 'verified', verified_by: 'usr-demo-f4', notes: 'Synthetic demo hospital rate' },
    { id: 'fs-demo-f4-tsh', facility_id: 'F4', service_id: 'srv-thyroid-tsh', availability_status: 'LIMITED_AVAILABILITY', available: true, price: 250, turnaround_time: '24 hours (demo)', appointment_required: false, home_collection_available: false, last_verified_at: hoursAgo(6), verification_status: 'verified', verified_by: 'usr-demo-f4', notes: 'Limited morning slots (demo)' },
    { id: 'fs-demo-f4-lft', facility_id: 'F4', service_id: 'srv-lft', availability_status: 'AVAILABLE', available: true, price: 350, turnaround_time: 'Same day (demo)', appointment_required: false, home_collection_available: false, last_verified_at: hoursAgo(3), verification_status: 'verified', verified_by: 'usr-demo-f4', notes: 'Synthetic demo hospital rate' },
    { id: 'fs-demo-f4-kft', facility_id: 'F4', service_id: 'srv-kft', availability_status: 'AVAILABLE', available: true, price: 350, turnaround_time: 'Same day (demo)', appointment_required: false, home_collection_available: false, last_verified_at: hoursAgo(3), verification_status: 'verified', verified_by: 'usr-demo-f4', notes: 'Synthetic demo hospital rate' },
    { id: 'fs-demo-f4-urine', facility_id: 'F4', service_id: 'srv-urine-routine', availability_status: 'AVAILABLE', available: true, price: 80, turnaround_time: '2 hours (demo)', appointment_required: false, home_collection_available: false, last_verified_at: hoursAgo(2), verification_status: 'verified', verified_by: 'usr-demo-f4', notes: 'Synthetic demo hospital rate' },
    { id: 'fs-demo-f4-ecg', facility_id: 'F4', service_id: 'srv-ecg', availability_status: 'AVAILABLE', available: true, price: 150, turnaround_time: 'Immediate tracing (demo)', appointment_required: false, home_collection_available: false, last_verified_at: hoursAgo(1), verification_status: 'verified', verified_by: 'usr-demo-f4', notes: '24x7 Hospital ECG desk (demo)' },
    { id: 'fs-demo-f4-echo', facility_id: 'F4', service_id: 'srv-2d-echo', availability_status: 'APPOINTMENT_REQUIRED', available: true, price: 1100, turnaround_time: 'Same day (demo)', appointment_required: true, home_collection_available: false, last_verified_at: hoursAgo(4), verification_status: 'verified', verified_by: 'usr-demo-f4', notes: 'Cardiology wing appointment (demo)' },
    { id: 'fs-demo-f4-xray', facility_id: 'F4', service_id: 'srv-xray', availability_status: 'AVAILABLE', available: true, price: 250, turnaround_time: '1 hour film + report (demo)', appointment_required: false, home_collection_available: false, last_verified_at: hoursAgo(2), verification_status: 'verified', verified_by: 'usr-demo-f4', notes: 'Digital X-Ray unit (demo)' },
    { id: 'fs-demo-f4-usg', facility_id: 'F4', service_id: 'srv-ultrasound', availability_status: 'APPOINTMENT_REQUIRED', available: true, price: 750, turnaround_time: 'Same day (demo)', appointment_required: true, home_collection_available: false, last_verified_at: hoursAgo(3), verification_status: 'verified', verified_by: 'usr-demo-f4', notes: 'Prescription & ID required (demo)' },
    { id: 'fs-demo-f4-ct', facility_id: 'F4', service_id: 'srv-ct-scan', availability_status: 'APPOINTMENT_REQUIRED', available: true, price: 2400, turnaround_time: 'Same day / 24h (demo)', appointment_required: true, home_collection_available: false, last_verified_at: hoursAgo(4), verification_status: 'verified', verified_by: 'usr-demo-f4', notes: 'Recent KFT needed if contrast ordered (demo)' },
    { id: 'fs-demo-f4-mri', facility_id: 'F4', service_id: 'srv-mri-scan', availability_status: 'APPOINTMENT_REQUIRED', available: true, price: 3800, turnaround_time: '24 hours (demo)', appointment_required: true, home_collection_available: false, last_verified_at: hoursAgo(4), verification_status: 'verified', verified_by: 'usr-demo-f4', notes: 'Metal screening mandatory (demo)' },

    // H1 Victoria Hospital Diagnostics (6 services)
    { id: 'fs-demo-h1-cbc', facility_id: 'H1', service_id: 'srv-cbc', availability_status: 'AVAILABLE', available: true, price: 0, turnaround_time: '2 hours (demo)', appointment_required: false, home_collection_available: false, last_verified_at: hoursAgo(2), verification_status: 'verified', verified_by: 'usr-demo-h1', notes: 'Free govt hospital lab (demo)' },
    { id: 'fs-demo-h1-sugar', facility_id: 'H1', service_id: 'srv-blood-sugar', availability_status: 'AVAILABLE', available: true, price: 0, turnaround_time: '1 hour (demo)', appointment_required: false, home_collection_available: false, last_verified_at: hoursAgo(2), verification_status: 'verified', verified_by: 'usr-demo-h1', notes: 'Morning fasting window 8–11 AM (demo)' },
    { id: 'fs-demo-h1-lft', facility_id: 'H1', service_id: 'srv-lft', availability_status: 'AVAILABLE', available: true, price: 120, turnaround_time: 'Same day (demo)', appointment_required: false, home_collection_available: false, last_verified_at: hoursAgo(3), verification_status: 'verified', verified_by: 'usr-demo-h1', notes: 'Subsidised hospital rate (demo)' },
    { id: 'fs-demo-h1-kft', facility_id: 'H1', service_id: 'srv-kft', availability_status: 'AVAILABLE', available: true, price: 120, turnaround_time: 'Same day (demo)', appointment_required: false, home_collection_available: false, last_verified_at: hoursAgo(3), verification_status: 'verified', verified_by: 'usr-demo-h1', notes: 'Subsidised hospital rate (demo)' },
    { id: 'fs-demo-h1-ecg', facility_id: 'H1', service_id: 'srv-ecg', availability_status: 'AVAILABLE', available: true, price: 50, turnaround_time: 'Immediate (demo)', appointment_required: false, home_collection_available: false, last_verified_at: hoursAgo(1), verification_status: 'verified', verified_by: 'usr-demo-h1', notes: '24x7 casualty ECG wing (demo)' },
    { id: 'fs-demo-h1-xray', facility_id: 'H1', service_id: 'srv-xray', availability_status: 'AVAILABLE', available: true, price: 100, turnaround_time: '45 mins (demo)', appointment_required: false, home_collection_available: false, last_verified_at: hoursAgo(2), verification_status: 'verified', verified_by: 'usr-demo-h1', notes: 'Digital X-ray block (demo)' },

    // H2 Bowring & Lady Curzon Hospital (6 services)
    { id: 'fs-demo-h2-cbc', facility_id: 'H2', service_id: 'srv-cbc', availability_status: 'AVAILABLE', available: true, price: 80, turnaround_time: '3 hours (demo)', appointment_required: false, home_collection_available: false, last_verified_at: hoursAgo(2), verification_status: 'verified', verified_by: 'usr-demo-h2', notes: 'Hospital central lab (demo)' },
    { id: 'fs-demo-h2-hba1c', facility_id: 'H2', service_id: 'srv-hba1c', availability_status: 'AVAILABLE', available: true, price: 200, turnaround_time: 'Same evening (demo)', appointment_required: false, home_collection_available: false, last_verified_at: hoursAgo(3), verification_status: 'verified', verified_by: 'usr-demo-h2', notes: 'NCD lab desk (demo)' },
    { id: 'fs-demo-h2-lipid', facility_id: 'H2', service_id: 'srv-lipid-profile', availability_status: 'AVAILABLE', available: true, price: 220, turnaround_time: 'Same day (demo)', appointment_required: false, home_collection_available: false, last_verified_at: hoursAgo(3), verification_status: 'verified', verified_by: 'usr-demo-h2', notes: 'Fasting morning draw (demo)' },
    { id: 'fs-demo-h2-urine', facility_id: 'H2', service_id: 'srv-urine-routine', availability_status: 'AVAILABLE', available: true, price: 50, turnaround_time: '2 hours (demo)', appointment_required: false, home_collection_available: false, last_verified_at: hoursAgo(2), verification_status: 'verified', verified_by: 'usr-demo-h2', notes: 'Sterile container at desk (demo)' },
    { id: 'fs-demo-h2-usg', facility_id: 'H2', service_id: 'srv-ultrasound', availability_status: 'APPOINTMENT_REQUIRED', available: true, price: 500, turnaround_time: 'Same day (demo)', appointment_required: true, home_collection_available: false, last_verified_at: hoursAgo(4), verification_status: 'verified', verified_by: 'usr-demo-h2', notes: 'Prescription & ID required (demo)' },
    { id: 'fs-demo-h2-ct', facility_id: 'H2', service_id: 'srv-ct-scan', availability_status: 'APPOINTMENT_REQUIRED', available: true, price: 1800, turnaround_time: 'Same day (demo)', appointment_required: true, home_collection_available: false, last_verified_at: hoursAgo(4), verification_status: 'verified', verified_by: 'usr-demo-h2', notes: 'Hospital PPP CT unit (demo)' },

    // H3 Jayadeva Cardiac & Diagnostic Centre (5 services)
    { id: 'fs-demo-h3-ecg', facility_id: 'H3', service_id: 'srv-ecg', availability_status: 'AVAILABLE', available: true, price: 150, turnaround_time: '15 mins (demo)', appointment_required: false, home_collection_available: false, last_verified_at: hoursAgo(1), verification_status: 'verified', verified_by: 'usr-demo-h3', notes: 'Walk-in cardiac ECG (demo)' },
    { id: 'fs-demo-h3-echo', facility_id: 'H3', service_id: 'srv-2d-echo', availability_status: 'APPOINTMENT_REQUIRED', available: true, price: 950, turnaround_time: '1 hour (demo)', appointment_required: true, home_collection_available: false, last_verified_at: hoursAgo(2), verification_status: 'verified', verified_by: 'usr-demo-h3', notes: 'Cardiologist echo slot (demo)' },
    { id: 'fs-demo-h3-lipid', facility_id: 'H3', service_id: 'srv-lipid-profile', availability_status: 'AVAILABLE', available: true, price: 380, turnaround_time: '4 hours (demo)', appointment_required: false, home_collection_available: true, last_verified_at: hoursAgo(2), verification_status: 'verified', verified_by: 'usr-demo-h3', notes: 'Cardiac preventive lab (demo)' },
    { id: 'fs-demo-h3-tsh', facility_id: 'H3', service_id: 'srv-thyroid-tsh', availability_status: 'AVAILABLE', available: true, price: 300, turnaround_time: 'Same day (demo)', appointment_required: false, home_collection_available: true, last_verified_at: hoursAgo(3), verification_status: 'verified', verified_by: 'usr-demo-h3', notes: 'Hormone assay (demo)' },
    { id: 'fs-demo-h3-ct', facility_id: 'H3', service_id: 'srv-ct-scan', availability_status: 'LIMITED_AVAILABILITY', available: true, price: 2900, turnaround_time: 'Same day (demo)', appointment_required: true, home_collection_available: false, last_verified_at: hoursAgo(4), verification_status: 'verified', verified_by: 'usr-demo-h3', notes: 'Limited afternoon slots (demo)' },

    // H4 St. Martha's Imaging & Lab Wing (6 services)
    { id: 'fs-demo-h4-mri', facility_id: 'H4', service_id: 'srv-mri-scan', availability_status: 'APPOINTMENT_REQUIRED', available: true, price: 4200, turnaround_time: '24 hours (demo)', appointment_required: true, home_collection_available: false, last_verified_at: hoursAgo(2), verification_status: 'verified', verified_by: 'usr-demo-h4', notes: '1.5T MRI suite (demo)' },
    { id: 'fs-demo-h4-ct', facility_id: 'H4', service_id: 'srv-ct-scan', availability_status: 'APPOINTMENT_REQUIRED', available: true, price: 2600, turnaround_time: '6 hours (demo)', appointment_required: true, home_collection_available: false, last_verified_at: hoursAgo(2), verification_status: 'verified', verified_by: 'usr-demo-h4', notes: '24x7 CT suite (demo)' },
    { id: 'fs-demo-h4-xray', facility_id: 'H4', service_id: 'srv-xray', availability_status: 'AVAILABLE', available: true, price: 300, turnaround_time: '30 mins (demo)', appointment_required: false, home_collection_available: false, last_verified_at: hoursAgo(1), verification_status: 'verified', verified_by: 'usr-demo-h4', notes: 'Digital radiography (demo)' },
    { id: 'fs-demo-h4-usg', facility_id: 'H4', service_id: 'srv-ultrasound', availability_status: 'APPOINTMENT_REQUIRED', available: true, price: 850, turnaround_time: 'Same day (demo)', appointment_required: true, home_collection_available: false, last_verified_at: hoursAgo(2), verification_status: 'verified', verified_by: 'usr-demo-h4', notes: 'Bring ID & prescription (demo)' },
    { id: 'fs-demo-h4-cbc', facility_id: 'H4', service_id: 'srv-cbc', availability_status: 'AVAILABLE', available: true, price: 280, turnaround_time: '2 hours (demo)', appointment_required: false, home_collection_available: true, last_verified_at: hoursAgo(2), verification_status: 'verified', verified_by: 'usr-demo-h4', notes: '24x7 lab reception (demo)' },
    { id: 'fs-demo-h4-kft', facility_id: 'H4', service_id: 'srv-kft', availability_status: 'AVAILABLE', available: true, price: 420, turnaround_time: '3 hours (demo)', appointment_required: false, home_collection_available: false, last_verified_at: hoursAgo(2), verification_status: 'verified', verified_by: 'usr-demo-h4', notes: 'Pre-contrast KFT available (demo)' }
  ];

  await FacilityService.insertMany(
    syntheticFacServices.map((row) => ({
      ...row,
      last_updated: row.last_verified_at || hoursAgo(2),
      created_at: hoursAgo(48),
      updated_at: hoursAgo(2)
    }))
  );

  await DiagnosticAppointment.create({
    id: 'dapp-demo-1',
    reference_number: 'DA-DEMO01',
    access_secret_hash: hashAccessSecret(deterministicSecret('dapp-demo-1')),
    patient_name: 'Demo Patient',
    patient_contact: '+91-9000000001',
    service_id: 'srv-mri-scan',
    facility_id: 'F4',
    preferred_date: new Date(baseTs.getTime() + 86400000).toISOString().slice(0, 10),
    preferred_time: '10:00 AM',
    message: 'Synthetic demo appointment request',
    status: 'REQUESTED',
    status_history: [{ status: 'REQUESTED', at: hoursAgo(1), by: 'patient', reason: 'Demo seed' }],
    created_at: hoursAgo(1),
    updated_at: hoursAgo(1)
  });

  const summary = {
    database: DEMO_URI,
    facilities: facilities.length,
    medicines: medDocs.length,
    inventories: invRows.length,
    services: CURATED_DIAGNOSTIC_SERVICES.length,
    facilityServices: syntheticFacServices.length,
    reservations: seededReservations.length,
    feedback: feedbackRows.length,
    reports: 1,
    f4DemoSecretLink: `/r/res-demo-f4-eligible#${deterministicSecret('res-demo-f4-eligible')}`,
    f4DemoPickupCode: '822617'
  };

  console.log('✅ Deterministic Demo seed completed:', summary);

  if (disconnect) {
    await mongoose.disconnect();
  }
  return summary;
}

if (require.main === module) {
  seedDemo({ disconnect: true })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('❌ Demo seed failed:', err);
      process.exit(1);
    });
}

module.exports = { seedDemo, deterministicSecret };
