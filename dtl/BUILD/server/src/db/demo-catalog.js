/**
 * Deterministic 90-medicine curated Indian demonstration catalogue for Swasthya 2.0.
 * Zero Math.random() calls. Unverified manufacturer details are explicitly marked unknown.
 */

const DEMO_MEDICINES = [
  // --- Core Scenario Medicines (1–9) ---
  {
    id: 'med-dolo-650',
    brand_name: 'Dolo 650',
    generic_name: 'Paracetamol',
    composition: 'Paracetamol 650mg',
    strength: '650mg',
    form: 'tablet',
    category: 'fever_pain',
    is_generic: false,
    requires_prescription: false,
    pack_size: '15 tablets',
    price: 30,
    manufacturer: 'Micro Labs Ltd',
    manufacturer_verified: true,
    source_reference: 'NPPA / Retail MRP circular (illustrative)',
    price_basis: 'Illustrative branded strip MRP (15 tabs)',
    aliases: [
      { alias: 'dolo 650', language: 'en' },
      { alias: 'dolo650', language: 'en' },
      { alias: 'paracetamol 650', language: 'en' },
      { alias: 'ಡೋಲೋ 650', language: 'kn' },
      { alias: 'डोलो 650', language: 'hi' }
    ]
  },
  {
    id: 'med-ja-para-650',
    brand_name: 'Jan Aushadhi Paracetamol 650',
    generic_name: 'Paracetamol',
    composition: 'Paracetamol 650mg',
    strength: '650mg',
    form: 'tablet',
    category: 'fever_pain',
    is_generic: true,
    requires_prescription: false,
    pack_size: '15 tablets',
    price: 15,
    manufacturer: 'Pharmaceuticals & Medical Devices Bureau of India (PMBI)',
    manufacturer_verified: true,
    source_reference: 'PMBJP Product Catalogue',
    price_basis: 'PMBI indicative Jan Aushadhi MRP (15 tabs)',
    aliases: [
      { alias: 'paracetamol 650', language: 'en' },
      { alias: 'jan aushadhi paracetamol 650', language: 'en' },
      { alias: 'ಜನ ಔಷಧಿ ಪ್ಯಾರಸಿಟಮಾಲ್ 650', language: 'kn' },
      { alias: 'जन औषधि पैरासिटामोल 650', language: 'hi' }
    ]
  },
  {
    id: 'med-calpol-500',
    brand_name: 'Calpol 500',
    generic_name: 'Paracetamol',
    composition: 'Paracetamol 500mg',
    strength: '500mg',
    form: 'tablet',
    category: 'fever_pain',
    is_generic: false,
    requires_prescription: false,
    pack_size: '15 tablets',
    price: 18,
    manufacturer: 'GlaxoSmithKline Pharmaceuticals',
    manufacturer_verified: true,
    source_reference: 'NPPA scheduled formulation ceiling (illustrative)',
    price_basis: 'Illustrative branded strip MRP (15 tabs)',
    aliases: [
      { alias: 'calpol 500', language: 'en' },
      { alias: 'paracetamol 500', language: 'en' },
      { alias: 'ಪ್ಯಾರಸಿಟಮಾಲ್ 500', language: 'kn' },
      { alias: 'कैल्पोल 500', language: 'hi' }
    ]
  },
  {
    id: 'med-azithral-500',
    brand_name: 'Azithral 500',
    generic_name: 'Azithromycin',
    composition: 'Azithromycin 500mg',
    strength: '500mg',
    form: 'tablet',
    category: 'antibiotics',
    is_generic: false,
    requires_prescription: true,
    pack_size: '5 tablets',
    price: 119,
    manufacturer: 'Alembic Pharmaceuticals',
    manufacturer_verified: true,
    source_reference: 'NPPA NLEM formulation (illustrative)',
    price_basis: 'Illustrative branded strip MRP (5 tabs)',
    aliases: [
      { alias: 'azithral 500', language: 'en' },
      { alias: 'azithromycin 500', language: 'en' },
      { alias: 'ಅಜಿತ್ರಾಲ್ 500', language: 'kn' },
      { alias: 'अज़िथ्रल 500', language: 'hi' }
    ]
  },
  {
    id: 'med-ja-azith-500',
    brand_name: 'Jan Aushadhi Azithromycin 500',
    generic_name: 'Azithromycin',
    composition: 'Azithromycin 500mg',
    strength: '500mg',
    form: 'tablet',
    category: 'antibiotics',
    is_generic: true,
    requires_prescription: true,
    pack_size: '5 tablets',
    price: 42,
    manufacturer: 'PMBI Approved Supplier (Unknown batch)',
    manufacturer_verified: false,
    source_reference: 'PMBJP Product Catalogue',
    price_basis: 'PMBI indicative Jan Aushadhi MRP',
    aliases: [
      { alias: 'azithromycin 500', language: 'en' },
      { alias: 'generic azithromycin', language: 'en' },
      { alias: 'ಜನ ಔಷಧಿ ಅಜಿಥ್ರೊಮೈಸಿನ್', language: 'kn' },
      { alias: 'अज़िथ्रोमाइसिन 500', language: 'hi' }
    ]
  },
  {
    id: 'med-metformin-500',
    brand_name: 'Metformin 500 (Jan Aushadhi)',
    generic_name: 'Metformin',
    composition: 'Metformin Hydrochloride 500mg',
    strength: '500mg',
    form: 'tablet',
    category: 'diabetes',
    is_generic: true,
    requires_prescription: true,
    pack_size: '10 tablets',
    price: 9,
    manufacturer: 'PMBI Approved Supplier (Unknown batch)',
    manufacturer_verified: false,
    source_reference: 'PMBJP Product Catalogue',
    price_basis: 'PMBI indicative Jan Aushadhi MRP (10 tabs)',
    aliases: [
      { alias: 'metformin 500', language: 'en' },
      { alias: 'ಮೆಟ್‌ಫಾರ್ಮಿನ್ 500', language: 'kn' },
      { alias: 'मेटफॉर्मिन 500', language: 'hi' }
    ]
  },
  {
    id: 'med-glycomet-500',
    brand_name: 'Glycomet 500',
    generic_name: 'Metformin',
    composition: 'Metformin Hydrochloride 500mg',
    strength: '500mg',
    form: 'tablet',
    category: 'diabetes',
    is_generic: false,
    requires_prescription: true,
    pack_size: '10 tablets',
    price: 24,
    manufacturer: 'USV Pvt Ltd',
    manufacturer_verified: true,
    source_reference: 'Illustrative Indian retail strip',
    price_basis: 'Illustrative branded MRP (10 tabs)',
    aliases: [
      { alias: 'glycomet 500', language: 'en' },
      { alias: 'metformin 500', language: 'en' },
      { alias: 'ಗ್ಲೈಕೋಮೆಟ್ 500', language: 'kn' },
      { alias: 'ग्लाइकोमेट 500', language: 'hi' }
    ]
  },
  {
    id: 'med-amlodipine-5',
    brand_name: 'Amlodipine 5 (Jan Aushadhi)',
    generic_name: 'Amlodipine',
    composition: 'Amlodipine Besilate 5mg',
    strength: '5mg',
    form: 'tablet',
    category: 'blood_pressure',
    is_generic: true,
    requires_prescription: true,
    pack_size: '10 tablets',
    price: 5.5,
    manufacturer: 'PMBI Approved Supplier (Unknown batch)',
    manufacturer_verified: false,
    source_reference: 'PMBJP Product Catalogue',
    price_basis: 'PMBI indicative Jan Aushadhi MRP (10 tabs)',
    aliases: [
      { alias: 'amlodipine 5', language: 'en' },
      { alias: 'amlodipine', language: 'en' },
      { alias: 'ಅಮ್ಲೋಡಿಪಿನ್ 5', language: 'kn' },
      { alias: 'अम्लोडिपाइन 5', language: 'hi' }
    ]
  },
  {
    id: 'med-insulin-glargine',
    brand_name: 'Insulin Glargine 100IU/ml',
    generic_name: 'Insulin Glargine',
    composition: 'Insulin Glargine 100IU/ml',
    strength: '100IU/ml',
    form: 'injection',
    category: 'diabetes',
    is_generic: false,
    requires_prescription: true,
    pack_size: '1 cartridge (3ml)',
    price: 495,
    manufacturer: 'Unknown',
    manufacturer_verified: false,
    source_reference: 'Cold-chain reference catalogue',
    price_basis: 'Illustrative demo price (no facility inventory)',
    aliases: [
      { alias: 'insulin glargine', language: 'en' },
      { alias: 'lantus', language: 'en' },
      { alias: 'ಇನ್ಸುಲಿನ್ ಗ್ಲಾರ್ಜಿನ್', language: 'kn' },
      { alias: 'इंसुलिन ग्लार्जीन', language: 'hi' }
    ]
  }
];

