const db = require('./connection');

function seedDatabase() {
  console.log('--- Initializing database tables & schema ---');
  db.initSchema();

  console.log('--- Clearing old data ---');
  db.run('DELETE FROM audit_log;');
  db.run('DELETE FROM notifications;');
  db.run('DELETE FROM stock_alerts;');
  db.run('DELETE FROM reports;');
  db.run('DELETE FROM feedback;');
  db.run('DELETE FROM reservations;');
  db.run('DELETE FROM facility_services;');
  db.run('DELETE FROM services;');
  db.run('DELETE FROM inventory_history;');
  db.run('DELETE FROM inventory;');
  db.run('DELETE FROM medicine_aliases;');
  db.run('DELETE FROM medicines;');
  db.run('DELETE FROM generic_groups;');
  db.run('DELETE FROM facility_staff;');
  db.run('DELETE FROM facilities;');
  db.run('DELETE FROM otp_attempts;');
  db.run('DELETE FROM users;');

  console.log('--- Seeding Users ---');
  const users = [
    { id: 'usr-patient-1', phone: '+919876543210', name: 'Ramesh Kumar', role: 'patient', language: 'en', created_at: new Date().toISOString() },
    { id: 'usr-patient-2', phone: '+919876543211', name: 'Anitha Gowda', role: 'patient', language: 'kn', created_at: new Date().toISOString() },
    { id: 'usr-staff-1', phone: '+919845012345', name: 'Dr. Preeti Sharma (Pharmacist)', role: 'staff', language: 'en', created_at: new Date().toISOString() },
    { id: 'usr-staff-2', phone: '+919845067890', name: 'Kiran Rao (Jan Aushadhi In-charge)', role: 'staff', language: 'en', created_at: new Date().toISOString() },
    { id: 'usr-admin-1', phone: '+919800011122', name: 'Suresh Hegde (Health Dept Admin)', role: 'admin', language: 'en', created_at: new Date().toISOString() }
  ];

  for (const u of users) {
    db.run('INSERT INTO users (id, phone, name, role, language, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [u.id, u.phone, u.name, u.role, u.language, u.created_at]);
  }

  console.log('--- Seeding Facilities ---');
  const facilities = [
    {
      id: 'fac-phc-jayanagar',
      name: 'Primary Health Centre (PHC) Jayanagar',
      type: 'phc',
      address: '28th Cross, 4th Block Jayanagar, Bengaluru 560011',
      latitude: 12.9298,
      longitude: 77.5838,
      phone: '+918022441122',
      hours: JSON.stringify({
        mon: '08:00 - 16:30', tue: '08:00 - 16:30', wed: '08:00 - 16:30',
        thu: '08:00 - 16:30', fri: '08:00 - 16:30', sat: '08:00 - 13:00', sun: 'Closed'
      }),
      status: 'verified',
      reliability_score: 94.5,
      verified_at: new Date(Date.now() - 30 * 86400000).toISOString()
    },
    {
      id: 'fac-jan-aushadhi-btm',
      name: 'Pradhan Mantri Jan Aushadhi Kendra - BTM Layout',
      type: 'jan_aushadhi',
      address: 'Shop 4, 16th Main, 2nd Stage BTM Layout, Bengaluru 560076',
      latitude: 12.9166,
      longitude: 77.6101,
      phone: '+918026781290',
      hours: JSON.stringify({
        mon: '09:00 - 21:00', tue: '09:00 - 21:00', wed: '09:00 - 21:00',
        thu: '09:00 - 21:00', fri: '09:00 - 21:00', sat: '09:00 - 21:00', sun: '10:00 - 14:00'
      }),
      status: 'verified',
      reliability_score: 96.0,
      verified_at: new Date(Date.now() - 45 * 86400000).toISOString()
    },
    {
      id: 'fac-victoria-hospital',
      name: 'Victoria Government Hospital & Trauma Care Centre',
      type: 'govt_hospital',
      address: 'Fort Road, Near City Market, Kalasipalya, Bengaluru 560002',
      latitude: 12.9625,
      longitude: 77.5752,
      phone: '+918026701150',
      hours: JSON.stringify({
        mon: '24 Hours', tue: '24 Hours', wed: '24 Hours',
        thu: '24 Hours', fri: '24 Hours', sat: '24 Hours', sun: '24 Hours'
      }),
      status: 'verified',
      reliability_score: 92.0,
      verified_at: new Date(Date.now() - 60 * 86400000).toISOString()
    },
    {
      id: 'fac-kc-general',
      name: 'K.C. General Government Hospital',
      type: 'govt_hospital',
      address: '5th Cross, Malleshwaram, Bengaluru 560003',
      latitude: 13.0033,
      longitude: 77.5701,
      phone: '+918023341771',
      hours: JSON.stringify({
        mon: '24 Hours', tue: '24 Hours', wed: '24 Hours',
        thu: '24 Hours', fri: '24 Hours', sat: '24 Hours', sun: '24 Hours'
      }),
      status: 'verified',
      reliability_score: 89.5,
      verified_at: new Date(Date.now() - 40 * 86400000).toISOString()
    },
    {
      id: 'fac-chc-yelahanka',
      name: 'Community Health Centre (CHC) Yelahanka',
      type: 'chc',
      address: 'Major Sandeep Unnikrishnan Rd, Yelahanka Satellite Town, Bengaluru 560064',
      latitude: 13.1007,
      longitude: 77.5963,
      phone: '+918028560033',
      hours: JSON.stringify({
        mon: '08:00 - 18:00', tue: '08:00 - 18:00', wed: '08:00 - 18:00',
        thu: '08:00 - 18:00', fri: '08:00 - 18:00', sat: '08:00 - 14:00', sun: 'Closed'
      }),
      status: 'verified',
      reliability_score: 84.0,
      verified_at: new Date(Date.now() - 20 * 86400000).toISOString()
    },
    {
      id: 'fac-apollo-pharmacy-jp',
      name: 'Apollo Pharmacy - JP Nagar 2nd Phase',
      type: 'private_pharmacy',
      address: '15th Cross, 24th Main Rd, JP Nagar 2nd Phase, Bengaluru 560078',
      latitude: 12.9120,
      longitude: 77.5900,
      phone: '+918026593456',
      hours: JSON.stringify({
        mon: '24 Hours', tue: '24 Hours', wed: '24 Hours',
        thu: '24 Hours', fri: '24 Hours', sat: '24 Hours', sun: '24 Hours'
      }),
      status: 'verified',
      reliability_score: 91.0,
      verified_at: new Date(Date.now() - 15 * 86400000).toISOString()
    },
    {
      id: 'fac-anand-diagnostic',
      name: 'Anand Diagnostic Centre & Ultrasound Lab',
      type: 'diagnostic_center',
      address: '11th Main, 4th Block East, Jayanagar, Bengaluru 560011',
      latitude: 12.9340,
      longitude: 77.5850,
      phone: '+918022448899',
      hours: JSON.stringify({
        mon: '07:00 - 20:00', tue: '07:00 - 20:00', wed: '07:00 - 20:00',
        thu: '07:00 - 20:00', fri: '07:00 - 20:00', sat: '07:00 - 20:00', sun: '07:00 - 13:00'
      }),
      status: 'verified',
      reliability_score: 97.0,
      verified_at: new Date(Date.now() - 50 * 86400000).toISOString()
    },
    {
      id: 'fac-padmanabhanagar-subcenter',
      name: 'Urban Health Sub-centre Padmanabhanagar',
      type: 'phc',
      address: 'Carmel School Rd, Padmanabhanagar, Bengaluru 560070',
      latitude: 12.9180,
      longitude: 77.5580,
      phone: '+918026691122',
      hours: JSON.stringify({
        mon: '09:00 - 16:00', tue: '09:00 - 16:00', wed: '09:00 - 16:00',
        thu: '09:00 - 16:00', fri: '09:00 - 16:00', sat: '09:00 - 13:00', sun: 'Closed'
      }),
      status: 'pending', // Pending verification for admin testing
      reliability_score: 75.0,
      verified_at: null
    }
  ];

  for (const f of facilities) {
    db.run(
      'INSERT INTO facilities (id, name, type, address, latitude, longitude, phone, hours, status, reliability_score, verified_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [f.id, f.name, f.type, f.address, f.latitude, f.longitude, f.phone, f.hours, f.status, f.reliability_score, f.verified_at]
    );
  }

  console.log('--- Seeding Staff Mapping ---');
  db.run('INSERT INTO facility_staff (user_id, facility_id, staff_role) VALUES (?, ?, ?)',
    ['usr-staff-1', 'fac-phc-jayanagar', 'owner']);
  db.run('INSERT INTO facility_staff (user_id, facility_id, staff_role) VALUES (?, ?, ?)',
    ['usr-staff-2', 'fac-jan-aushadhi-btm', 'owner']);

  console.log('--- Seeding Generic Groups ---');
  const genericGroups = [
    { id: 'grp-paracetamol-500', name: 'Paracetamol 500mg', description: 'Analgesic and antipyretic for mild to moderate pain and fever' },
    { id: 'grp-paracetamol-650', name: 'Paracetamol 650mg', description: 'High-strength antipyretic and analgesic for fever and pain' },
    { id: 'grp-azithromycin-500', name: 'Azithromycin 500mg', description: 'Macrolide antibiotic for respiratory and bacterial infections' },
    { id: 'grp-metformin-500', name: 'Metformin 500mg', description: 'Oral biguanide anti-hyperglycemic for Type 2 Diabetes' },
    { id: 'grp-amox-clav-625', name: 'Amoxicillin 500mg + Clavulanic Acid 125mg', description: 'Broad-spectrum beta-lactamase inhibitor antibiotic' },
    { id: 'grp-pantoprazole-40', name: 'Pantoprazole 40mg', description: 'Proton pump inhibitor for GERD and gastric hyperacidity' },
    { id: 'grp-cetirizine-10', name: 'Cetirizine 10mg', description: 'Second-generation antihistamine for allergies and rhinitis' },
    { id: 'grp-insulin-mixtard', name: 'Biphasic Isophane Insulin 100 IU/ml', description: 'Injectable insulin for diabetes mellitus glycemic control' },
    { id: 'grp-salbutamol-inhaler', name: 'Salbutamol 100mcg Inhaler', description: 'Short-acting beta-2 agonist bronchodilator for asthma and COPD' }
  ];

  for (const g of genericGroups) {
    db.run('INSERT INTO generic_groups (id, name, description) VALUES (?, ?, ?)',
      [g.id, g.name, g.description]);
  }

  console.log('--- Seeding Medicines Master List ---');
  const medicines = [
    { id: 'med-dolo-650', brand_name: 'Dolo 650', generic_name: 'Paracetamol', composition: 'Paracetamol IP 650mg', strength: '650mg', form: 'tablet', generic_group_id: 'grp-paracetamol-650' },
    { id: 'med-calpol-650', brand_name: 'Calpol 650', generic_name: 'Paracetamol', composition: 'Paracetamol IP 650mg', strength: '650mg', form: 'tablet', generic_group_id: 'grp-paracetamol-650' },
    { id: 'med-jan-para-650', brand_name: 'Jan Aushadhi Paracetamol 650', generic_name: 'Paracetamol', composition: 'Paracetamol IP 650mg', strength: '650mg', form: 'tablet', generic_group_id: 'grp-paracetamol-650' },

    { id: 'med-calpol-500', brand_name: 'Calpol 500', generic_name: 'Paracetamol', composition: 'Paracetamol IP 500mg', strength: '500mg', form: 'tablet', generic_group_id: 'grp-paracetamol-500' },
    { id: 'med-crocin-500', brand_name: 'Crocin Advance', generic_name: 'Paracetamol', composition: 'Fast Release Paracetamol IP 500mg', strength: '500mg', form: 'tablet', generic_group_id: 'grp-paracetamol-500' },
    { id: 'med-jan-para-500', brand_name: 'Jan Aushadhi Paracetamol 500', generic_name: 'Paracetamol', composition: 'Paracetamol IP 500mg', strength: '500mg', form: 'tablet', generic_group_id: 'grp-paracetamol-500' },

    { id: 'med-azee-500', brand_name: 'Azee 500', generic_name: 'Azithromycin', composition: 'Azithromycin Dihydrate IP 500mg', strength: '500mg', form: 'tablet', generic_group_id: 'grp-azithromycin-500' },
    { id: 'med-zithromax-500', brand_name: 'Zithromax 500', generic_name: 'Azithromycin', composition: 'Azithromycin 500mg', strength: '500mg', form: 'tablet', generic_group_id: 'grp-azithromycin-500' },
    { id: 'med-jan-azee-500', brand_name: 'Jan Aushadhi Azithromycin 500', generic_name: 'Azithromycin', composition: 'Azithromycin IP 500mg', strength: '500mg', form: 'tablet', generic_group_id: 'grp-azithromycin-500' },

    { id: 'med-glycomet-500', brand_name: 'Glycomet 500', generic_name: 'Metformin Hydrochloride', composition: 'Metformin Hydrochloride IP 500mg', strength: '500mg', form: 'tablet', generic_group_id: 'grp-metformin-500' },
    { id: 'med-jan-metformin-500', brand_name: 'Jan Aushadhi Metformin 500', generic_name: 'Metformin Hydrochloride', composition: 'Metformin HCl IP 500mg', strength: '500mg', form: 'tablet', generic_group_id: 'grp-metformin-500' },

    { id: 'med-augmentin-625', brand_name: 'Augmentin 625 Duo', generic_name: 'Amoxicillin and Potassium Clavulanate', composition: 'Amoxicillin 500mg + Clavulanic Acid 125mg', strength: '625mg', form: 'tablet', generic_group_id: 'grp-amox-clav-625' },
    { id: 'med-moxikind-625', brand_name: 'Moxikind-CV 625', generic_name: 'Amoxicillin and Potassium Clavulanate', composition: 'Amoxicillin 500mg + Potassium Clavulanate 125mg', strength: '625mg', form: 'tablet', generic_group_id: 'grp-amox-clav-625' },

    { id: 'med-pan-40', brand_name: 'Pan 40', generic_name: 'Pantoprazole', composition: 'Pantoprazole Sodium Gastro-resistant IP 40mg', strength: '40mg', form: 'tablet', generic_group_id: 'grp-pantoprazole-40' },
    { id: 'med-pantocid-40', brand_name: 'Pantocid 40', generic_name: 'Pantoprazole', composition: 'Pantoprazole Sodium IP 40mg', strength: '40mg', form: 'tablet', generic_group_id: 'grp-pantoprazole-40' },

    { id: 'med-cetzine-10', brand_name: 'Cetzine 10', generic_name: 'Cetirizine Hydrochloride', composition: 'Cetirizine Dihydrochloride IP 10mg', strength: '10mg', form: 'tablet', generic_group_id: 'grp-cetirizine-10' },
    { id: 'med-asthalin-inhaler', brand_name: 'Asthalin Inhaler', generic_name: 'Salbutamol Inhalation CFC-Free', composition: 'Salbutamol 100mcg per actuation (200 doses)', strength: '100mcg', form: 'inhaler', generic_group_id: 'grp-salbutamol-inhaler' },
    { id: 'med-human-mixtard', brand_name: 'Human Mixtard 30/70', generic_name: 'Biphasic Isophane Insulin', composition: 'Human Insulin IP 100 IU/ml (30% soluble, 70% isophane)', strength: '100 IU/ml', form: 'injection', generic_group_id: 'grp-insulin-mixtard' }
  ];

  for (const m of medicines) {
    db.run(
      'INSERT INTO medicines (id, brand_name, generic_name, composition, strength, form, generic_group_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [m.id, m.brand_name, m.generic_name, m.composition, m.strength, m.form, m.generic_group_id]
    );
  }

  console.log('--- Seeding Multilingual Medicine Aliases ---');
  const aliases = [
    { id: 'ali-1', medicine_id: 'med-dolo-650', alias: 'Dolo', language: 'en' },
    { id: 'ali-2', medicine_id: 'med-dolo-650', alias: 'ಡೋಲೋ 650', language: 'kn' },
    { id: 'ali-3', medicine_id: 'med-dolo-650', alias: 'डोलो 650', language: 'hi' },
    { id: 'ali-4', medicine_id: 'med-dolo-650', alias: 'Fever tablet', language: 'en' },
    { id: 'ali-5', medicine_id: 'med-dolo-650', alias: 'ಜ್ವರದ ಮಾತ್ರೆ', language: 'kn' },
    { id: 'ali-6', medicine_id: 'med-dolo-650', alias: 'बुखार की गोली', language: 'hi' },

    { id: 'ali-7', medicine_id: 'med-calpol-500', alias: 'Calpol', language: 'en' },
    { id: 'ali-8', medicine_id: 'med-calpol-500', alias: 'ಕ್ಯಾಲ್ಪಾಲ್', language: 'kn' },
    { id: 'ali-9', medicine_id: 'med-calpol-500', alias: 'कैलपोल', language: 'hi' },

    { id: 'ali-10', medicine_id: 'med-glycomet-500', alias: 'Sugar tablet', language: 'en' },
    { id: 'ali-11', medicine_id: 'med-glycomet-500', alias: 'ಸಕ್ಕರೆ ಕಾಯಿಲೆ ಮಾತ್ರೆ', language: 'kn' },
    { id: 'ali-12', medicine_id: 'med-glycomet-500', alias: 'शुगर की दवा', language: 'hi' },
    { id: 'ali-13', medicine_id: 'med-glycomet-500', alias: 'Diabetes medicine', language: 'en' },

    { id: 'ali-14', medicine_id: 'med-pan-40', alias: 'Gas tablet', language: 'en' },
    { id: 'ali-15', medicine_id: 'med-pan-40', alias: 'ಗ್ಯಾಸ್ಟ್ರಿಕ್ ಮಾತ್ರೆ', language: 'kn' },
    { id: 'ali-16', medicine_id: 'med-pan-40', alias: 'गैस की दवा', language: 'hi' },
    { id: 'ali-17', medicine_id: 'med-pan-40', alias: 'Acidity tablet', language: 'en' },

    { id: 'ali-18', medicine_id: 'med-asthalin-inhaler', alias: 'Asthma pump', language: 'en' },
    { id: 'ali-19', medicine_id: 'med-asthalin-inhaler', alias: 'ಉಬ್ಬಸದ ಪಂಪ್', language: 'kn' },
    { id: 'ali-20', medicine_id: 'med-asthalin-inhaler', alias: 'दमा का इनहेलर', language: 'hi' },

    { id: 'ali-21', medicine_id: 'med-human-mixtard', alias: 'Insulin injection', language: 'en' },
    { id: 'ali-22', medicine_id: 'med-human-mixtard', alias: 'ಇನ್ಸುಲಿನ್ ಇಂಜೆಕ್ಷನ್', language: 'kn' }
  ];

  for (const a of aliases) {
    db.run('INSERT INTO medicine_aliases (id, medicine_id, alias, language) VALUES (?, ?, ?, ?)',
      [a.id, a.medicine_id, a.alias, a.language]);
  }

  console.log('--- Seeding Diagnostic Services ---');
  const services = [
    { id: 'srv-cbc', name: 'Complete Blood Count (CBC)', category: 'Blood Pathology' },
    { id: 'srv-chest-xray', name: 'Digital Chest X-Ray (PA View)', category: 'Radiology' },
    { id: 'srv-ecg', name: '12-Lead Electrocardiogram (ECG)', category: 'Cardiology' },
    { id: 'srv-fbs', name: 'Fasting Blood Sugar (FBS) & HbA1c', category: 'Biochemistry' },
    { id: 'srv-lipid', name: 'Complete Lipid Profile (Cholesterol)', category: 'Biochemistry' },
    { id: 'srv-ultrasound', name: 'Ultrasound Abdomen & Pelvis (USG)', category: 'Radiology' },
    { id: 'srv-dengue', name: 'Dengue NS1 Antigen & IgM Rapid Test', category: 'Microbiology' }
  ];

  for (const s of services) {
    db.run('INSERT INTO services (id, name, category) VALUES (?, ?, ?)',
      [s.id, s.name, s.category]);
  }

  console.log('--- Seeding Facility Services Mapping ---');
  const facilityServices = [
    // PHC Jayanagar offers CBC, ECG, FBS free/govt subsidized
    { facility_id: 'fac-phc-jayanagar', service_id: 'srv-cbc', available: 1, price: 0, last_updated: new Date(Date.now() - 3600000).toISOString() },
    { facility_id: 'fac-phc-jayanagar', service_id: 'srv-ecg', available: 1, price: 0, last_updated: new Date(Date.now() - 3600000).toISOString() },
    { facility_id: 'fac-phc-jayanagar', service_id: 'srv-fbs', available: 1, price: 0, last_updated: new Date(Date.now() - 3600000).toISOString() },
    { facility_id: 'fac-phc-jayanagar', service_id: 'srv-dengue', available: 1, price: 0, last_updated: new Date(Date.now() - 3600000).toISOString() },

    // Victoria Hospital has all tertiary facilities
    { facility_id: 'fac-victoria-hospital', service_id: 'srv-cbc', available: 1, price: 0, last_updated: new Date(Date.now() - 7200000).toISOString() },
    { facility_id: 'fac-victoria-hospital', service_id: 'srv-chest-xray', available: 1, price: 50, last_updated: new Date(Date.now() - 7200000).toISOString() },
    { facility_id: 'fac-victoria-hospital', service_id: 'srv-ecg', available: 1, price: 30, last_updated: new Date(Date.now() - 7200000).toISOString() },
    { facility_id: 'fac-victoria-hospital', service_id: 'srv-ultrasound', available: 1, price: 150, last_updated: new Date(Date.now() - 7200000).toISOString() },

    // Anand Diagnostic Centre
    { facility_id: 'fac-anand-diagnostic', service_id: 'srv-cbc', available: 1, price: 350, last_updated: new Date(Date.now() - 1800000).toISOString() },
    { facility_id: 'fac-anand-diagnostic', service_id: 'srv-chest-xray', available: 1, price: 450, last_updated: new Date(Date.now() - 1800000).toISOString() },
    { facility_id: 'fac-anand-diagnostic', service_id: 'srv-ultrasound', available: 1, price: 1100, last_updated: new Date(Date.now() - 1800000).toISOString() },
    { facility_id: 'fac-anand-diagnostic', service_id: 'srv-lipid', available: 1, price: 600, last_updated: new Date(Date.now() - 1800000).toISOString() }
  ];

  for (const fs of facilityServices) {
    db.run('INSERT INTO facility_services (facility_id, service_id, available, price, last_updated) VALUES (?, ?, ?, ?, ?)',
      [fs.facility_id, fs.service_id, fs.available, fs.price, fs.last_updated]);
  }

  console.log('--- Seeding Inventory with Multi-Tier Freshness ---');
  const now = Date.now();
  const twoHoursAgo = new Date(now - 2 * 3600000).toISOString(); // FRESH (<12h)
  const fiveHoursAgo = new Date(now - 5 * 3600000).toISOString(); // FRESH (<12h)
  const twentySixHoursAgo = new Date(now - 26 * 3600000).toISOString(); // AGING (12-48h)
  const sixtyHoursAgo = new Date(now - 60 * 3600000).toISOString(); // STALE (>48h)

  const inventoryItems = [
    // PHC Jayanagar: Fresh stock
    { id: 'inv-1', facility_id: 'fac-phc-jayanagar', medicine_id: 'med-dolo-650', status: 'in_stock', quantity: 180, reserved: 2, updated_by: 'usr-staff-1', last_updated: twoHoursAgo },
    { id: 'inv-2', facility_id: 'fac-phc-jayanagar', medicine_id: 'med-calpol-500', status: 'low', quantity: 12, reserved: 0, updated_by: 'usr-staff-1', last_updated: twoHoursAgo },
    { id: 'inv-3', facility_id: 'fac-phc-jayanagar', medicine_id: 'med-azee-500', status: 'out_of_stock', quantity: 0, reserved: 0, updated_by: 'usr-staff-1', last_updated: fiveHoursAgo },
    { id: 'inv-4', facility_id: 'fac-phc-jayanagar', medicine_id: 'med-glycomet-500', status: 'in_stock', quantity: 340, reserved: 5, updated_by: 'usr-staff-1', last_updated: twoHoursAgo },
    { id: 'inv-5', facility_id: 'fac-phc-jayanagar', medicine_id: 'med-cetzine-10', status: 'in_stock', quantity: 150, reserved: 0, updated_by: 'usr-staff-1', last_updated: twoHoursAgo },
    { id: 'inv-6', facility_id: 'fac-phc-jayanagar', medicine_id: 'med-pan-40', status: 'in_stock', quantity: 95, reserved: 1, updated_by: 'usr-staff-1', last_updated: twoHoursAgo },

    // Jan Aushadhi BTM: High generic stock, very fresh
    { id: 'inv-7', facility_id: 'fac-jan-aushadhi-btm', medicine_id: 'med-jan-para-650', status: 'in_stock', quantity: 500, reserved: 4, updated_by: 'usr-staff-2', last_updated: twoHoursAgo },
    { id: 'inv-8', facility_id: 'fac-jan-aushadhi-btm', medicine_id: 'med-jan-para-500', status: 'in_stock', quantity: 450, reserved: 0, updated_by: 'usr-staff-2', last_updated: twoHoursAgo },
    { id: 'inv-9', facility_id: 'fac-jan-aushadhi-btm', medicine_id: 'med-jan-azee-500', status: 'in_stock', quantity: 120, reserved: 1, updated_by: 'usr-staff-2', last_updated: twoHoursAgo },
    { id: 'inv-10', facility_id: 'fac-jan-aushadhi-btm', medicine_id: 'med-jan-metformin-500', status: 'in_stock', quantity: 600, reserved: 0, updated_by: 'usr-staff-2', last_updated: twoHoursAgo },
    { id: 'inv-11', facility_id: 'fac-jan-aushadhi-btm', medicine_id: 'med-asthalin-inhaler', status: 'in_stock', quantity: 35, reserved: 0, updated_by: 'usr-staff-2', last_updated: twoHoursAgo },
    { id: 'inv-12', facility_id: 'fac-jan-aushadhi-btm', medicine_id: 'med-pantocid-40', status: 'in_stock', quantity: 200, reserved: 0, updated_by: 'usr-staff-2', last_updated: twoHoursAgo },

    // Victoria Hospital: High-volume, Aging stock (updated 26h ago)
    { id: 'inv-13', facility_id: 'fac-victoria-hospital', medicine_id: 'med-dolo-650', status: 'in_stock', quantity: 1200, reserved: 10, updated_by: null, last_updated: twentySixHoursAgo },
    { id: 'inv-14', facility_id: 'fac-victoria-hospital', medicine_id: 'med-azee-500', status: 'in_stock', quantity: 450, reserved: 2, updated_by: null, last_updated: twentySixHoursAgo },
    { id: 'inv-15', facility_id: 'fac-victoria-hospital', medicine_id: 'med-human-mixtard', status: 'in_stock', quantity: 80, reserved: 0, updated_by: null, last_updated: twentySixHoursAgo },
    { id: 'inv-16', facility_id: 'fac-victoria-hospital', medicine_id: 'med-augmentin-625', status: 'low', quantity: 15, reserved: 0, updated_by: null, last_updated: twentySixHoursAgo },

    // KC General Hospital: Stale stock (updated 60h ago) to test Stale badge & warnings
    { id: 'inv-17', facility_id: 'fac-kc-general', medicine_id: 'med-dolo-650', status: 'in_stock', quantity: 80, reserved: 0, updated_by: null, last_updated: sixtyHoursAgo },
    { id: 'inv-18', facility_id: 'fac-kc-general', medicine_id: 'med-pan-40', status: 'in_stock', quantity: 50, reserved: 0, updated_by: null, last_updated: sixtyHoursAgo },

    // Apollo Pharmacy JP Nagar: Private pharmacy with brand stock
    { id: 'inv-19', facility_id: 'fac-apollo-pharmacy-jp', medicine_id: 'med-dolo-650', status: 'in_stock', quantity: 85, reserved: 0, updated_by: null, last_updated: fiveHoursAgo },
    { id: 'inv-20', facility_id: 'fac-apollo-pharmacy-jp', medicine_id: 'med-crocin-500', status: 'in_stock', quantity: 45, reserved: 0, updated_by: null, last_updated: fiveHoursAgo },
    { id: 'inv-21', facility_id: 'fac-apollo-pharmacy-jp', medicine_id: 'med-augmentin-625', status: 'in_stock', quantity: 30, reserved: 0, updated_by: null, last_updated: fiveHoursAgo },
    { id: 'inv-22', facility_id: 'fac-apollo-pharmacy-jp', medicine_id: 'med-asthalin-inhaler', status: 'in_stock', quantity: 20, reserved: 0, updated_by: null, last_updated: fiveHoursAgo }
  ];

  for (const item of inventoryItems) {
    db.run(
      'INSERT INTO inventory (id, facility_id, medicine_id, status, quantity, reserved_quantity, updated_by, last_updated) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [item.id, item.facility_id, item.medicine_id, item.status, item.quantity, item.reserved, item.updated_by, item.last_updated]
    );
    // Write history
    db.run(
      'INSERT INTO inventory_history (inventory_id, old_status, new_status, changed_by, source, changed_at) VALUES (?, ?, ?, ?, ?, ?)',
      [item.id, null, item.status, item.updated_by, 'dashboard', item.last_updated]
    );
  }

  console.log('--- Seeding Reservations ---');
  const reservations = [
    {
      id: 'res-101',
      code: 'MED-7824',
      user_id: 'usr-patient-1',
      facility_id: 'fac-phc-jayanagar',
      medicine_id: 'med-dolo-650',
      quantity: 2,
      status: 'confirmed',
      hold_expires_at: new Date(Date.now() + 3.5 * 3600000).toISOString(),
      created_at: new Date(Date.now() - 30 * 60000).toISOString(),
      confirmed_at: new Date(Date.now() - 15 * 60000).toISOString()
    },
    {
      id: 'res-102',
      code: 'MED-3915',
      user_id: 'usr-patient-1',
      facility_id: 'fac-jan-aushadhi-btm',
      medicine_id: 'med-jan-azee-500',
      quantity: 1,
      status: 'pending',
      hold_expires_at: new Date(Date.now() + 3.8 * 3600000).toISOString(),
      created_at: new Date(Date.now() - 10 * 60000).toISOString(),
      confirmed_at: null
    }
  ];

  for (const r of reservations) {
    db.run(
      'INSERT INTO reservations (id, code, user_id, facility_id, medicine_id, quantity, status, hold_expires_at, created_at, confirmed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [r.id, r.code, r.user_id, r.facility_id, r.medicine_id, r.quantity, r.status, r.hold_expires_at, r.created_at, r.confirmed_at]
    );
  }

  console.log('--- Seeding Feedback & Trust Loop ---');
  const feedbacks = [
    { id: 'fb-1', user_id: 'usr-patient-1', facility_id: 'fac-phc-jayanagar', was_available: 1, rating: 5, comment: 'Stock was accurately updated. Got medicines in 5 mins.', created_at: new Date(Date.now() - 86400000).toISOString() },
    { id: 'fb-2', user_id: 'usr-patient-2', facility_id: 'fac-jan-aushadhi-btm', was_available: 1, rating: 5, comment: 'Very cheap generics, exactly as shown in app!', created_at: new Date(Date.now() - 48 * 3600000).toISOString() }
  ];

  for (const f of feedbacks) {
    db.run('INSERT INTO feedback (id, user_id, facility_id, was_available, rating, comment, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [f.id, f.user_id, f.facility_id, f.was_available, f.rating, f.comment, f.created_at]);
  }

  console.log('--- Seeding Stock Alerts ---');
  db.run(
    'INSERT INTO stock_alerts (id, user_id, medicine_id, facility_id, active, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    ['alt-1', 'usr-patient-1', 'med-azee-500', 'fac-phc-jayanagar', 1, new Date().toISOString()]
  );

  console.log('--- Seeding Notifications ---');
  db.run(
    'INSERT INTO notifications (id, user_id, type, channel, payload, status, sent_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [
      'notif-1',
      'usr-patient-1',
      'RESERVATION_CONFIRMED',
      'sms',
      JSON.stringify({
        title: 'Reservation Confirmed',
        message: 'Your hold for Dolo 650 at PHC Jayanagar is confirmed! Pickup Code: MED-7824. Valid for 4 hours.',
        code: 'MED-7824'
      }),
      'sent',
      new Date().toISOString()
    ]
  );

  console.log('--- Database seeding completed successfully! ---');
}

if (require.main === module) {
  seedDatabase();
}

module.exports = seedDatabase;
