# Diagnostic Service Content Sources & Attribution

All educational copy in `BUILD/server/src/modules/services/serviceCatalogData.js` was authored in plain, original patient-facing language based on public health standards and established patient-education references:

| Source / Organization | Reference URL | Coverage |
|---|---|---|
| National Health Mission (NHM) — NCD Training Module for Medical Officers | https://nhm.gov.in/New-Update-2025-26/Whats-new/NCD-Medical-Officers.pdf | Diabetes, hypertension, HbA1c, lipid, kidney & cardiac screening pathways |
| Ministry of Health & Family Welfare (MoHFW) — NP-NCD Operational Guidelines | https://www.mohfw.gov.in/sites/default/files/NP-NCD%20Operational%20Guidelines.pdf | Population & facility screening protocols for FBS/RBS, KFT, ECG |
| MoHFW Clinical Establishments & Indian Public Health Standards (IPHS) | https://www.clinicalestablishments.mohfw.gov.in/ | Facility-tier diagnostic packages (CBC, LFT, Urine, X-Ray, USG) |
| Apollo Hospitals Patient Education | https://www.apollohospitals.com/ | General test explanations and imaging preparation context (ECHO, CT) |
| MedlinePlus (U.S. National Library of Medicine) | https://medlineplus.gov/lab-tests/ | Patient-friendly explanations of CBC, HbA1c, TSH, LFT, Urinalysis, ECG, X-Ray, USG, CT, MRI |
| NIDDK (NIH) | https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/diagnosis | Kidney filtration, creatinine, and eGFR concepts |
| UK NHS MRI Scan Patient Guide | https://www.nhs.uk/conditions/mri-scan/ | MRI safety screening (pacemakers, metal implants, claustrophobia) |

## Content Limitations
- Diagnostic panel compositions (e.g., whether T3/T4 accompany TSH, or exact electrolyte parameters in KFT/LFT) vary by laboratory.
- Preparation rules (fasting hours, full bladder vs fasting USG, contrast pre-screening) depend on the specific examination ordered; every service page explicitly states: *"Preparation depends on the specific examination. Please confirm with the selected diagnostic facility or your healthcare professional."*
- Facility turnaround times, prices, and availability in the local demo environment are synthetic demo records (`demo-seed.js`) unless entered by a real verified facility.