// Deterministic expansion specifications: 27 clinical molecules × 3 variants = 81 additional medicines (9 + 81 = 90 total)
const MOLECULE_SPECS = [
  ['paracetamol_syrup', 'Paracetamol', 'Paracetamol 250mg/5ml', 'Calpol 250 Suspension', 'Paracetamol 250mg Syrup (Generic)', 'Paracetamol 120mg Suspension', '250mg/5ml', '120mg/5ml', 'syrup', 'fever_pain', false, '60ml bottle', 44, 16, 'GSK / PMBI'],
  ['ibuprofen', 'Ibuprofen', 'Ibuprofen 400mg', 'Brufen 400', 'Jan Aushadhi Ibuprofen 400', 'Ibuprofen 200mg', '400mg', '200mg', 'tablet', 'fever_pain', false, '15 tablets', 26, 9, 'Abbott / PMBI'],
  ['amoxicillin', 'Amoxicillin', 'Amoxicillin 500mg', 'Mox 500', 'Jan Aushadhi Amoxicillin 500', 'Mox 250', '500mg', '250mg', 'capsule', 'antibiotics', true, '10 capsules', 85, 22, 'Sun Pharma / PMBI'],
  ['coamoxiclav', 'Amoxicillin + Clavulanic Acid', 'Amoxicillin 500mg + Clavulanic Acid 125mg', 'Augmentin 625 Duo', 'Jan Aushadhi Amoxiclav 625', 'Augmentin 375', '500mg+125mg', '250mg+125mg', 'tablet', 'antibiotics', true, '10 tablets', 200, 58, 'GSK / PMBI'],
  ['cefixime', 'Cefixime', 'Cefixime 200mg', 'Taxim-O 200', 'Jan Aushadhi Cefixime 200', 'Zifi 100 DT', '200mg', '100mg', 'tablet', 'antibiotics', true, '10 tablets', 108, 34, 'Alkem / PMBI'],
  ['ciprofloxacin', 'Ciprofloxacin', 'Ciprofloxacin 500mg', 'Ciplox 500', 'Jan Aushadhi Ciprofloxacin 500', 'Ciplox 250', '500mg', '250mg', 'tablet', 'antibiotics', true, '10 tablets', 45, 14, 'Cipla / PMBI'],
  ['doxycycline', 'Doxycycline', 'Doxycycline 100mg', 'Doxt-SL', 'Jan Aushadhi Doxycycline 100', 'Doxycycline 50mg', '100mg', '50mg', 'capsule', 'antibiotics', true, '10 capsules', 36, 11, 'Dr Reddys / PMBI'],
  ['cetirizine', 'Cetirizine', 'Cetirizine 10mg', 'Cetzine 10', 'Jan Aushadhi Cetirizine 10', 'Cetirizine 5mg', '10mg', '5mg', 'tablet', 'allergy', false, '10 tablets', 20, 6, 'GSK / PMBI'],
  ['levocetirizine', 'Levocetirizine', 'Levocetirizine 5mg', 'Levocet 5', 'Jan Aushadhi Levocetirizine 5', 'Levocetirizine 2.5mg/5ml', '5mg', '2.5mg/5ml', 'tablet', 'allergy', false, '10 tablets', 48, 12, 'Hetero / PMBI'],
  ['montelukast_lc', 'Montelukast + Levocetirizine', 'Montelukast 10mg + Levocetirizine 5mg', 'Montair LC', 'Jan Aushadhi Montelukast + Levocet', 'Montair LC Kid', '10mg+5mg', '4mg+2.5mg', 'tablet', 'allergy', true, '10 tablets', 198, 42, 'Cipla / PMBI'],
  ['fexofenadine', 'Fexofenadine', 'Fexofenadine 120mg', 'Allegra 120', 'Jan Aushadhi Fexofenadine 120', 'Allegra 180', '120mg', '180mg', 'tablet', 'allergy', false, '10 tablets', 180, 38, 'Sanofi / PMBI'],
  ['glimepiride', 'Glimepiride', 'Glimepiride 2mg', 'Amaryl 2mg', 'Jan Aushadhi Glimepiride 2', 'Amaryl 1mg', '2mg', '1mg', 'tablet', 'diabetes', true, '15 tablets', 95, 20, 'Sanofi / PMBI'],
  ['metformin_glim', 'Glimepiride + Metformin', 'Glimepiride 2mg + Metformin 500mg', 'Glycomet-GP 2', 'Jan Aushadhi Glimepiride + Metformin', 'Glycomet-GP 1', '2mg+500mg', '1mg+500mg', 'tablet', 'diabetes', true, '15 tablets', 142, 32, 'USV / PMBI'],
  ['sitagliptin', 'Sitagliptin', 'Sitagliptin 50mg', 'Januvia 50', 'Jan Aushadhi Sitagliptin 50', 'Sitagliptin 100mg', '50mg', '100mg', 'tablet', 'diabetes', true, '10 tablets', 145, 48, 'Unknown'],
  ['telmisartan', 'Telmisartan', 'Telmisartan 40mg', 'Telma 40', 'Jan Aushadhi Telmisartan 40', 'Telma 20', '40mg', '20mg', 'tablet', 'blood_pressure', true, '15 tablets', 110, 24, 'Glenmark / PMBI'],
  ['losartan', 'Losartan', 'Losartan 50mg', 'Losar 50', 'Jan Aushadhi Losartan 50', 'Losar 25', '50mg', '25mg', 'tablet', 'blood_pressure', true, '15 tablets', 64, 15, 'Unichem / PMBI'],
  ['amlo_atenolol', 'Amlodipine + Atenolol', 'Amlodipine 5mg + Atenolol 50mg', 'Amlokind-AT', 'Jan Aushadhi Amlodipine + Atenolol', 'Stamlo Beta', '5mg+50mg', '5mg+25mg', 'tablet', 'blood_pressure', true, '15 tablets', 54, 14, 'Mankind / PMBI'],
  ['atorvastatin', 'Atorvastatin', 'Atorvastatin 10mg', 'Atorva 10', 'Jan Aushadhi Atorvastatin 10', 'Atorva 20', '10mg', '20mg', 'tablet', 'cardiac', true, '15 tablets', 68, 16, 'Zydus / PMBI'],
  ['rosuvastatin', 'Rosuvastatin', 'Rosuvastatin 10mg', 'Rosuvas 10', 'Jan Aushadhi Rosuvastatin 10', 'Rosuvas 20', '10mg', '20mg', 'tablet', 'cardiac', true, '15 tablets', 155, 36, 'Sun Pharma / PMBI'],
  ['aspirin', 'Aspirin', 'Aspirin 75mg', 'Ecosprin 75', 'Jan Aushadhi Aspirin 75', 'Ecosprin 150', '75mg', '150mg', 'tablet', 'cardiac', true, '14 tablets', 12, 5, 'USV / PMBI'],
  ['clopidogrel', 'Clopidogrel', 'Clopidogrel 75mg', 'Clopilet 75', 'Jan Aushadhi Clopidogrel 75', 'Clopilet 150', '75mg', '150mg', 'tablet', 'cardiac', true, '15 tablets', 76, 18, 'Sun Pharma / PMBI'],
  ['ors_electral', 'Oral Rehydration Salts (WHO Formula)', 'Sodium Chloride + Potassium Chloride + Sodium Citrate + Dextrose 21.8g', 'Electral ORS Sachet', 'Jan Aushadhi ORS WHO Formula', 'Electral Mini ORS', '21.8g', '4.3g', 'powder', 'ors_hydration', false, '1 sachet', 22, 8, 'FDC Ltd / PMBI'],
  ['zinc_ors', 'Zinc Sulfate', 'Zinc Sulfate Dispersible 20mg', 'Zinconia 20', 'Jan Aushadhi Zinc 20 DT', 'Zinc 10 DT', '20mg', '10mg', 'tablet', 'ors_hydration', false, '14 tablets', 35, 10, 'Zuventus / PMBI'],
  ['pantoprazole', 'Pantoprazole', 'Pantoprazole 40mg', 'Pan 40', 'Jan Aushadhi Pantoprazole 40', 'Pan 20', '40mg', '20mg', 'tablet', 'gastro', false, '15 tablets', 145, 28, 'Alkem / PMBI'],
  ['omeprazole', 'Omeprazole', 'Omeprazole 20mg', 'Omez 20', 'Jan Aushadhi Omeprazole 20', 'Omez 40', '20mg', '40mg', 'capsule', 'gastro', false, '20 capsules', 56, 12, 'Dr Reddys / PMBI'],
  ['ondansetron', 'Ondansetron', 'Ondansetron 4mg', 'Emeset 4', 'Jan Aushadhi Ondansetron 4', 'Emeset 8', '4mg', '8mg', 'tablet', 'gastro', true, '10 tablets', 52, 14, 'Cipla / PMBI'],
  ['salbutamol', 'Salbutamol', 'Salbutamol 100mcg', 'Asthalin 100mcg Inhaler', 'Jan Aushadhi Salbutamol Inhaler', 'Asthalin 2mg Syrup', '100mcg', '2mg/5ml', 'inhaler', 'respiratory', true, '1 inhaler (200 doses)', 145, 55, 'Cipla / PMBI']
];

