const crypto = require('crypto');
const mongoose = require('mongoose');
const { resetDemoDb, DEMO_URI } = require('./demo-reset');

process.env.MONGODB_URI = DEMO_URI;
require('../config/constants');
const {
  User, Facility, GenericGroup, Medicine, Inventory,
  Reservation, Feedback, Report, SearchEvent, AuditLog
} = require('./mongo');
const { hashAccessSecret } = require('../services/reservationService');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function makeHours(is24x7, open = '08:30', close = '22:00', sunClosed = false) {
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
    sun: { open: '09:30', close: '14:00', closed: sunClosed }
  };
}

// 30 distinct molecules × 3 variants each = 90 catalog medicines (exact branded + Jan Aushadhi + FDC + alternate strengths/forms)
const MOLECULE_CATALOG = [
  ['paracetamol', 'Paracetamol', 'Analgesic & Antipyretic', 'Dolo', 'Calpol', 'ಜ್ವರ', 'डोलो', '650mg', '500mg', 'tablet', 'tablet', 30, 10, false],
  ['azithromycin', 'Azithromycin', 'Macrolide Antibiotic', 'Azithral', 'Azee', 'ಅಜಿತ್ರಾಲ್', 'अज़िथ्रल', '500mg', '250mg', 'tablet', 'tablet', 119, 32, true],
  ['coamoxiclav', 'Amoxicillin + Clavulanic Acid', 'Beta-Lactam Antibiotic FDC', 'Augmentin Duo', 'Moxikind CV', 'ಆಗ್ಮೆಂಟಿನ್', 'ऑगमेंटिन', '500mg+125mg', '250mg+125mg', 'tablet', 'tablet', 200, 58, true],
  ['metformin', 'Metformin', 'Anti-Diabetic', 'Glycomet', 'Obimet', 'ಮೆಟ್‌ಫಾರ್ಮಿನ್', 'मेटफॉर्मिन', '500mg', '850mg', 'tablet', 'tablet', 24, 9, true],
  ['amoxicillin', 'Amoxicillin', 'Penicillin Antibiotic', 'Mox', 'Novamox', 'ಅಮಾಕ್ಸಿಸಿಲಿನ್', 'अमॉक्सिसिलिन', '500mg', '250mg', 'capsule', 'capsule', 85, 22, true],
  ['cetirizine', 'Cetirizine', 'Antihistamine', 'Cetzine', 'Okacet', 'ಸೆಟಿರಿಜಿನ್', 'सेटिरिज़िन', '10mg', '5mg', 'tablet', 'tablet', 20, 6, false],
  ['omeprazole', 'Omeprazole', 'Proton Pump Inhibitor', 'Omez', 'Ocid', 'ಒಮೆಪ್ರಜೋಲ್', 'ओमेप्राज़ोल', '20mg', '40mg', 'capsule', 'capsule', 56, 12, false],
  ['amlodipine', 'Amlodipine', 'Calcium Channel Blocker', 'Amlong', 'Stamlo', 'ಅಮ್ಲೋಡಿಪಿನ್', 'अम्लोडिपाइन', '5mg', '10mg', 'tablet', 'tablet', 32, 9, true],
  ['atorvastatin', 'Atorvastatin', 'Statin', 'Atorva', 'Lipvas', 'ಅಟೋರ್ವಾಸ್ಟಾಟಿನ್', 'एटोरवास्टेटिन', '10mg', '20mg', 'tablet', 'tablet', 68, 16, true],
  ['pantoprazole', 'Pantoprazole', 'PPI Antacid', 'Pan', 'Pantocid', 'ಪ್ಯಾಂಟೊಪ್ರಜೋಲ್', 'पैंटोप्राज़ोल', '40mg', '20mg', 'tablet', 'tablet', 145, 28, false],
  ['losartan', 'Losartan', 'ARB Antihypertensive', 'Losar', 'Repace', 'ಲೋಸಾರ್ಟನ್', 'लोसार्टन', '50mg', '25mg', 'tablet', 'tablet', 64, 15, true],
  ['telmisartan', 'Telmisartan', 'ARB Antihypertensive', 'Telma', 'Tazloc', 'ಟೆಲ್ಮಿಸಾರ್ಟನ್', 'टेल्मिसार्टन', '40mg', '80mg', 'tablet', 'tablet', 110, 24, true],
  ['glimepiride', 'Glimepiride', 'Sulfonylurea', 'Amaryl', 'Glimestar', 'ಗ್ಲಿಮೆಪಿರೈಡ್', 'ग्लिमेपिराइड', '2mg', '1mg', 'tablet', 'tablet', 95, 20, true],
  ['salbutamol', 'Salbutamol', 'Bronchodilator', 'Asthalin', 'Ventolin', 'ಅಸ್ತಲಿನ್', 'अस्थालिन', '100mcg', '200mcg', 'inhaler', 'inhaler', 145, 55, true],
  ['ors', 'Oral Rehydration Salts', 'Electrolyte', 'Electral', 'Walyte', 'ಓಆರ್‌ಎಸ್', 'ओआरएस', '21.8g', '4.3g', 'powder', 'powder', 22, 10, false],
  ['ibuprofen', 'Ibuprofen', 'NSAID Analgesic', 'Brufen', 'Ibugesic', 'ಬ್ರೂಫೆನ್', 'ब्रूफेन', '400mg', '200mg', 'tablet', 'tablet', 26, 8, false],
  ['cefixime', 'Cefixime', 'Cephalosporin Antibiotic', 'Taxim-O', 'Zifi', 'ಸೆಫಿಕ್ಸಿಮ್', 'सेफिक्साइम', '200mg', '100mg', 'tablet', 'tablet', 108, 34, true],
  ['ciprofloxacin', 'Ciprofloxacin', 'Fluoroquinolone', 'Ciplox', 'Cifran', 'ಸಿಪ್ರೋಫ್ಲೋಕ್ಸಾಸಿನ್', 'सिप्रोफ्लोक्सासिन', '500mg', '250mg', 'tablet', 'tablet', 45, 14, true],
  ['levocetirizine', 'Levocetirizine', 'Antihistamine', 'Levocet', 'Xyzal', 'ಲಿವೋಸೆಟಿರಿಜಿನ್', 'लेवोसेटिरिज़िन', '5mg', '2.5mg/5ml', 'tablet', 'syrup', 48, 12, false],
  ['montelukast_levo', 'Montelukast + Levocetirizine', 'Respiratory FDC', 'Montair LC', 'Telekast L', 'ಮಾಂಟೇರ್ ಎಲ್ಸಿ', 'मोंटेयर एलसी', '10mg+5mg', '4mg+2.5mg', 'tablet', 'tablet', 198, 42, true],
  ['ondansetron', 'Ondansetron', 'Antiemetic', 'Emeset', 'Vomikind', 'ಎಮೆಸೆಟ್', 'एमेसेट', '4mg', '8mg', 'tablet', 'tablet', 52, 14, true],
  ['ranitidine', 'Famotidine', 'H2 Blocker', 'Famocid', 'Topcid', 'ಫ್ಯಾಮೋಸಿಡ್', 'फैमोसिड', '20mg', '40mg', 'tablet', 'tablet', 18, 7, false],
  ['aspirin', 'Aspirin', 'Antiplatelet', 'Ecosprin', 'Loprin', 'ಇಕೋಸ್ಪ್ರಿನ್', 'इकोस्प्रिन', '75mg', '150mg', 'tablet', 'tablet', 12, 5, true],
  ['clopidogrel', 'Clopidogrel', 'Antiplatelet', 'Clopilet', 'Plavix', 'ಕ್ಲೋಪಿಲೆಟ್', 'क्लोपिलेट', '75mg', '150mg', 'tablet', 'tablet', 76, 18, true],
  ['rosuvastatin', 'Rosuvastatin', 'Statin', 'Rosuvas', 'Crestor', 'ರೋಸುವಾಸ್', 'रोसुवास', '10mg', '20mg', 'tablet', 'tablet', 155, 36, true],
  ['thyroxine', 'Levothyroxine', 'Thyroid Hormone', 'Thyronorm', 'Eltroxin', 'ಥೈರೋನಾರ್ಮ್', 'थायरोनॉर्म', '50mcg', '100mcg', 'tablet', 'tablet', 118, 44, true],
  ['albendazole', 'Albendazole', 'Anthelmintic', 'Zentel', 'Bandy', 'ಜ಼ೆಂಟೆಲ್', 'ज़ेंटेल', '400mg', '200mg/5ml', 'tablet', 'syrup', 14, 5, false],
  ['doxycycline', 'Doxycycline', 'Tetracycline Antibiotic', 'Doxt', 'Vibramycin', 'ಡಾಕ್ಸಿಸೈಕ್ಲಿನ್', 'डॉक्सीसाइक्लिन', '100mg', '50mg', 'capsule', 'capsule', 36, 11, true],
  ['vitd3', 'Cholecalciferol', 'Vitamin D3 Supplement', 'Uprise D3', 'D-Rise', 'ವಿಟಮಿನ್ ಡಿ3', 'विटामिन डी3', '60000IU', '2000IU', 'capsule', 'capsule', 120, 35, false],
  ['insulin', 'Insulin Glargine', 'Long-Acting Insulin', 'Lantus Demo', 'Basalog Demo', 'ಇನ್ಸುಲಿನ್', 'इंसुलिन', '100IU/ml', '100IU/ml', 'injection', 'injection', 495, 195, true]
];

