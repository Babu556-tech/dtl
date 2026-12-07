const SERVICE_CATEGORIES = [
  'Blood Tests',
  'Organ Function',
  'Urine',
  'Cardiac',
  'Imaging'
];

const GENERAL_DISCLAIMER =
  'Information provided here is for general understanding. Preparation and clinical requirements may vary. Follow instructions from your healthcare professional or diagnostic facility.';

const VARIABLE_PREP_NOTE =
  'Preparation depends on the specific examination. Please confirm with the selected diagnostic facility or your healthcare professional.';

const CURATED_DIAGNOSTIC_SERVICES = [
  // ======================== BLOOD TESTS (5) ========================
  {
    id: 'srv-cbc',
    name: 'Complete Blood Count (CBC)',
    slug: 'complete-blood-count-cbc',
    category: 'Blood Tests',
    shortDescription: 'Measures red blood cells, white blood cells, haemoglobin, and platelets from a routine blood sample.',
    fullDescription:
      'A Complete Blood Count (CBC) is a common blood test that checks the cells circulating in your blood. It gives your healthcare professional an overview of oxygen-carrying cells, infection-fighting cells, and clotting cells.',
    whatItMeasures: [
      'Red blood cells (RBC) that carry oxygen across the body',
      'White blood cells (WBC) that help respond to infection and inflammation',
      'Haemoglobin (Hb), the protein inside red blood cells that carries oxygen',
      'Platelets, tiny cell fragments that help blood clot normally'
    ],
    commonUses: [
      'Evaluating tiredness, weakness, or suspected anaemia',
      'Checking the body’s response during fever or suspected infections',
      'Investigating unexplained bruising, bleeding, or blood-cell abnormalities',
      'Routine general health checks or monitoring ongoing treatments'
    ],
    sampleOrProcedure: 'Small venous blood sample (usually drawn from a vein in your arm).',
    howItWorks:
      'A trained phlebotomist cleans a spot on your arm and collects a small vial of blood into a tube. The sample is analysed in a haematology laboratory.',
    preparation:
      'No special preparation is usually needed for a standalone CBC. If other blood tests (such as fasting glucose or lipids) are ordered at the same visit, follow the preparation rules for the combined panel. ' +
      VARIABLE_PREP_NOTE,
    fastingRequirement: 'Generally no fasting required for a standalone CBC; confirm if combined with fasting tests.',
    procedureDuration: 'Typically 5 minutes for sample collection (facility wait times vary).',
    reportingTimeInformation: 'Varies by laboratory workflow (same day or next working day when confirmed by the facility).',
    appointmentInformation: 'Often walk-in at clinics and PHCs; confirm collection hours with the facility.',
    importantNotes: [
      'Drink plain water normally so you stay hydrated before a blood draw.',
      'Tell the lab staff if other tests were prescribed on the same requisition.',
      'This test provides lab measurements and does not diagnose a condition on its own.'
    ],
    searchAliases: ['cbc', 'complete blood count', 'hemogram', 'hb', 'haemoglobin', 'hemoglobin', 'platelets', 'rbc', 'wbc'],
    educationalSources: [
      {
        title: 'National Essential Diagnostics List & Free Diagnostics Service Initiative',
        organization: 'Ministry of Health and Family Welfare / NHSRC',
        url: 'https://www.nhm.gov.in/'
      },
      {
        title: 'Complete Blood Count (CBC) Patient Information',
        organization: 'MedlinePlus (U.S. National Library of Medicine)',
        url: 'https://medlineplus.gov/lab-tests/complete-blood-count-cbc/'
      }
    ],
    isActive: true
  },
  {
    id: 'srv-blood-sugar',
    name: 'Blood Sugar Test (FBS / RBS)',
    slug: 'blood-sugar-test-fbs-rbs',
    category: 'Blood Tests',
    shortDescription: 'Checks current blood glucose level either after an overnight fast (FBS) or at any time of day (RBS).',
    fullDescription:
      'Blood glucose tests measure the amount of sugar (glucose) in your bloodstream at the time of testing. Healthcare providers commonly request either a Fasting Blood Sugar (FBS) after not eating overnight or a Random Blood Sugar (RBS) without fasting.',
    whatItMeasures: [
      'Blood glucose concentration at the moment of sampling',
      'FBS: baseline blood sugar after at least 8–12 hours without food or caloric drinks',
      'RBS: blood sugar measured regardless of when you last ate or drank'
    ],
    commonUses: [
      'Screening for high or low blood glucose under NCD care guidelines',
      'Checking diabetes symptoms such as increased thirst or frequent urination',
      'Periodic monitoring during lifestyle or medication management'
    ],
    sampleOrProcedure: 'Venous blood sample or finger-prick capillary sample (depending on clinic protocol).',
    howItWorks:
      'A lab technician takes a small blood sample from a vein in your arm or via a sterile finger prick, depending on whether lab plasma testing or glucometer screening is used.',
    preparation:
      'Preparation depends strictly on which test was requested: FBS requires fasting before the draw, while RBS requires no fasting. Always check whether post-meal (PPBS) testing is also needed. ' +
      VARIABLE_PREP_NOTE,
    fastingRequirement: 'FBS: 8–12 hours overnight fast (plain water only). RBS: No fasting required. Confirm which test your slip specifies.',
    procedureDuration: 'Typically 5 minutes for sample collection.',
    reportingTimeInformation: 'Depends on facility method (immediate glucometer screening vs same-day lab plasma report).',
    appointmentInformation: 'Early morning hours are usually preferred for fasting tests; confirm cut-off timings.',
    importantNotes: [
      'Only plain water is permitted during an FBS fast — avoid tea, coffee, milk, and juice.',
      'Ask your prescribing clinician whether to take your morning diabetes medicine before or after the blood draw.'
    ],
    searchAliases: ['blood sugar', 'fbs', 'rbs', 'ppbs', 'fasting blood sugar', 'random blood sugar', 'glucose', 'sugar test'],
    educationalSources: [
      {
        title: 'NP-NCD Operational Guidelines & Standard Screening Protocols',
        organization: 'Ministry of Health & Family Welfare (MoHFW), India',
        url: 'https://www.mohfw.gov.in/sites/default/files/NP-NCD%20Operational%20Guidelines.pdf'
      },
      {
        title: 'Blood Glucose Test Information',
        organization: 'MedlinePlus (U.S. National Library of Medicine)',
        url: 'https://medlineplus.gov/lab-tests/blood-glucose-test/'
      }
    ],
    isActive: true
  },
  {
    id: 'srv-hba1c',
    name: 'HbA1c',
    slug: 'hba1c',
    category: 'Blood Tests',
    shortDescription: 'Estimates average blood sugar control over roughly the past 2 to 3 months without requiring fasting.',
    fullDescription:
      'HbA1c (glycated haemoglobin) shows how much sugar has attached to haemoglobin inside your red blood cells. Because red blood cells stay in circulation for around 2–3 months, the percentage reflects longer-term blood glucose patterns rather than one meal.',
    whatItMeasures: [
      'Percentage of haemoglobin molecules carrying attached glucose',
      'Approximate average blood glucose level over the previous 8–12 weeks'
    ],
    commonUses: [
      'Evaluating suspected diabetes as advised by a physician',
      'Monitoring how well ongoing diabetes care plans control blood glucose over months',
      'Complementing daily or fasting blood sugar readings'
    ],
    sampleOrProcedure: 'Routine venous blood sample drawn from an arm vein.',
    howItWorks:
      'A blood sample is sent to a biochemistry/haematology analyser to measure the fraction of glycated haemoglobin.',
    preparation:
      'Fasting is generally not required for HbA1c, and it can usually be drawn at any time of day. ' +
      VARIABLE_PREP_NOTE,
    fastingRequirement: 'Generally not required for HbA1c alone (fast only if paired with FBS/Lipid tests).',
    procedureDuration: 'Typically 5 minutes for sample collection.',
    reportingTimeInformation: 'Confirmed by the testing laboratory.',
    appointmentInformation: 'Walk-in or scheduled lab draw depending on the centre.',
    importantNotes: [
      'Recent severe anaemia, blood transfusions, or certain haemoglobin variants can affect HbA1c readings — inform your doctor.',
      'Continue regular meals and prescribed medicines unless told otherwise.'
    ],
    searchAliases: ['hba1c', 'a1c', 'glycated hemoglobin', 'glycosylated haemoglobin', '3 month sugar test'],
    educationalSources: [
      {
        title: 'NCD Training Module for Medical Officers',
        organization: 'National Health Mission (NHM), India',
        url: 'https://nhm.gov.in/New-Update-2025-26/Whats-new/NCD-Medical-Officers.pdf'
      },
      {
        title: 'Hemoglobin A1C (HbA1c) Test',
        organization: 'MedlinePlus (U.S. National Library of Medicine)',
        url: 'https://medlineplus.gov/lab-tests/hemoglobin-a1c-hba1c-test/'
      }
    ],
    isActive: true
  },
  {
    id: 'srv-lipid-profile',
    name: 'Lipid Profile',
    slug: 'lipid-profile',
    category: 'Blood Tests',
    shortDescription: 'Checks total cholesterol, HDL, LDL, and triglycerides to help assess cardiovascular risk.',
    fullDescription:
      'A Lipid Profile (lipid panel) measures different fats and cholesterol types carried in your blood. Healthcare professionals review these numbers alongside blood pressure, blood sugar, age, and family history to assess heart and blood-vessel risk.',
    whatItMeasures: [
      'Total cholesterol',
      'HDL (high-density lipoprotein — often called “good” cholesterol)',
      'LDL (low-density lipoprotein — excess amounts can build up in arteries)',
      'Triglycerides (a common blood fat affected strongly by recent meals)'
    ],
    commonUses: [
      'Cardiovascular risk assessment in adult health check-ups',
      'Screening alongside diabetes or high blood pressure care',
      'Monitoring response to dietary changes or cholesterol-lowering therapy'
    ],
    sampleOrProcedure: 'Venous blood sample.',
    howItWorks:
      'Blood drawn from an arm vein is processed in a clinical chemistry analyser to quantify each lipid fraction.',
    preparation:
      'Some laboratories recommend 8–12 hours of overnight fasting (plain water allowed), while selected clinics accept non-fasting samples depending on protocol. Avoid heavy fatty food or alcohol the evening before. ' +
      VARIABLE_PREP_NOTE,
    fastingRequirement: 'Often 9–12 hours fasting (especially for accurate triglycerides), though protocol varies — confirm with the facility.',
    procedureDuration: 'Typically 5 minutes for sample collection.',
    reportingTimeInformation: 'Confirmed by the facility.',
    appointmentInformation: 'Morning collection recommended when fasting is advised.',
    importantNotes: [
      'Fasting requirements may depend on clinical request and laboratory protocol.',
      'Ask your clinician before stopping any prescribed lipid or heart medicines.'
    ],
    searchAliases: ['lipid profile', 'lipid panel', 'cholesterol', 'hdl', 'ldl', 'triglycerides'],
    educationalSources: [
      {
        title: 'NP-NCD Operational Guidelines',
        organization: 'Ministry of Health & Family Welfare (MoHFW), India',
        url: 'https://www.mohfw.gov.in/sites/default/files/NP-NCD%20Operational%20Guidelines.pdf'
      },
      {
        title: 'Cholesterol Levels / Lipid Panel',
        organization: 'MedlinePlus (U.S. National Library of Medicine)',
        url: 'https://medlineplus.gov/lab-tests/cholesterol-levels/'
      }
    ],
    isActive: true
  },
  {
    id: 'srv-thyroid-tsh',
    name: 'Thyroid Profile (TSH)',
    slug: 'thyroid-profile-tsh',
    category: 'Blood Tests',
    shortDescription: 'Checks Thyroid-Stimulating Hormone (TSH), sometimes paired with T3/T4, to evaluate thyroid function.',
    fullDescription:
      'A TSH test measures Thyroid-Stimulating Hormone, a messenger made by the pituitary gland that tells your thyroid gland how much thyroid hormone to produce. Depending on your doctor’s prescription, facilities offer either TSH alone or a panel including Free T3 / Free T4.',
    whatItMeasures: [
      'TSH (Thyroid-Stimulating Hormone) level in blood',
      'Optional Free T3 / Free T4 / Total T3 / Total T4 only when specifically ordered in the panel'
    ],
    commonUses: [
      'Checking symptoms like fatigue, unexplained weight change, or heat/cold intolerance',
      'Investigating an underactive (hypothyroid) or overactive (hyperthyroid) gland',
      'Routine pregnancy care or monitoring ongoing thyroid hormone therapy'
    ],
    sampleOrProcedure: 'Venous blood sample.',
    howItWorks:
      'A small sample of arm blood is analysed via immunoassay to measure circulating TSH (and other thyroid hormones if ordered).',
    preparation:
      'Fasting is usually not needed for TSH, though early morning sampling gives consistent tracking. Whether additional T3/T4 tests are included is never assumed — confirm your test slip. Also confirm timing of daily levothyroxine or biotin supplements. ' +
      VARIABLE_PREP_NOTE,
    fastingRequirement: 'Usually no fasting required; confirm morning timing & whether to take thyroid pills before or after collection.',
    procedureDuration: 'Typically 5 minutes for sample collection.',
    reportingTimeInformation: 'Confirmed by the facility.',
    appointmentInformation: 'Walk-in or morning slot depending on the facility.',
    importantNotes: [
      'Verify with the counter whether your test covers TSH alone or a full T3/T4/TSH profile.',
      'Inform lab staff if you take biotin (Vitamin B7) supplements or thyroid replacement medication.'
    ],
    searchAliases: ['tsh', 'thyroid', 'thyroid profile', 'tft', 't3', 't4', 'thyroid function test'],
    educationalSources: [
      {
        title: 'Free Diagnostics & IPHS Essential Laboratory Package',
        organization: 'National Health Mission (NHM), India',
        url: 'https://www.nhm.gov.in/'
      },
      {
        title: 'TSH (Thyroid-Stimulating Hormone) Test',
        organization: 'MedlinePlus (U.S. National Library of Medicine)',
        url: 'https://medlineplus.gov/lab-tests/tsh-thyroid-stimulating-hormone-test/'
      }
    ],
    isActive: true
  },

  // ======================== ORGAN FUNCTION (2) ========================
  {
    id: 'srv-lft',
    name: 'Liver Function Test (LFT)',
    slug: 'liver-function-test-lft',
    category: 'Organ Function',
    shortDescription: 'Checks liver enzymes and proteins such as bilirubin, ALT (SGPT), AST (SGOT), and alkaline phosphatase.',
    fullDescription:
      'A Liver Function Test (LFT) is a blood chemistry panel evaluating enzymes, proteins, and bilirubin processed by the liver. It helps doctors screen for liver stress, gallbladder/bile duct blockage, or monitor medications processed by the liver.',
    whatItMeasures: [
      'Bilirubin (yellow pigment linked to jaundice when elevated)',
      'ALT (SGPT) and AST (SGOT) enzymes present inside liver cells',
      'Alkaline Phosphatase (ALP) and Gamma-GT (GGT) where included in the panel',
      'Serum proteins such as albumin and total protein'
    ],
    commonUses: [
      'Investigating jaundice (yellowing of eyes/skin), upper-abdominal pain, or dark urine',
      'Monitoring liver safety when taking long-term prescribed medicines',
      'Evaluating suspected viral hepatitis or fatty liver findings'
    ],
    sampleOrProcedure: 'Venous blood sample.',
    howItWorks:
      'A sample of venous blood is spun down to separate serum and run on an automated biochemistry analyser.',
    preparation:
      'Preparation varies by laboratory and ordered panel: some clinics request fasting for 8–10 hours, while others accept non-fasting samples. ' +
      VARIABLE_PREP_NOTE,
    fastingRequirement: 'Varies by test panel and facility (often 8–10 hours overnight fast if requested; confirm beforehand).',
    procedureDuration: 'Typically 5 minutes for blood collection.',
    reportingTimeInformation: 'Confirmed by the facility.',
    appointmentInformation: 'Walk-in or morning slot; confirm fasting cut-off.',
    importantNotes: [
      'Inform the lab of regular medicines, herbal supplements, or recent alcohol consumption.',
      'Exact parameters included in an LFT panel can differ slightly between facilities.'
    ],
    searchAliases: ['lft', 'liver function test', 'sgot', 'sgpt', 'bilirubin', 'alt', 'ast', 'jaundice test'],
    educationalSources: [
      {
        title: 'Indian Public Health Standards (IPHS) Diagnostic Checklist',
        organization: 'Ministry of Health & Family Welfare (MoHFW), India',
        url: 'https://www.clinicalestablishments.mohfw.gov.in/'
      },
      {
        title: 'Liver Function Tests',
        organization: 'MedlinePlus (U.S. National Library of Medicine)',
        url: 'https://medlineplus.gov/lab-tests/liver-function-tests/'
      }
    ],
    isActive: true
  },
  {
    id: 'srv-kft',
    name: 'Kidney Function Test (KFT)',
    slug: 'kidney-function-test-kft',
    category: 'Organ Function',
    shortDescription: 'Measures creatinine, urea, electrolytes, and sometimes eGFR to check how well kidneys filter waste.',
    fullDescription:
      'A Kidney Function Test (KFT), also known as Renal Function Test (RFT), checks waste products and essential minerals filtered by your kidneys. It assists healthcare professionals in checking kidney filtration and fluid/electrolyte balance.',
    whatItMeasures: [
      'Serum creatinine (a muscle waste product cleared by the kidneys)',
      'Blood urea / Blood Urea Nitrogen (BUN)',
      'Electrolytes such as sodium, potassium, and chloride (panel-dependent)',
      'Estimated Glomerular Filtration Rate (eGFR) calculated where supported'
    ],
    commonUses: [
      'Evaluating kidney health in people with diabetes, high blood pressure, or swelling',
      'Checking dehydration or electrolyte balance',
      'Pre-scan safety check before certain contrast-enhanced CT scans or long-term medicines'
    ],
    sampleOrProcedure: 'Venous blood sample.',
    howItWorks:
      'Blood collected from an arm vein is processed by clinical chemistry and electrolyte analysers.',
    preparation:
      'Drink plain water normally so you are not dehydrated before sampling. Fasting is not always required for KFT alone, though panel composition and fasting requests vary between laboratories. ' +
      VARIABLE_PREP_NOTE,
    fastingRequirement: 'Varies by laboratory and paired tests; confirm whether fasting or non-fasting.',
    procedureDuration: 'Typically 5 minutes for sample collection.',
    reportingTimeInformation: 'Confirmed by the facility.',
    appointmentInformation: 'Walk-in or morning slot depending on the centre.',
    importantNotes: [
      'Panel composition (whether uric acid, calcium, or full electrolytes are included) varies between laboratories.',
      'Required by many imaging centres shortly before IV-contrast CT scans.'
    ],
    searchAliases: ['kft', 'rft', 'kidney function test', 'renal function test', 'creatinine', 'urea', 'electrolytes', 'egfr'],
    educationalSources: [
      {
        title: 'NP-NCD Operational Guidelines & Renal Screening',
        organization: 'Ministry of Health & Family Welfare (MoHFW), India',
        url: 'https://www.mohfw.gov.in/sites/default/files/NP-NCD%20Operational%20Guidelines.pdf'
      },
      {
        title: 'Kidney Tests: Everything You Need to Know',
        organization: 'National Institute of Diabetes and Digestive and Kidney Diseases (NIDDK)',
        url: 'https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/diagnosis'
      }
    ],
    isActive: true
  },

  // ======================== URINE TESTS (1) ========================
  {
    id: 'srv-urine-routine',
    name: 'Urine Routine Examination',
    slug: 'urine-routine-examination',
    category: 'Urine',
    shortDescription: 'Checks physical appearance, chemical dipstick markers, and microscopic cells/crystals in a urine sample.',
    fullDescription:
      'A Urine Routine Examination (Urinalysis / Urine R/E) examines a fresh urine sample in three ways: physical check, chemical dipstick check, and microscopic inspection. It provides helpful clues about urinary infections, kidney strain, hydration, and sugar/protein leakage.',
    whatItMeasures: [
      'Physical examination: colour, clarity, and specific gravity',
      'Chemical examination: pH, glucose, protein, ketones, bilirubin, nitrite, leukocyte esterase',
      'Microscopic examination: white blood cells, red blood cells, bacteria, casts, and crystals'
    ],
    commonUses: [
      'Investigating burning sensation during urination or suspected urinary tract infection (UTI)',
      'Checking protein or glucose spillover in diabetes or pregnancy care',
      'General health screening'
    ],
    sampleOrProcedure: 'Fresh midstream clean-catch urine sample in a sterile laboratory container.',
    howItWorks:
      'You collect a small midstream sample into a sterile wide-mouth bottle provided by the lab. Technicians inspect its appearance, dip chemical reagent strips, and view spun sediment under a microscope.',
    preparation:
      'No fasting needed. Wash hands before collecting; follow basic clean-catch guidance (discard the very first bit of urine into the toilet, collect the middle portion in the sterile container without touching the rim inside, and submit promptly). ' +
      VARIABLE_PREP_NOTE,
    fastingRequirement: 'No fasting required.',
    procedureDuration: 'Self-collected sample typically takes a few minutes.',
    reportingTimeInformation: 'Confirmed by the facility.',
    appointmentInformation: 'Walk-in sample drop-off; submit sample promptly after collection.',
    importantNotes: [
      'A urine routine exam alone does not identify exact antibiotic sensitivities — doctors may order a separate urine culture if needed.',
      'Inform the clinic if menstruating, as blood cells can alter readings.'
    ],
    searchAliases: ['urine', 'urine routine', 'urinalysis', 'urine r/e', 'urine test', 'uti test'],
    educationalSources: [
      {
        title: 'Indian Public Health Standards (IPHS) Lab Services',
        organization: 'Ministry of Health & Family Welfare (MoHFW), India',
        url: 'https://www.nhm.gov.in/'
      },
      {
        title: 'Urinalysis Patient Guide',
        organization: 'MedlinePlus (U.S. National Library of Medicine)',
        url: 'https://medlineplus.gov/lab-tests/urinalysis/'
      }
    ],
    isActive: true
  },

  // ======================== CARDIAC TESTS (2) ========================
  {
    id: 'srv-ecg',
    name: 'ECG',
    slug: 'ecg-electrocardiogram',
    category: 'Cardiac',
    shortDescription: 'Quick, painless tracing of the heart’s electrical rhythm using small skin sensors (no blood draw).',
    fullDescription:
      'An Electrocardiogram (ECG or EKG) records the tiny electrical signals that travel through your heart with every heartbeat. It shows heart rate, rhythm regularity, and signs of strain or reduced blood flow to the heart muscle.',
    whatItMeasures: [
      'Heart rate (beats per minute) and rhythm regularity',
      'Electrical conduction timing across upper and lower heart chambers',
      'Signal patterns associated with heart strain or acute electrical changes'
    ],
    commonUses: [
      'Evaluating chest discomfort, palpitations (racing/skipped beats), or dizziness',
      'Baseline heart check for hypertension, diabetes, or before surgery',
      'Immediate screening in urgent/24x7 PHC and hospital settings'
    ],
    sampleOrProcedure: 'Non-invasive skin electrode tracing (no needles, blood sample, or radiation).',
    howItWorks:
      'You lie flat while a technician places small sticky electrode patches on your chest, wrists, and ankles. You stay still and breathe normally for a short recording while the machine prints a waveform trace.',
    preparation:
      'No fasting needed. Wear comfortable two-piece clothing so the chest can be reached easily, and avoid applying oily creams or body lotions to the chest on test day so sensors stick properly. ' +
      VARIABLE_PREP_NOTE,
    fastingRequirement: 'No fasting required.',
    procedureDuration: 'Typically 5 to 10 minutes in total.',
    reportingTimeInformation: 'Tracing is generated immediately; doctor interpretation timing varies by facility.',
    appointmentInformation: 'Usually walk-in; confirm whether a physician report is included or needs clinician review.',
    importantNotes: [
      'Completely painless — no electricity enters your body.',
      'Seek urgent emergency care directly (not online scheduling) if experiencing severe acute chest pain or breathlessness.'
    ],
    searchAliases: ['ecg', 'ekg', 'electrocardiogram', 'heart tracing'],
    educationalSources: [
      {
        title: 'NP-NCD Guidelines & 24x7 PHC Cardiac Screening',
        organization: 'Ministry of Health & Family Welfare (MoHFW), India',
        url: 'https://www.mohfw.gov.in/sites/default/files/NP-NCD%20Operational%20Guidelines.pdf'
      },
      {
        title: 'Electrocardiogram (ECG)',
        organization: 'MedlinePlus (U.S. National Library of Medicine)',
        url: 'https://medlineplus.gov/lab-tests/electrocardiogram/'
      }
    ],
    isActive: true
  },
  {
    id: 'srv-2d-echo',
    name: '2D Echocardiography (ECHO)',
    slug: '2d-echocardiography-echo',
    category: 'Cardiac',
    shortDescription: 'Ultrasound scan showing moving images of the heart’s chambers, valves, and pumping strength.',
    fullDescription:
      'A 2D Echocardiogram (ECHO) uses harmless high-frequency sound waves (ultrasound) to create live moving images of your beating heart. Unlike an ECG (which records electrical signals), an ECHO visually shows heart chamber size, wall motion, valve opening/closing, and pumping strength.',
    whatItMeasures: [
      'Heart chamber size and wall thickness',
      'Heart valve structure and blood flow direction (Doppler)',
      'Pumping efficiency (ejection fraction) and heart wall movement'
    ],
    commonUses: [
      'Checking heart murmurs, shortness of breath, or swelling',
      'Assessing heart pumping strength after cardiac events or long-standing high blood pressure',
      'Follow-up of congenital or valvular heart conditions'
    ],
    sampleOrProcedure: 'Non-invasive chest ultrasound (trans-thoracic echocardiogram; no radiation).',
    howItWorks:
      'You lie on your left side on an examination couch while a cardiologist or sonographer applies cool water-based gel to your chest and moves a smooth handheld transducer probe to capture heart views.',
    preparation:
      'Standard 2D transthoracic ECHO usually requires no fasting. Wear comfortable two-piece clothing. Special forms (like stress ECHO or trans-oesophageal ECHO) have different preparation rules. ' +
      VARIABLE_PREP_NOTE,
    fastingRequirement: 'No fasting typically needed for standard 2D ECHO; confirm if a special/stress ECHO was ordered.',
    procedureDuration: 'Typically 15 to 30 minutes.',
    reportingTimeInformation: 'Often reported same day where a cardiologist is on site; confirm timing with facility.',
    appointmentInformation: 'Frequently requires a prior appointment and specialist availability — check before visiting.',
    importantNotes: [
      'Bring your doctor’s prescription, previous ECG/ECHO reports, and medicine list.',
      'Unlike ECG (electrical), ECHO shows live ultrasound images of heart structure and valves.'
    ],
    searchAliases: ['echo', '2d echo', 'echocardiogram', 'echocardiography', 'heart ultrasound'],
    educationalSources: [
      {
        title: 'Diagnostic Services Reference Information',
        organization: 'Apollo Hospitals Patient Education',
        url: 'https://www.apollohospitals.com/'
      },
      {
        title: 'Echocardiogram Guide',
        organization: 'National Heart, Lung, and Blood Institute (NHLBI)',
        url: 'https://www.nhlbi.nih.gov/health/heart-tests'
      }
    ],
    isActive: true
  },

  // ======================== IMAGING (4) ========================
  {
    id: 'srv-xray',
    name: 'X-Ray',
    slug: 'x-ray',
    category: 'Imaging',
    shortDescription: 'Quick imaging using focused X-rays to view bones, joints, chest, or lungs.',
    fullDescription:
      'X-Ray imaging (radiography) passes a very small, brief dose of electromagnetic rays through a specific part of the body to produce images of dense structures like bones and lungs. It is one of the fastest imaging tools for fractures and chest evaluation.',
    whatItMeasures: [
      'Structural shadow images of bones, joints, chest wall, and lung fields',
      'Different body views (e.g., Chest PA view, limb AP/lateral, spine) depending on your prescription'
    ],
    commonUses: [
      'Checking suspected bone fractures, dislocations, or joint wear',
      'Evaluating chest symptoms such as persistent cough, pneumonia, or TB screening',
      'Checking kidney/bladder radiopaque stones or dental/sinus views where ordered'
    ],
    sampleOrProcedure: 'External X-Ray imaging procedure (uses a small dose of ionizing radiation).',
    howItWorks:
      'A radiographer helps position the body area being examined against a digital detector plate and asks you to stay still (or hold your breath briefly for a chest X-ray) for a fraction of a second.',
    preparation:
      'Usually requires no fasting. Remove metal jewellery, watches, keys, buttons, or wired bras over the area being imaged. Always inform the technologist if there is any possibility of pregnancy. ' +
      VARIABLE_PREP_NOTE,
    fastingRequirement: 'No fasting normally required for routine bone/chest X-rays.',
    procedureDuration: 'Typically 5 to 15 minutes including positioning.',
    reportingTimeInformation: 'Digital film and radiologist report timing confirmed by the centre.',
    appointmentInformation: 'Usually walk-in during radiology hours; confirm radiologist reporting availability.',
    importantNotes: [
      'Inform the radiographer immediately if you are pregnant or might be pregnant, so radiation precautions or alternatives are discussed.',
      'Bring your written prescription indicating the exact view and body part.'
    ],
    searchAliases: ['x-ray', 'xray', 'x ray', 'radiograph', 'chest x-ray'],
    educationalSources: [
      {
        title: 'IPHS Radiology Services Overview',
        organization: 'National Health Mission (NHM), India',
        url: 'https://www.nhm.gov.in/'
      },
      {
        title: 'X-Rays Medical Imaging Overview',
        organization: 'MedlinePlus (U.S. National Library of Medicine)',
        url: 'https://medlineplus.gov/xrays.html'
      }
    ],
    isActive: true
  },
  {
    id: 'srv-ultrasound',
    name: 'Ultrasound / USG',
    slug: 'ultrasound-usg',
    category: 'Imaging',
    shortDescription: 'Radiation-free imaging using sound waves to examine organs such as abdomen, pelvis, or pregnancy.',
    fullDescription:
      'Ultrasound (USG or Sonography) uses high-frequency sound waves rather than X-ray radiation to capture live pictures of soft tissues and fluid inside the body. Common scans include Whole Abdomen, Pelvis, KUB (kidneys-ureters-bladder), and Antenatal (pregnancy) scans.',
    whatItMeasures: [
      'Live ultrasound images of internal organs (liver, gallbladder, kidneys, spleen, bladder, pelvic organs)',
      'Size, texture, fluid pockets, stones, or blood-flow patterns (with Doppler)'
    ],
    commonUses: [
      'Evaluating abdominal pain, gallstones, kidney stones, or fatty liver',
      'Pelvic evaluation and antenatal (pregnancy) monitoring',
      'Thyroid, breast, or soft-tissue lump assessment'
    ],
    sampleOrProcedure: 'Non-invasive external ultrasound probe scan using warm/cool gel (no radiation).',
    howItWorks:
      'A sonologist/radiologist spreads clear gel over the skin and gently moves a transducer probe across the target region while viewing live images on a screen.',
    preparation:
      'Preparation depends strongly on the organ being scanned: upper abdomen/gallbladder scans often need 6–8 hours of fasting to reduce bowel gas and keep the gallbladder full, whereas pelvis/KUB/early pregnancy scans often ask you to drink water and arrive with a full bladder. ' +
      VARIABLE_PREP_NOTE,
    fastingRequirement: 'Abdomen USG: often 6–8 hrs fasting. Pelvis/KUB USG: usually full bladder (water intake), no fasting. Confirm exact scan type.',
    procedureDuration: 'Typically 15 to 30 minutes.',
    reportingTimeInformation: 'Often same day as scan once signed by radiologist/sonologist.',
    appointmentInformation: 'Usually requires a pre-booked slot and valid prescription; PC-PNDT rules apply for pregnancy scans in India.',
    importantNotes: [
      'Carry doctor prescription & valid government photo ID (mandatory for antenatal/pelvic USG under PC-PNDT guidelines in India).',
      'Do not guess fasting vs full-bladder instructions — confirm for your exact scan name when booking.'
    ],
    searchAliases: ['ultrasound', 'usg', 'sonography', 'abdomen scan', 'kub', 'anc scan', 'doppler'],
    educationalSources: [
      {
        title: 'Diagnostic Imaging & Maternal Care Standards',
        organization: 'Ministry of Health & Family Welfare (MoHFW), India',
        url: 'https://www.mohfw.gov.in/'
      },
      {
        title: 'Sonogram / Ultrasound Overview',
        organization: 'MedlinePlus (U.S. National Library of Medicine)',
        url: 'https://medlineplus.gov/ultrasound.html'
      }
    ],
    isActive: true
  },
  {
    id: 'srv-ct-scan',
    name: 'CT Scan',
    slug: 'ct-scan',
    category: 'Imaging',
    shortDescription: 'Detailed cross-sectional X-ray slices (with or without IV/oral contrast) to inspect internal organs.',
    fullDescription:
      'Computed Tomography (CT) combines rotating X-ray beams with computer reconstruction to create detailed cross-sectional (“slice”) images of the brain, chest, abdomen, bones, or blood vessels. Unlike an ordinary flat X-ray, CT shows overlapping soft tissue and deep organs in 3D detail.',
    whatItMeasures: [
      'High-resolution cross-sectional anatomical slices of targeted body regions',
      'Optional blood-vessel or organ enhancement when IV or oral contrast dye is prescribed'
    ],
    commonUses: [
      'Detailed brain, chest (HRCT), abdomen, trauma, or kidney-stone assessment',
      'Evaluating strokes, internal bleeding, tumours, or complex fractures',
      'CT angiography when blood vessels require visualisation'
    ],
    sampleOrProcedure: 'Cross-sectional X-ray scan inside a wide ring-shaped gantry (higher radiation than plain X-ray; non-contrast or contrast).',
    howItWorks:
      'You lie on a motorised table that glides smoothly through the short CT ring while images are taken quickly. If a contrast scan is prescribed, an iodine-based dye may be given via IV line or oral drink to highlight vessels/organs.',
    preparation:
      'Preparation depends on whether your prescription states Non-Contrast (NCCT) or Contrast (CECT): contrast scans commonly require fasting for 4–6 hours and a recent serum creatinine (KFT) report, plus checking allergies (iodine/contrast), diabetes medication (like metformin), asthma, or pregnancy. ' +
      VARIABLE_PREP_NOTE,
    fastingRequirement: 'Plain/NCCT: often minimal prep. Contrast/CECT: usually 4–6 hours fasting + recent creatinine/KFT check.',
    procedureDuration: 'Typically 10 to 25 minutes (longer if oral contrast prep is needed before scanning).',
    reportingTimeInformation: 'Confirmed by the imaging centre.',
    appointmentInformation: 'Usually requires prior booking, clinician prescription, and safety screening.',
    importantNotes: [
      'Always tell staff about contrast allergies, kidney problems, metformin use, or possible pregnancy.',
      'CT differs from ordinary X-ray by taking 360-degree thin slices for cross-sectional detail.'
    ],
    searchAliases: ['ct', 'ct scan', 'cat scan', 'hrct', 'ncct', 'cect', 'computed tomography'],
    educationalSources: [
      {
        title: 'CT Scan Patient Information',
        organization: 'Apollo Hospitals / Radiology Reference',
        url: 'https://www.apollohospitals.com/'
      },
      {
        title: 'CT Scans Overview & Safety',
        organization: 'MedlinePlus (U.S. National Library of Medicine)',
        url: 'https://medlineplus.gov/ctscans.html'
      }
    ],
    isActive: true
  },
  {
    id: 'srv-mri-scan',
    name: 'MRI Scan',
    slug: 'mri-scan',
    category: 'Imaging',
    shortDescription: 'Radiation-free soft-tissue imaging using strong magnetic fields and radio waves (strict metal safety screening).',
    fullDescription:
      'Magnetic Resonance Imaging (MRI) uses a powerful magnet and radiofrequency pulses (no X-ray radiation) to generate highly detailed pictures of soft tissues such as the brain, spinal cord, nerves, joints, ligaments, and internal organs. Compared to CT, MRI is slower and much more sensitive to metal objects, while excelling at soft-tissue contrast.',
    whatItMeasures: [
      'Detailed soft-tissue contrast images of brain, spine discs/nerves, joints, abdomen, or heart',
      'Optional gadolinium contrast enhancement if specifically prescribed'
    ],
    commonUses: [
      'Evaluating persistent back/neck pain, disc prolapse, brain, or nerve symptoms',
      'Assessing knee/shoulder ligament, meniscus, and cartilage injuries',
      'Specialised pelvic, liver, or vascular MRI studies'
    ],
    sampleOrProcedure: 'Magnetic field & radio-wave scan inside an MRI tunnel (no ionizing radiation; rhythmic knocking sounds during scan).',
    howItWorks:
      'After strict metal screening, you lie still on a padded table that slides into the MRI magnet. Earplugs or headphones are provided for the tapping sounds while images are captured over several sequences.',
    preparation:
      'Strict metal and implant screening is mandatory BEFORE entering the MRI room: remove all metal jewellery, hairpins, watches, keys, coins, belt buckles, and hearing aids. You must tell the technologist before booking about pacemakers, cochlear implants, aneurysm clips, metallic fragments, joint prostheses, or pregnancy, as well as any claustrophobia or contrast prescription. ' +
      VARIABLE_PREP_NOTE,
    fastingRequirement: 'Not needed for most brain/spine/joint MRIs; specialised abdominal MRI (e.g., MRCP) or IV-contrast scans may require fasting — confirm with centre.',
    procedureDuration: 'Typically 25 to 45 minutes depending on the body region and contrast sequences.',
    reportingTimeInformation: 'Confirmed by the imaging centre.',
    appointmentInformation: 'Advance appointment and mandatory MRI metal-safety questionnaire required.',
    importantNotes: [
      'Never bring metallic objects into the MRI room; disclose cardiac pacemakers, neurostimulators, aneurysm clips, or metal implants early.',
      'Let the centre know in advance if you experience claustrophobia or need recent KFT if IV gadolinium contrast is ordered.'
    ],
    searchAliases: ['mri', 'mri scan', 'magnetic resonance imaging', 'mrcp', 'brain mri', 'spine mri', 'knee mri'],
    educationalSources: [
      {
        title: 'NHS MRI Scan Safety & Preparation',
        organization: 'UK National Health Service (NHS)',
        url: 'https://www.nhs.uk/conditions/mri-scan/'
      },
      {
        title: 'MRI Scans Overview & Implant Precautions',
        organization: 'MedlinePlus (U.S. National Library of Medicine)',
        url: 'https://medlineplus.gov/mriscans.html'
      }
    ],
    isActive: true
  }
];

module.exports = {
  SERVICE_CATEGORIES,
  GENERAL_DISCLAIMER,
  VARIABLE_PREP_NOTE,
  CURATED_DIAGNOSTIC_SERVICES
};

