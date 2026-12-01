const {
  User, Facility, Medicine, Inventory, Service,
  FacilityService, GenericGroup, Reservation, Feedback,
  Report, StockAlert, AuditLog, connectDB
} = require('./mongo');
const crypto = require('crypto');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

async function seed() {
  await connectDB();
  console.log('--- Cleaning Existing Database Collections ---');
  await Promise.all([
    User.deleteMany({}),
    Facility.deleteMany({}),
    Medicine.deleteMany({}),
    Inventory.deleteMany({}),
    Service.deleteMany({}),
    FacilityService.deleteMany({}),
    GenericGroup.deleteMany({}),
    Reservation.deleteMany({}),
    Feedback.deleteMany({}),
    Report.deleteMany({}),
    StockAlert.deleteMany({}),
    AuditLog.deleteMany({})
  ]);

  const defaultPwdHash = hashPassword('password123');
  const now = new Date();

  console.log('--- Seeding Generic Groups ---');
  const genericGroups = [
    { id: 'grp-paracetamol-650', name: 'Paracetamol 650mg', salt_composition: 'Paracetamol 650mg', therapeutic_class: 'Analgesic & Antipyretic' },
    { id: 'grp-azithromycin-500', name: 'Azithromycin 500mg', salt_composition: 'Azithromycin 500mg', therapeutic_class: 'Macrolide Antibiotic' },
    { id: 'grp-metformin-500', name: 'Metformin 500mg', salt_composition: 'Metformin Hydrochloride 500mg', therapeutic_class: 'Anti-Diabetic' },
    { id: 'grp-amoxicillin-500', name: 'Amoxicillin 500mg', salt_composition: 'Amoxicillin Trihydrate 500mg', therapeutic_class: 'Penicillin Antibiotic' },
    { id: 'grp-cetirizine-10', name: 'Cetirizine 10mg', salt_composition: 'Cetirizine Dihydrochloride 10mg', therapeutic_class: 'Anti-Histaminic / Allergy' },
    { id: 'grp-omeprazole-20', name: 'Omeprazole 20mg', salt_composition: 'Omeprazole 20mg', therapeutic_class: 'Proton Pump Inhibitor (Antacid)' },
    { id: 'grp-amlodipine-5', name: 'Amlodipine 5mg', salt_composition: 'Amlodipine Besylate 5mg', therapeutic_class: 'Anti-Hypertensive (BP)' },
    { id: 'grp-ors', name: 'Oral Rehydration Salts (ORS)', salt_composition: 'Sodium Chloride + Potassium Chloride + Dextrose', therapeutic_class: 'Electrolyte Replenisher' },
    { id: 'grp-salbutamol', name: 'Salbutamol Inhaler 100mcg', salt_composition: 'Levosalbutamol / Salbutamol', therapeutic_class: 'Bronchodilator (Asthma)' }
  ];
  await GenericGroup.insertMany(genericGroups);

  console.log('--- Seeding Real Healthcare Medicines with Vernacular & Symptoms ---');
  const medicines = [
    // 1. Paracetamol / Fever / Pain Group
    {
      id: 'med-dolo-650',
      brand_name: 'Dolo 650',
      generic_name: 'Paracetamol',
      composition: 'Paracetamol 650mg',
      strength: '650mg',
      form: 'tablet',
      is_generic: false,
      generic_group_id: 'grp-paracetamol-650',
      price: 32.00,
      manufacturer: 'Micro Labs',
      aliases: [
        { alias: 'dolo', language: 'en' },
        { alias: 'dolo 650', language: 'en' },
        { alias: 'dolo 650mg', language: 'en' },
        { alias: 'fever', language: 'en' },
        { alias: 'fever tablet', language: 'en' },
        { alias: 'headache', language: 'en' },
        { alias: 'body pain', language: 'en' },
        { alias: 'paracetamol', language: 'en' },
        { alias: 'à²œà³à²µà²°à²¦ à²®à²¾à²¤à³à²°à³†', language: 'kn' },
        { alias: 'à²¡à³‹à²²à³‹ à³¬à³«à³¦', language: 'kn' },
        { alias: 'à²¤à²²à³†à²¨à³‹à²µà³', language: 'kn' },
        { alias: 'à²¬à³à²–à²¾à²°à³ à²•à²¿ à²¦à²µà²¾', language: 'hi' },
        { alias: 'à¤¡à¥‹à¤²à¥‹ 650', language: 'hi' },
        { alias: 'à¤¬à¥à¤–à¤¾à¤°', language: 'hi' },
        { alias: 'ಜ್ವರದ ಮಾತ್ರೆ', language: 'kn' },
        { alias: 'बुखार की दवा', language: 'hi' }
      ]
    },
    {
      id: 'med-jan-paracetamol-650',
      brand_name: 'Jan Aushadhi Paracetamol 650',
      generic_name: 'Paracetamol',
      composition: 'Paracetamol 650mg',
      strength: '650mg',
      form: 'tablet',
      is_generic: true,
      generic_group_id: 'grp-paracetamol-650',
      price: 10.00,
      manufacturer: 'PMBJP (Pradhan Mantri Jan Aushadhi)',
      aliases: [
        { alias: 'jan aushadhi dolo', language: 'en' },
        { alias: 'jan aushadhi paracetamol', language: 'en' },
        { alias: 'pmbjp paracetamol', language: 'en' },
        { alias: 'à²œà²¨à³Œà²·à²§à²¿ à²ªà³à²¯à²¾à²°à²¸à²¿à²Ÿà²®à²¾à²²à³', language: 'kn' },
        { alias: 'à²œà²¨à³Œà²·à²§à²¿ à²œà³à²µà²°à²¦ à²®à²¾à²¤à³à²°à³†', language: 'kn' },
        { alias: 'à¤œà¤¨ à¤”à¤·à¤§à¤¿ à¤ªà¥ˆà¤°à¤¾à¤¸à¤¿à¤Ÿà¤¾à¤®à¥‹à¤²', language: 'hi' }
      ]
    },
    {
      id: 'med-calpol-650',
      brand_name: 'Calpol 650',
      generic_name: 'Paracetamol',
      composition: 'Paracetamol 650mg',
      strength: '650mg',
      form: 'tablet',
      is_generic: false,
      generic_group_id: 'grp-paracetamol-650',
      price: 34.00,
      manufacturer: 'GlaxoSmithKline (GSK)',
      aliases: [
        { alias: 'calpol', language: 'en' },
        { alias: 'calpol 650', language: 'en' },
        { alias: 'à²•à³à²¯à²¾à²²à³à²ªà²¾à²²à³', language: 'kn' }
      ]
    },

    // 2. Azithromycin / Antibiotic Group
    {
      id: 'med-azithral-500',
      brand_name: 'Azithral 500',
      generic_name: 'Azithromycin',
      composition: 'Azithromycin 500mg',
      strength: '500mg',
      form: 'tablet',
      is_generic: false,
      generic_group_id: 'grp-azithromycin-500',
      price: 125.00,
      manufacturer: 'Alembic Pharmaceuticals',
      aliases: [
        { alias: 'azithral', language: 'en' },
        { alias: 'azithromycin', language: 'en' },
        { alias: 'antibiotic', language: 'en' },
        { alias: 'throat infection', language: 'en' },
        { alias: 'à²†à³à²¯à²‚à²Ÿà²¿à²¬à²¯à³‹à²Ÿà²¿à²•à³', language: 'kn' },
        { alias: 'à²—à²‚à²Ÿà²²à³ à²¨à³‹à²µà³', language: 'kn' }
      ]
    },
    {
      id: 'med-jan-azithromycin-500',
      brand_name: 'Jan Aushadhi Azithromycin 500',
      generic_name: 'Azithromycin',
      composition: 'Azithromycin 500mg',
      strength: '500mg',
      form: 'tablet',
      is_generic: true,
      generic_group_id: 'grp-azithromycin-500',
      price: 38.00,
      manufacturer: 'PMBJP (Pradhan Mantri Jan Aushadhi)',
      aliases: [
        { alias: 'jan aushadhi azithral', language: 'en' },
        { alias: 'jan aushadhi azithromycin', language: 'en' },
        { alias: 'à²œà²¨à³Œà²·à²§à²¿ à²…à²œà²¿à²¤à³à²°à³Šà²®à³ˆà²¸à²¿à²¨à³', language: 'kn' },
        { alias: 'à²œà²¨à³Œà²·à²§à²¿ à²†à³à²¯à²‚à²Ÿà²¿à²¬à²¯à³‹à²Ÿà²¿à²•à³', language: 'kn' }
      ]
    },

    // 3. Metformin / Diabetes Group
    {
      id: 'med-glycomet-500',
      brand_name: 'Glycomet 500',
      generic_name: 'Metformin Hydrochloride',
      composition: 'Metformin 500mg',
      strength: '500mg',
      form: 'tablet',
      is_generic: false,
      generic_group_id: 'grp-metformin-500',
      price: 24.00,
      manufacturer: 'USV Pvt Ltd',
      aliases: [
        { alias: 'glycomet', language: 'en' },
        { alias: 'metformin', language: 'en' },
        { alias: 'diabetes', language: 'en' },
        { alias: 'sugar', language: 'en' },
        { alias: 'blood sugar', language: 'en' },
        { alias: 'à²¸à²•à³à²•à²°à³† à²•à²¾à²¯à²¿à²²à³† à²®à²¾à²¤à³à²°à³†', language: 'kn' },
        { alias: 'à²¡à²¯à²¾à²¬à²¿à²Ÿà²¿à²¸à³', language: 'kn' },
        { alias: 'à¤¶à¥à¤—à¤° à¤•à¥€ à¤¦à¤µà¤¾', language: 'hi' },
        { alias: 'à¤®à¤§à¥à¤®à¥‡à¤¹', language: 'hi' }
      ]
    },
    {
      id: 'med-jan-metformin-500',
      brand_name: 'Jan Aushadhi Metformin 500',
      generic_name: 'Metformin Hydrochloride',
      composition: 'Metformin 500mg',
      strength: '500mg',
      form: 'tablet',
      is_generic: true,
      generic_group_id: 'grp-metformin-500',
      price: 7.50,
      manufacturer: 'PMBJP',
      aliases: [
        { alias: 'jan aushadhi metformin', language: 'en' },
        { alias: 'à²œà²¨à³Œà²·à²§à²¿ à²®à³†à²Ÿà³â€Œà²«à²¾à²°à³à²®à²¿à²¨à³', language: 'kn' },
        { alias: 'à²œà²¨à³Œà²·à²§à²¿ à²¸à²•à³à²•à²°à³† à²®à²¾à²¤à³à²°à³†', language: 'kn' }
      ]
    },

    // 4. Amoxicillin / Penicillin Group
    {
      id: 'med-mox-500',
      brand_name: 'Mox 500',
      generic_name: 'Amoxicillin',
      composition: 'Amoxicillin 500mg',
      strength: '500mg',
      form: 'capsule',
      is_generic: false,
      is_generic: false,
      generic_group_id: 'grp-amoxicillin-500',
      price: 92.00,
      manufacturer: 'Sun Pharma',
      aliases: [
        { alias: 'mox', language: 'en' },
        { alias: 'amoxicillin', language: 'en' },
        { alias: 'mox 500', language: 'en' },
        { alias: 'infection capsule', language: 'en' },
        { alias: 'à²…à²®à³‹à²•à³à²¸à²¿à²¸à²¿à²²à²¿à²¨à³', language: 'kn' }
      ]
    },
    // 5. Cetirizine / Allergy / Cold Group
    {
      id: 'med-jan-amoxicillin-500',
      brand_name: 'Jan Aushadhi Amoxicillin 500',
      generic_name: 'Amoxicillin',
      composition: 'Amoxicillin 500mg',
      strength: '500mg',
      form: 'capsule',
      is_generic: true,
      generic_group_id: 'grp-amoxicillin-500',
      price: 28.00,
      manufacturer: 'PMBJP',
      aliases: [
        { alias: 'jan aushadhi mox', language: 'en' },
        { alias: 'jan aushadhi amoxicillin', language: 'en' }
      ]
    },

    // 5. Cetirizine / Allergy / Cold Group
    {
      id: 'med-cetzine-10',
      brand_name: 'Cetzine 10',
      generic_name: 'Cetirizine',
      composition: 'Cetirizine 10mg',
      strength: '10mg',
      form: 'tablet',
      is_generic: false,
      is_generic: false,
      generic_group_id: 'grp-cetirizine-10',
      price: 22.00,
      manufacturer: 'Dr. Reddy Laboratories',
      aliases: [
        { alias: 'cetzine', language: 'en' },
        { alias: 'cetirizine', language: 'en' },
        { alias: 'cold', language: 'en' },
        { alias: 'cough', language: 'en' },
        { alias: 'allergy', language: 'en' },
        { alias: 'sneezing', language: 'en' },
        { alias: 'running nose', language: 'en' },
        { alias: 'à²…à²²à²°à³à²œà²¿ à²®à²¾à²¤à³à²°à³†', language: 'kn' },
        { alias: 'à²¨à³†à²—à²¡à²¿ à²®à²¾à²¤à³à²°à³†', language: 'kn' },
        { alias: 'à¤à¤²à¤°à¥à¤œà¥€ à¤•à¥€ à¤¦à¤µà¤¾', language: 'hi' },
        { alias: 'à¤¸à¤°à¥à¤¦à¥€ à¤œà¥à¤•à¤¾à¤®', language: 'hi' }
      ]
    },
    {
      id: 'med-jan-cetirizine-10',
      brand_name: 'Jan Aushadhi Cetirizine 10',
      generic_name: 'Cetirizine',
      composition: 'Cetirizine 10mg',
      strength: '10mg',
      form: 'tablet',
      is_generic: true,
      generic_group_id: 'grp-cetirizine-10',
      price: 5.50,
      manufacturer: 'PMBJP',
      aliases: [
        { alias: 'jan aushadhi cetzine', language: 'en' },
        { alias: 'jan aushadhi cold', language: 'en' },
        { alias: 'à²œà²¨à³Œà²·à²§à²¿ à²¨à³†à²—à²¡à²¿ à²®à²¾à²¤à³à²°à³†', language: 'kn' }
      ]
    },

    // 6. Omeprazole / Acidity / Gas Group
    {
      id: 'med-jan-cetirizine-10',
      brand_name: 'Jan Aushadhi Cetirizine 10',
      generic_name: 'Cetirizine',
      composition: 'Cetirizine 10mg',
      strength: '10mg',
      form: 'tablet',
      is_generic: true,
      generic_group_id: 'grp-cetirizine-10',
      price: 5.50,
      manufacturer: 'PMBJP',
      aliases: [
        { alias: 'jan aushadhi cetzine', language: 'en' },
        { alias: 'jan aushadhi cold', language: 'en' },
        { alias: 'à²œà²¨à³Œà²·à²§à²¿ à²¨à³†à²—à²¡à²¿ à²®à²¾à²¤à³à²°à³†', language: 'kn' }
      ]
    },

    // 6. Omeprazole / Acidity / Gas Group
    {
      id: 'med-omez-20',
      brand_name: 'Omez 20',
      generic_name: 'Omeprazole',
      composition: 'Omeprazole 20mg',
      strength: '20mg',
      form: 'capsule',
      is_generic: false,
      is_generic: false,
      generic_group_id: 'grp-omeprazole-20',
      price: 58.00,
      manufacturer: 'Dr. Reddy Laboratories',
      aliases: [
        { alias: 'omez', language: 'en' },
        { alias: 'omeprazole', language: 'en' },
        { alias: 'acidity', language: 'en' },
        { alias: 'gas', language: 'en' },
        { alias: 'gastric', language: 'en' },
        { alias: 'heartburn', language: 'en' },
        { alias: 'stomach pain', language: 'en' },
        { alias: 'à²…à²¸à²¿à²¡à²¿à²Ÿà²¿ à²•à³à²¯à²¾à²ªà³à²¸à³à²²à³', language: 'kn' },
        { alias: 'à²—à³à²¯à²¾à²¸à³à²Ÿà³à²°à²¿à²•à³', language: 'kn' },
        { alias: 'à²¹à³Šà²Ÿà³à²Ÿà³† à²¨à³‹à²µà³', language: 'kn' },
        { alias: 'à¤—à¥ˆà¤¸ à¤•à¥€ à¤¦à¤µà¤¾', language: 'hi' },
        { alias: 'à¤à¤¸à¤¿à¤¡à¤¿à¤Ÿà¥€', language: 'hi' }
      ]
    },
    {
      id: 'med-jan-omeprazole-20',
      brand_name: 'Jan Aushadhi Omeprazole 20',
      generic_name: 'Omeprazole',
      composition: 'Omeprazole 20mg',
      strength: '20mg',
      form: 'capsule',
      is_generic: true,
      generic_group_id: 'grp-omeprazole-20',
      price: 14.00,
      manufacturer: 'PMBJP',
      aliases: [
        { alias: 'jan aushadhi omez', language: 'en' },
        { alias: 'jan aushadhi gas', language: 'en' },
        { alias: 'à²œà²¨à³Œà²·à²§à²¿ à²…à²¸à²¿à²¡à²¿à²Ÿà²¿', language: 'kn' }
      ]
    },

    // 7. Amlodipine / Blood Pressure (BP) Group
    {
      id: 'med-amlong-5',
      brand_name: 'Amlong 5',
      generic_name: 'Amlodipine',
      composition: 'Amlodipine Besylate 5mg',
      strength: '5mg',
      form: 'tablet',
      is_generic: false,
      generic_group_id: 'grp-amlodipine-5',
      price: 36.00,
      manufacturer: 'Micro Labs',
      aliases: [
        { alias: 'amlong', language: 'en' },
        { alias: 'amlodipine', language: 'en' },
        { alias: 'bp', language: 'en' },
        { alias: 'blood pressure', language: 'en' },
        { alias: 'hypertension', language: 'en' },
        { alias: 'à²¹à³ˆ à²¬à²¿à²ªà²¿ à²®à²¾à²¤à³à²°à³†', language: 'kn' },
        { alias: 'à²°à²•à³à²¤à²¦à³Šà²¤à³à²¤à²¡', language: 'kn' },
        { alias: 'à¤¬à¥€à¤ªà¥€ à¤•à¥€ à¤¦à¤µà¤¾', language: 'hi' },
        { alias: 'à¤¬à¥à¤²à¤¡ à¤ªà¥à¤°à¥‡à¤¶à¤°', language: 'hi' }
      ]
    },
    {
      id: 'med-jan-amlodipine-5',
      brand_name: 'Jan Aushadhi Amlodipine 5',
      generic_name: 'Amlodipine',
      composition: 'Amlodipine 5mg',
      strength: '5mg',
      form: 'tablet',
      is_generic: true,
      generic_group_id: 'grp-amlodipine-5',
      price: 8.00,
      manufacturer: 'PMBJP',
      aliases: [
        { alias: 'jan aushadhi amlong', language: 'en' },
        { alias: 'à²œà²¨à³Œà²·à²§à²¿ à²¬à²¿à²ªà²¿ à²®à²¾à²¤à³à²°à³†', language: 'kn' }
      ]
    },

    // 8. ORS / Dehydration Group
    {
      id: 'med-ors-electral',
      brand_name: 'Electral ORS Powder',
      generic_name: 'Oral Rehydration Salts',
      composition: 'WHO Formula ORS',
      strength: '21.8g Sachet',
      form: 'other',
      is_generic: false,
      generic_group_id: 'grp-ors',
      price: 22.00,
      manufacturer: 'FDC Limited',
      aliases: [
        { alias: 'electral', language: 'en' },
        { alias: 'ors', language: 'en' },
        { alias: 'dehydration', language: 'en' },
        { alias: 'diarrhea', language: 'en' },
        { alias: 'vomiting', language: 'en' },
        { alias: 'loose motion', language: 'en' },
        { alias: 'à²“à²†à²°à³â€Œà²Žà²¸à³ à²ªà³Œà²¡à²°à³', language: 'kn' },
        { alias: 'à²“à²†à²°à³â€Œà²Žà²¸à³', language: 'kn' },
        { alias: 'à¤“à¤†à¤°à¤à¤¸', language: 'hi' }
      ]
    },

    // 9. Asthalin / Asthma Inhaler
    {
      id: 'med-asthalin-inhaler',
      brand_name: 'Asthalin Inhaler',
      generic_name: 'Salbutamol',
      composition: 'Salbutamol 100mcg (200 MDI Doses)',
      strength: '100mcg',
      form: 'inhaler',
      is_generic: false,
      generic_group_id: 'grp-salbutamol',
      price: 165.00,
      manufacturer: 'Cipla Limited',
      aliases: [
        { alias: 'asthalin', language: 'en' },
        { alias: 'inhaler', language: 'en' },
        { alias: 'asthma', language: 'en' },
        { alias: 'breathing problem', language: 'en' },
        { alias: 'salbutamol', language: 'en' },
        { alias: 'à²‰à²¸à²¿à²°à²¾à²Ÿà²¦ à²‡à²¨à³à²¹à³‡à²²à²°à³', language: 'kn' },
        { alias: 'à²¦à²®à³à²®à³', language: 'kn' },
        { alias: 'à¤…à¤¸à¥à¤¥à¤®à¤¾ à¤‡à¤¨à¤¹à¥‡à¤²à¤°', language: 'hi' }
      ]
    },
    {
      id: 'med-jan-omeprazole-20',
      brand_name: 'Jan Aushadhi Omeprazole 20',
      generic_name: 'Omeprazole',
      composition: 'Omeprazole 20mg',
      strength: '20mg',
      form: 'capsule',
      is_generic: true,
      generic_group_id: 'grp-omeprazole-20',
      price: 14.00,
      manufacturer: 'PMBJP',
      aliases: [
        { alias: 'jan aushadhi omez', language: 'en' },
        { alias: 'jan aushadhi gas', language: 'en' },
        { alias: 'à²œà²¨à³Œà²·à²§à²¿ à²…à²¸à²¿à²¡à²¿à²Ÿà²¿', language: 'kn' }
      ]
    },

    // 7. Amlodipine / Blood Pressure (BP) Group
    {
      id: 'med-amlong-5',
      brand_name: 'Amlong 5',
      generic_name: 'Amlodipine',
      composition: 'Amlodipine Besylate 5mg',
      strength: '5mg',
      form: 'tablet',
      is_generic: false,
      generic_group_id: 'grp-amlodipine-5',
      price: 36.00,
      manufacturer: 'Micro Labs',
      aliases: [
        { alias: 'amlong', language: 'en' },
        { alias: 'amlodipine', language: 'en' },
        { alias: 'bp', language: 'en' },
        { alias: 'blood pressure', language: 'en' },
        { alias: 'hypertension', language: 'en' },
        { alias: 'à²¹à³ˆ à²¬à²¿à²ªà²¿ à²®à²¾à²¤à³à²°à³†', language: 'kn' },
        { alias: 'à²°à²•à³à²¤à²¦à³Šà²¤à³à²¤à²¡', language: 'kn' },
        { alias: 'à¤¬à¥€à¤ªà¥€ à¤•à¥€ à¤¦à¤µà¤¾', language: 'hi' },
        { alias: 'à¤¬à¥à¤²à¤¡ à¤ªà¥à¤°à¥‡à¤¶à¤°', language: 'hi' }
      ]
    },
    {
      id: 'med-jan-amlodipine-5',
      brand_name: 'Jan Aushadhi Amlodipine 5',
      generic_name: 'Amlodipine',
      composition: 'Amlodipine 5mg',
      strength: '5mg',
      form: 'tablet',
      is_generic: true,
      generic_group_id: 'grp-amlodipine-5',
      price: 8.00,
      manufacturer: 'PMBJP',
      aliases: [
        { alias: 'jan aushadhi amlong', language: 'en' },
        { alias: 'à²œà²¨à³Œà²·à²§à²¿ à²¬à²¿à²ªà²¿ à²®à²¾à²¤à³à²°à³†', language: 'kn' }
      ]
    },

    // 8. ORS / Dehydration Group
    {
      id: 'med-ors-electral',
      brand_name: 'Electral ORS Powder',
      generic_name: 'Oral Rehydration Salts',
      composition: 'WHO Formula ORS',
      strength: '21.8g Sachet',
      form: 'other',
      is_generic: false,
      generic_group_id: 'grp-ors',
      price: 22.00,
      manufacturer: 'FDC Limited',
      aliases: [
        { alias: 'electral', language: 'en' },
        { alias: 'ors', language: 'en' },
        { alias: 'dehydration', language: 'en' },
        { alias: 'diarrhea', language: 'en' },
        { alias: 'vomiting', language: 'en' },
        { alias: 'loose motion', language: 'en' },
        { alias: 'à²“à²†à²°à³â€Œà²Žà²¸à³ à²ªà³Œà²¡à²°à³', language: 'kn' },
        { alias: 'à²“à²†à²°à³â€Œà²Žà²¸à³', language: 'kn' },
        { alias: 'à¤“à¤†à¤°à¤à¤¸', language: 'hi' }
      ]
    },

    // 9. Asthalin / Asthma Inhaler
    {
      id: 'med-asthalin-inhaler',
      brand_name: 'Asthalin Inhaler',
      generic_name: 'Salbutamol',
      composition: 'Salbutamol 100mcg (200 MDI Doses)',
      strength: '100mcg',
      form: 'inhaler',
      is_generic: false,
      generic_group_id: 'grp-salbutamol',
      price: 165.00,
      manufacturer: 'Cipla Limited',
      aliases: [
        { alias: 'asthalin', language: 'en' },
        { alias: 'inhaler', language: 'en' },
        { alias: 'asthma', language: 'en' },
        { alias: 'breathing problem', language: 'en' },
        { alias: 'salbutamol', language: 'en' },
        { alias: 'à²‰à²¸à²¿à²°à²¾à²Ÿà²¦ à²‡à²¨à³à²¹à³‡à²²à²°à³', language: 'kn' },
        { alias: 'à²¦à²®à³à²®à³', language: 'kn' },
        { alias: 'à¤…à¤¸à¥à¤¥à¤®à¤¾ à¤‡à¤¨à¤¹à¥‡à¤²à¤°', language: 'hi' }
      ]
    }
  ];
  const uniqueMedicines = [...new Map(medicines.map(medicine => [medicine.id, medicine])).values()];
  await Medicine.insertMany(uniqueMedicines);

  console.log('--- Seeding 6 Distinct Verified Facilities ---');
  const facilities = [
    {
      id: 'fac-city-chemist-jayanagar',
      name: 'Sri Balaji Chemist & Druggist',
      type: 'private_pharmacy',
      address: '9th Main Rd, 4th Block, Jayanagar, Bengaluru 560011',
      latitude: 12.9298,
      longitude: 77.5838,
      location: { type: 'Point', coordinates: [77.5838, 12.9298] },
      phone: '+919845012345',
      hours: { mon_sat: '08:00 - 22:00', sun: '09:00 - 14:00' },
      status: 'verified',
      reliability_score: 96,
      created_at: now
    },
    {
      id: 'fac-jan-aushadhi-btm',
      name: 'Pradhan Mantri Jan Aushadhi Kendra (BTM)',
      type: 'jan_aushadhi',
      address: '7th Cross, 1st Stage, BTM Layout, Bengaluru 560029',
      latitude: 12.9165,
      longitude: 77.6101,
      location: { type: 'Point', coordinates: [77.6101, 12.9165] },
      phone: '+919845098765',
      hours: { mon_sat: '09:00 - 20:30', sun: 'Closed' },
      status: 'verified',
      reliability_score: 98,
      created_at: now
    },
    {
      id: 'fac-phc-dispensary',
      name: 'Government PHC Medical Dispensary',
      type: 'phc',
      address: 'Kalasipalya Main Road, Bengaluru 560002',
      latitude: 12.9634,
      longitude: 77.5752,
      location: { type: 'Point', coordinates: [77.5752, 12.9634] },
      phone: '+918026701122',
      hours: { mon_sat: '09:00 - 16:30', sun: 'Emergency only' },
      status: 'verified',
      reliability_score: 94,
      created_at: now
    },
    {
      id: 'fac-lifeline-247',
      name: 'LifeLine 24/7 Medical & Emergency Pharmacy',
      type: 'govt_hospital',
      address: '5th Cross Rd, Malleshwaram, Bengaluru 560003',
      latitude: 12.9982,
      longitude: 77.5714,
      location: { type: 'Point', coordinates: [77.5714, 12.9982] },
      phone: '+918023345566',
      hours: { mon_sun: '24 Hours (Round-the-Clock)' },
      status: 'verified',
      reliability_score: 99,
      created_at: now
    },
    {
      id: 'fac-1793131262074-bnsg',
      name: 'Sri Omkara Pharmacy (RVCE Gnana Bharathi)',
      type: 'private_pharmacy',
      address: 'Sri Omkara Pharmacy, Mutharayana Nagar, Gnana Bharathi, Bengaluru 560056',
      latitude: 12.9492666,
      longitude: 77.5063543,
      location: { type: 'Point', coordinates: [77.5063543, 12.9492666] },
      phone: '+919886012345',
      hours: { mon_sat: '08:30 - 22:30', sun: '09:00 - 20:00' },
      status: 'verified',
      reliability_score: 97,
      created_at: now
    },
    {
      id: 'fac-1793161494858-6a1g',
      name: 'RV Campus Medical Store',
      type: 'private_pharmacy',
      address: 'Mysore Road, Opp RV College of Engineering, Bengaluru 560059',
      latitude: 12.949502,
      longitude: 77.517093,
      location: { type: 'Point', coordinates: [77.517093, 12.949502] },
      phone: '+919900011223',
      hours: { mon_sat: '08:00 - 22:00', sun: '09:00 - 18:00' },
      status: 'verified',
      reliability_score: 95,
      created_at: now
    }
  ];
  await Facility.insertMany(facilities);

  console.log('--- Seeding Platform Users & Staff Credentials ---');
  const users = [
    {
      id: 'usr-admin-1',
      username: 'admin',
      email: 'admin@swasthya.gov.in',
      password_hash: defaultPwdHash,
      name: 'Karnataka Health Directorate Admin',
      phone: '+919800011122',
      role: 'admin',
      language: 'en'
    },
    {
      id: 'usr-admin-bgouri',
      username: 'bgouri556',
      email: 'bgouri556@gmail.com',
      password_hash: defaultPwdHash,
      name: 'Babu Gouri (Admin)',
      phone: '+919800011133',
      role: 'admin',
      language: 'en'
    },
    {
      id: 'usr-staff-balaji',
      username: 'staff',
      email: 'staff@pharmacy.in',
      password_hash: defaultPwdHash,
      name: 'Ravi Sharma (Sri Balaji Chemist)',
      phone: '+919845012345',
      role: 'staff',
      facility_id: 'fac-city-chemist-jayanagar',
      language: 'en'
    },
    {
      id: 'usr-staff-omkara',
      username: 'omkara',
      email: 'omkara@rvce.in',
      password_hash: defaultPwdHash,
      name: 'Manjunath (Sri Omkara Pharmacy)',
      phone: '+919886012345',
      role: 'staff',
      facility_id: 'fac-1793131262074-bnsg',
      language: 'en'
    },
    {
      id: 'usr-staff-janaushadhi',
      username: 'janaushadhi',
      email: 'janaushadhi@gov.in',
      password_hash: defaultPwdHash,
      name: 'Kiran Kumar (Jan Aushadhi Kendra BTM)',
      phone: '+919845098765',
      role: 'staff',
      facility_id: 'fac-jan-aushadhi-btm',
      language: 'en'
    },
    {
      id: 'usr-patient-1',
      username: 'patient',
      email: 'patient@citizen.in',
      password_hash: defaultPwdHash,
      name: 'Ramesh Kumar (Citizen)',
      phone: '+919876543210',
      role: 'patient',
      language: 'kn'
    }
  ];
  await User.insertMany(users);

  // Link staff to facility staff_members array
  await Facility.updateOne({ id: 'fac-city-chemist-jayanagar' }, { $set: { staff_members: [{ user_id: 'usr-staff-balaji', staff_role: 'owner' }] } });
  await Facility.updateOne({ id: 'fac-1793131262074-bnsg' }, { $set: { staff_members: [{ user_id: 'usr-staff-omkara', staff_role: 'owner' }] } });
  await Facility.updateOne({ id: 'fac-jan-aushadhi-btm' }, { $set: { staff_members: [{ user_id: 'usr-staff-janaushadhi', staff_role: 'owner' }] } });

  console.log('--- Seeding Comprehensive Live Inventories (100% Fresh Timestamps) ---');
  let invCounter = 1;
  const inventories = [];

  // Helper to add inventory
  function addInv(facId, medId, status, qty) {
    inventories.push({
      id: `inv-${invCounter++}`,
      facility_id: facId,
      medicine_id: medId,
      status: status,
      quantity: qty,
      reserved_quantity: 0,
      updated_by: 'usr-staff-balaji',
      last_updated: now
    });
  }

  // 1. Sri Balaji Chemist (Retail Chemist)
  addInv('fac-city-chemist-jayanagar', 'med-dolo-650', 'in_stock', 150);
  addInv('fac-city-chemist-jayanagar', 'med-calpol-650', 'in_stock', 80);
  addInv('fac-city-chemist-jayanagar', 'med-azithral-500', 'in_stock', 45);
  addInv('fac-city-chemist-jayanagar', 'med-glycomet-500', 'in_stock', 90);
  addInv('fac-city-chemist-jayanagar', 'med-mox-500', 'in_stock', 60);
  addInv('fac-city-chemist-jayanagar', 'med-cetzine-10', 'in_stock', 110);
  addInv('fac-city-chemist-jayanagar', 'med-omez-20', 'in_stock', 75);
  addInv('fac-city-chemist-jayanagar', 'med-amlong-5', 'in_stock', 85);
  addInv('fac-city-chemist-jayanagar', 'med-ors-electral', 'in_stock', 200);
  addInv('fac-city-chemist-jayanagar', 'med-asthalin-inhaler', 'low', 8);

  // 2. Sri Omkara Pharmacy (RVCE Campus / Gnana Bharathi)
  addInv('fac-1793131262074-bnsg', 'med-dolo-650', 'in_stock', 120);
  addInv('fac-1793131262074-bnsg', 'med-calpol-650', 'in_stock', 60);
  addInv('fac-1793131262074-bnsg', 'med-azithral-500', 'in_stock', 30);
  addInv('fac-1793131262074-bnsg', 'med-glycomet-500', 'in_stock', 80);
  addInv('fac-1793131262074-bnsg', 'med-mox-500', 'in_stock', 40);
  addInv('fac-1793131262074-bnsg', 'med-cetzine-10', 'in_stock', 95);
  addInv('fac-1793131262074-bnsg', 'med-omez-20', 'in_stock', 60);
  addInv('fac-1793131262074-bnsg', 'med-amlong-5', 'in_stock', 50);
  addInv('fac-1793131262074-bnsg', 'med-ors-electral', 'in_stock', 150);
  addInv('fac-1793131262074-bnsg', 'med-asthalin-inhaler', 'in_stock', 15);

  // 3. Pradhan Mantri Jan Aushadhi Kendra (Affordable Generic Center)
  addInv('fac-jan-aushadhi-btm', 'med-jan-paracetamol-650', 'in_stock', 400);
  addInv('fac-jan-aushadhi-btm', 'med-jan-azithromycin-500', 'in_stock', 250);
  addInv('fac-jan-aushadhi-btm', 'med-jan-metformin-500', 'in_stock', 300);
  addInv('fac-jan-aushadhi-btm', 'med-jan-amoxicillin-500', 'in_stock', 200);
  addInv('fac-jan-aushadhi-btm', 'med-jan-cetirizine-10', 'in_stock', 350);
  addInv('fac-jan-aushadhi-btm', 'med-jan-omeprazole-20', 'in_stock', 280);
  addInv('fac-jan-aushadhi-btm', 'med-jan-amlodipine-5', 'in_stock', 320);
  addInv('fac-jan-aushadhi-btm', 'med-ors-electral', 'in_stock', 500);

  // 4. Government PHC Dispensary (Free Public Supply)
  addInv('fac-phc-dispensary', 'med-dolo-650', 'in_stock', 250);
  addInv('fac-phc-dispensary', 'med-jan-paracetamol-650', 'in_stock', 500);
  addInv('fac-phc-dispensary', 'med-jan-metformin-500', 'in_stock', 300);
  addInv('fac-phc-dispensary', 'med-jan-amoxicillin-500', 'in_stock', 180);
  addInv('fac-phc-dispensary', 'med-jan-cetirizine-10', 'in_stock', 400);
  addInv('fac-phc-dispensary', 'med-jan-omeprazole-20', 'in_stock', 250);
  addInv('fac-phc-dispensary', 'med-jan-amlodipine-5', 'in_stock', 300);
  addInv('fac-phc-dispensary', 'med-ors-electral', 'in_stock', 600);

  // 5. LifeLine 24/7 Medical Shop (Emergency Store)
  addInv('fac-lifeline-247', 'med-dolo-650', 'in_stock', 300);
  addInv('fac-lifeline-247', 'med-azithral-500', 'in_stock', 100);
  addInv('fac-lifeline-247', 'med-mox-500', 'in_stock', 90);
  addInv('fac-lifeline-247', 'med-cetzine-10', 'in_stock', 150);
  addInv('fac-lifeline-247', 'med-omez-20', 'in_stock', 120);
  addInv('fac-lifeline-247', 'med-asthalin-inhaler', 'in_stock', 25);
  addInv('fac-lifeline-247', 'med-ors-electral', 'in_stock', 250);

  // 6. RV Campus Medical Store
  addInv('fac-1793161494858-6a1g', 'med-dolo-650', 'in_stock', 90);
  addInv('fac-1793161494858-6a1g', 'med-calpol-650', 'in_stock', 45);
  addInv('fac-1793161494858-6a1g', 'med-cetzine-10', 'in_stock', 70);
  addInv('fac-1793161494858-6a1g', 'med-ors-electral', 'in_stock', 120);
  addInv('fac-1793161494858-6a1g', 'med-omez-20', 'low', 10);

  await Inventory.insertMany(inventories);

  console.log('--- Seeding Diagnostic Health Services ---');
  const services = [
    { id: 'srv-cbc', name: 'Complete Blood Count (CBC)', category: 'Blood Test', department: 'Hematology', turnaround_hours: 4 },
    { id: 'srv-blood-sugar', name: 'Fasting Blood Sugar (FBS / PPBS)', category: 'Diabetes Screen', department: 'Biochemistry', turnaround_hours: 2 },
    { id: 'srv-lipid', name: 'Lipid Profile (Cholesterol)', category: 'Heart Screen', department: 'Biochemistry', turnaround_hours: 6 },
    { id: 'srv-xray', name: 'Digital Chest X-Ray', category: 'Radiology', department: 'Radiology', turnaround_hours: 1 },
    { id: 'srv-ecg', name: '12-Lead ECG Test', category: 'Cardiology', department: 'Cardiology', turnaround_hours: 0.5 },
    { id: 'srv-urine', name: 'Routine Urine Analysis', category: 'Pathology', department: 'Pathology', turnaround_hours: 2 }
  ];
  await Service.insertMany(services);

  const facServices = [
    { id: 'fs-1', facility_id: 'fac-phc-dispensary', service_id: 'srv-cbc', available: true, last_updated: now },
    { id: 'fs-2', facility_id: 'fac-phc-dispensary', service_id: 'srv-blood-sugar', available: true, last_updated: now },
    { id: 'fs-3', facility_id: 'fac-phc-dispensary', service_id: 'srv-ecg', available: true, last_updated: now },
    { id: 'fs-4', facility_id: 'fac-lifeline-247', service_id: 'srv-cbc', available: true, last_updated: now },
    { id: 'fs-5', facility_id: 'fac-lifeline-247', service_id: 'srv-xray', available: true, last_updated: now },
    { id: 'fs-6', facility_id: 'fac-lifeline-247', service_id: 'srv-ecg', available: true, last_updated: now }
  ];
  await FacilityService.insertMany(facServices);

  console.log('--- Seeding Active Verified Demo Reservation & Feedback ---');
  const demoRes = await Reservation.create({
    id: 'res-demo-active',
    code: '822617',
    user_id: 'usr-patient-1',
    facility_id: 'fac-city-chemist-jayanagar',
    medicine_id: 'med-dolo-650',
    quantity: 2,
    status: 'pending',
    hold_expires_at: new Date(Date.now() + 4 * 3600000),
    created_at: now
  });

  await Feedback.create({
    id: 'fb-demo-1',
    user_id: 'usr-patient-1',
    facility_id: 'fac-city-chemist-jayanagar',
    reservation_id: 'res-demo-active',
    was_available: true,
    rating: 5,
    comment: 'Medicine was held exactly as promised. Very fast pickup with the 6-digit code!',
    created_at: now
  });

  console.log(`=======================================================`);
  console.log(`âœ… MongoDB Seed Completed Successfully!`);
  console.log(`   Facilities: ${facilities.length}`);
  console.log(`   Medicines: ${uniqueMedicines.length} (with Vernacular & Symptom Tags)`);
  console.log(`   Inventories: ${inventories.length} (100% Fresh & Live)`);
  console.log(`   Diagnostic Services: ${services.length}`);
  console.log(`   Demo 6-Digit Pickup Code: 822617`);
  console.log(`=======================================================`);
  process.exit(0);
}

seed().catch(err => {
  console.error('[SEED ERROR]', err);
  process.exit(1);
});