async function seedDemo({ disconnect = true } = {}) {
  await resetDemoDb({ disconnect: false });
  const now = new Date();
  const pwdHash = hashPassword('password123');

  // 1. Create 4 synthetic demo facilities
  const facilities = [
    {
      id: 'fac-demo-retail',
      name: 'Demo Neighborhood Chemist (Jayanagar)',
      type: 'private_pharmacy',
      address: '9th Main, 4th Block, Jayanagar, Bengaluru 560011 (Demo)',
      latitude: 12.9298,
      longitude: 77.5838,
      location: { type: 'Point', coordinates: [77.5838, 12.9298] },
      phone: '+919900000001',
      opening_hours: makeHours(true),
      hours: { mon_sun: '24x7 Demo Store' },
      status: 'verified',
      reliability_score: 94,
      verified_at: now
    },
    {
      id: 'fac-demo-janaushadhi',
      name: 'Demo Jan Aushadhi Kendra (BTM)',
      type: 'jan_aushadhi',
      address: '7th Cross, BTM Layout, Bengaluru 560029 (Demo)',
      latitude: 12.9165,
      longitude: 77.6101,
      location: { type: 'Point', coordinates: [77.6101, 12.9165] },
      phone: '+919900000002',
      opening_hours: makeHours(false, '08:00', '23:30', false),
      hours: { mon_sat: '08:00 - 23:30' },
      status: 'verified',
      reliability_score: 97,
      verified_at: now
    },
    {
      id: 'fac-demo-phc',
      name: 'Demo PHC Public Dispensary',
      type: 'phc',
      address: 'Kalasipalya Main Road, Bengaluru 560002 (Demo)',
      latitude: 12.9634,
      longitude: 77.5752,
      location: { type: 'Point', coordinates: [77.5752, 12.9634] },
      phone: '+919900000003',
      opening_hours: makeHours(true),
      hours: { mon_sat: '09:00 - 17:00' },
      status: 'verified',
      reliability_score: 91,
      verified_at: now
    },
    {
      id: 'fac-demo-hospital',
      name: 'Demo 24/7 Hospital Pharmacy',
      type: 'govt_hospital',
      address: 'Malleshwaram, Bengaluru 560003 (Demo)',
      latitude: 12.9982,
      longitude: 77.5714,
      location: { type: 'Point', coordinates: [77.5714, 12.9982] },
      phone: '+919900000004',
      opening_hours: makeHours(true),
      hours: { mon_sun: '24 Hours' },
      status: 'verified',
      reliability_score: 88,
      verified_at: now
    }
  ];
  await Facility.insertMany(facilities);

  // 2. Demo staff & admin accounts
  const users = [
    {
      id: 'usr-demo-staff-1',
      username: 'staff',
      email: 'staff@demo.swasthya.local',
      password_hash: pwdHash,
      name: 'Demo Retail Pharmacist',
      role: 'staff',
      language: 'en'
    },
    {
      id: 'usr-demo-staff-2',
      username: 'janaushadhi',
      email: 'janaushadhi@demo.swasthya.local',
      password_hash: pwdHash,
      name: 'Demo Jan Aushadhi Pharmacist',
      role: 'staff',
      language: 'en'
    },
    ...(process.env.ADMIN_PASSWORD ? [{
      id: 'usr-demo-admin',
      username: (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase(),
      email: (process.env.ADMIN_EMAIL || 'admin@swasthya.gov.in').trim().toLowerCase(),
      password_hash: hashPassword(process.env.ADMIN_PASSWORD),
      name: 'Demo Admin Officer',
      role: 'admin',
      language: 'en'
    }] : [])
  ];
  await User.insertMany(users);
  await Facility.updateOne({ id: 'fac-demo-retail' }, { $set: { staff_members: [{ user_id: 'usr-demo-staff-1', staff_role: 'owner' }] } });
  await Facility.updateOne({ id: 'fac-demo-janaushadhi' }, { $set: { staff_members: [{ user_id: 'usr-demo-staff-2', staff_role: 'owner' }] } });

  // 3. Build 90 medicines + GenericGroups
  const groups = [];
  const medicines = [];

  for (const [slug, genericName, therapeuticClass, brandA, brandB, knAlias, hiAlias, strMain, strAlt, formMain, formAlt, priceBrand, priceGen, rx] of MOLECULE_CATALOG) {
    const grpId = `grp-demo-${slug}`;
    groups.push({ id: grpId, name: `${genericName} (${strMain})`, description: therapeuticClass });

    // Variant 1: Brand A (main strength/form)
    medicines.push({
      id: `med-demo-${slug}-a`,
      brand_name: `${brandA} ${strMain.replace(/\+/g, '/')}`,
      generic_name: genericName,
      composition: `${genericName} ${strMain}`,
      strength: strMain,
      form: formMain,
      is_generic: false,
      requires_prescription: rx,
      pack_size: formMain === 'tablet' || formMain === 'capsule' ? '10 units' : '1 pack',
      price: priceBrand,
      generic_group_id: grpId,
      aliases: [
        { alias: slug, language: 'en' },
        { alias: brandA.toLowerCase(), language: 'en' },
        { alias: `${brandA} ${strMain}`, language: 'en' },
        { alias: knAlias, language: 'kn' },
        { alias: hiAlias, language: 'hi' }
      ]
    });

    // Variant 2: Exact Jan Aushadhi generic equivalent matching Variant 1 (composition + strMain + formMain)
    medicines.push({
      id: `med-demo-${slug}-gen`,
      brand_name: `Jan Aushadhi ${genericName} ${strMain.replace(/\+/g, '/')}`,
      generic_name: genericName,
      composition: `${genericName} ${strMain}`,
      strength: strMain,
      form: formMain,
      is_generic: true,
      requires_prescription: rx,
      pack_size: formMain === 'tablet' || formMain === 'capsule' ? '10 units' : '1 pack',
      price: priceGen,
      generic_group_id: grpId,
      aliases: [{ alias: `${genericName} generic`, language: 'en' }]
    });

    // Variant 3: Alternate strength or alternate dosage form (Brand B)
    medicines.push({
      id: `med-demo-${slug}-b`,
      brand_name: `${brandB} ${strAlt.replace(/\+/g, '/')}`,
      generic_name: genericName,
      composition: `${genericName} ${strAlt}`,
      strength: strAlt,
      form: formAlt,
      is_generic: false,
      requires_prescription: rx,
      pack_size: formAlt === 'syrup' ? '60 ml' : '10 units',
      price: Math.max(5, Math.round(priceBrand * 0.75)),
      generic_group_id: grpId,
      aliases: [{ alias: brandB.toLowerCase(), language: 'en' }]
    });
  }

  await GenericGroup.insertMany(groups);
  await Medicine.insertMany(medicines);

  // 4. Generate ~350 inventory records across the 4 synthetic facilities (leaving last molecule unstocked for 'unknown')
  const inventories = [];
  let invCounter = 1;
  const hoursAgo = (h) => new Date(now.getTime() - h * 3600000);

  for (let mIdx = 0; mIdx < medicines.length; mIdx++) {
    const med = medicines[mIdx];
    // Skip inventories for last 3 medicines (Insulin variants) -> demonstrates 'unknown' availability
    if (med.id.startsWith('med-demo-insulin-')) continue;

    for (let fIdx = 0; fIdx < facilities.length; fIdx++) {
      const fac = facilities[fIdx];

      // Guarantee ~348 records (87 stocked meds * 4 facilities = 348 records) covering all edge states:
      let status = 'in_stock';
      let quantity = 40 + ((mIdx + fIdx) % 60);
      let reservedQty = 0;
      let ageHours = 2; // fresh
      let unitPrice = fac.type === 'phc' ? 0 : (fac.type === 'jan_aushadhi' ? Math.round((med.price || 20) * 0.5) : med.price);

      // Edge scenario 1: Last-unit conflict demo on Azithromycin / Paracetamol variant at hospital/retail
      if (med.id === 'med-demo-paracetamol-b' && fIdx === 0) {
        status = 'low';
        quantity = 1;
        reservedQty = 0;
        ageHours = 1;
      } else if (med.id === 'med-demo-azithromycin-a' && fIdx === 0) {
        // Out-of-stock branded Azithral at Retail to demo Generic Substitute jump to Jan Aushadhi
        status = 'out_of_stock';
        quantity = 0;
        ageHours = 1;
      } else if (med.id === 'med-demo-paracetamol-a' && fIdx === 0) {
        // Pre-reserved active demo hold (quantity 20, reserved 2)
        status = 'in_stock';
        quantity = 20;
        reservedQty = 2;
        ageHours = 1;
      } else if (fIdx === 2 && mIdx % 3 === 0) {
        // Aging (24-48h)
        ageHours = 30;
      } else if (fIdx === 3 && mIdx % 2 === 0) {
        // Stale (>48h)
        ageHours = 72;
      } else if ((mIdx + fIdx) % 9 === 0) {
        status = 'low';
        quantity = 8;
        ageHours = 3;
      } else if ((mIdx + fIdx) % 13 === 0) {
        status = 'out_of_stock';
        quantity = 0;
        ageHours = 4;
      }

      const vDate = hoursAgo(ageHours);
      inventories.push({
        id: `inv-demo-${invCounter++}`,
        facility_id: fac.id,
        medicine_id: med.id,
        status,
        quantity,
        reserved_quantity: reservedQty,
        unit_price: unitPrice,
        updated_by: 'usr-demo-staff-1',
        last_updated: vDate,
        last_verified_at: vDate,
        verification_method: 'seed',
        version: 1
      });
    }
  }

  await Inventory.insertMany(inventories);

  // 5. Demo reservation matching reserved_quantity = 2 on med-demo-paracetamol-a at fac-demo-retail
  const demoSecret = crypto.randomBytes(24).toString('hex');
  await Reservation.create({
    id: 'res-demo-822617',
    code: '822617',
    idempotency_key: 'demo-seed-hold-822617',
    access_secret_hash: hashAccessSecret(demoSecret),
    user_id: 'usr-demo-guest',
    patient_nickname: 'Ramesh (Demo)',
    facility_id: 'fac-demo-retail',
    medicine_id: 'med-demo-paracetamol-a',
    quantity: 2,
    status: 'confirmed',
    status_history: [
      { status: 'pending', at: now, by: 'system', reason: 'Demo seed hold' },
      { status: 'confirmed', at: now, by: 'system', reason: 'Auto-confirmed fresh stock' }
    ],
    hold_expires_at: new Date(now.getTime() + 4 * 3600000),
    created_at: now,
    confirmed_at: now
  });

  // 6. Demo Feedback, Report, SearchEvent, AuditLog
  await Feedback.create([
    { id: 'fb-demo-1', facility_id: 'fac-demo-retail', was_available: true, rating: 5, comment: 'Demo: Stock matched', created_at: now },
    { id: 'fb-demo-2', facility_id: 'fac-demo-retail', was_available: true, rating: 4, comment: 'Demo: Fast counter pickup', created_at: now },
    { id: 'fb-demo-3', facility_id: 'fac-demo-janaushadhi', was_available: true, rating: 5, comment: 'Demo: Huge savings on generics', created_at: now }
  ]);
  await Report.create({
    id: 'rep-demo-1',
    facility_id: 'fac-demo-hospital',
    medicine_id: 'med-demo-paracetamol-a',
    reason: 'Demo report: Shelf count needed refresh',
    status: 'open',
    created_at: now
  });
  await SearchEvent.insertMany([
    { id: 'se-demo-1', normalized_query: 'dolo 650', result_count: 8, is_symptom_intent: false, language: 'en', timestamp: now },
    { id: 'se-demo-2', normalized_query: 'azithromycin', result_count: 8, is_symptom_intent: false, language: 'en', timestamp: now },
    { id: 'se-demo-3', normalized_query: 'fever', result_count: 0, is_symptom_intent: true, language: 'en', timestamp: now }
  ]);
  await AuditLog.create({
    actor_id: 'usr-demo-admin',
    action: 'SEED_DEMO_DB',
    entity: 'system',
    entity_id: 'medicine_platform_demo',
    details: { facilities: facilities.length, medicines: medicines.length, inventories: inventories.length },
    created_at: now
  });

  const summary = {
    database: DEMO_URI,
    facilities: facilities.length,
    medicines: medicines.length,
    inventories: inventories.length,
    demoPickupCode: '822617'
  };
  console.log('✅ Demo seed completed:', summary);
  if (disconnect) {
    await mongoose.disconnect();
  }
  return summary;
}

if (require.main === module) {
  seedDemo({ disconnect: true })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[DEMO SEED] Failed:', err);
      process.exit(1);
    });
}

module.exports = { seedDemo };