const EXPANDED = [];
for (const spec of MOLECULE_SPECS) {
  const [
    slug, genericName, fullComp, primaryBrand, janBrand, altBrand,
    s1, s2, form, category, rx, packSize, pBrand, pGen, mfgHint
  ] = spec;

  EXPANDED.push(
    {
      id: `med-${slug}-b1`,
      brand_name: primaryBrand,
      generic_name: genericName,
      composition: fullComp,
      strength: s1,
      form,
      category,
      is_generic: false,
      requires_prescription: rx,
      pack_size: packSize,
      price: pBrand,
      manufacturer: mfgHint.includes('Unknown') ? 'Unknown' : mfgHint.split('/')[0].trim(),
      manufacturer_verified: !mfgHint.includes('Unknown'),
      source_reference: 'Illustrative demo reference',
      price_basis: `Illustrative branded MRP (${packSize})`,
      aliases: [
        { alias: primaryBrand.toLowerCase(), language: 'en' },
        { alias: `${genericName.toLowerCase()} ${s1.toLowerCase()}`, language: 'en' }
      ]
    },
    {
      id: `med-${slug}-ja`,
      brand_name: janBrand,
      generic_name: genericName,
      composition: fullComp,
      strength: s1,
      form,
      category,
      is_generic: true,
      requires_prescription: rx,
      pack_size: packSize,
      price: pGen,
      manufacturer: 'PMBI Approved Supplier (Unknown batch)',
      manufacturer_verified: false,
      source_reference: 'PMBJP Indicative Catalogue',
      price_basis: `PMBI illustrative Jan Aushadhi MRP (${packSize})`,
      aliases: [
        { alias: janBrand.toLowerCase(), language: 'en' },
        { alias: `${genericName.toLowerCase()} generic`, language: 'en' }
      ]
    },
    {
      id: `med-${slug}-v2`,
      brand_name: altBrand,
      generic_name: genericName,
      composition: `${genericName} ${s2}`,
      strength: s2,
      form: form === 'inhaler' && s2.includes('/5ml') ? 'syrup' : form,
      category,
      is_generic: false,
      requires_prescription: rx,
      pack_size: packSize,
      price: Math.max(5, Math.round(pBrand * 0.72)),
      manufacturer: 'Unknown',
      manufacturer_verified: false,
      source_reference: 'Illustrative alternate strength variant',
      price_basis: `Illustrative variant MRP (${packSize})`,
      aliases: [
        { alias: altBrand.toLowerCase(), language: 'en' },
        { alias: `${genericName.toLowerCase()} ${s2.toLowerCase()}`, language: 'en' }
      ]
    }
  );
}

const FULL_DEMO_CATALOG = [...DEMO_MEDICINES, ...EXPANDED];
if (FULL_DEMO_CATALOG.length !== 90) {
  throw new Error(`Expected 90 medicines in DEMO_CATALOG, got ${FULL_DEMO_CATALOG.length}`);
}

module.exports = { DEMO_MEDICINES: FULL_DEMO_CATALOG };

