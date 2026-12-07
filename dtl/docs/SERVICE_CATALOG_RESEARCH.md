# Swasthya 2.0 — Diagnostic Service Catalogue Research (`14` Curated MVP Services)

## 1. Scope & Purpose
Swasthya's diagnostic module stays intentionally focused on **14 high-utility diagnostic services** across **5 categories** (`Blood Tests`, `Organ Function`, `Urine`, `Cardiac`, `Imaging`) aligned with India's National Essential Diagnostics List (NEDL) and Indian Public Health Standards (IPHS) tiers (Sub-Centre/AAM, PHC, CHC, and District/Sub-District Hospital).

- **No diagnosis or treatment advice:** Every page explains what a test measures, why clinicians commonly order it, sample/procedure flow, and preparation questions to confirm—never telling a patient which test they personally need.
- **Separation of general knowledge vs. facility availability:** Master educational content lives in `Service` (`services` collection); facility availability, freshness, pricing, turnaround time, and appointment rules live separately in `FacilityService`.

## 2. The 14 Curated Services & Categories

| # | Category | Service Name | Public Tier Availability (IPHS / NHM Guidance) | Key Preparation / Safety Highlight |
|---:|---|---|---|---|
| 1 | Blood Tests | Complete Blood Count (CBC) | PHC, CHC, DH | Generally no fasting needed for CBC alone. |
| 2 | Blood Tests | Blood Sugar Test (FBS / RBS) | Sub-Centre, PHC, CHC, DH | FBS requires 8–12h overnight fast (water only); RBS does not. |
| 3 | Blood Tests | HbA1c | CHC, SDH, DH (NCD clinics) | Generally no fasting required; reflects ~2–3 month average glucose. |
| 4 | Blood Tests | Lipid Profile | CHC, SDH, DH | Fasting (9–12h) depends on lab protocol & clinical request. |
| 5 | Blood Tests | Thyroid Profile (TSH) | CHC, SDH, DH | Confirm if T3/T4 are included and when to take thyroid pills/biotin. |
| 6 | Organ Function | Liver Function Test (LFT) | CHC, SDH, DH | Measures bilirubin, ALT/SGPT, AST/SGOT, ALP; fasting varies by panel. |
| 7 | Organ Function | Kidney Function Test (KFT) | CHC, SDH, DH | Measures creatinine, urea, electrolytes (eGFR where supported). |
| 8 | Urine | Urine Routine Examination | Sub-Centre, PHC, CHC, DH | Clean-catch midstream urine sample; no fasting needed. |
| 9 | Cardiac | ECG | 24x7 PHC, CHC, DH | Non-invasive skin electrodes; no blood draw or fasting; avoid chest lotion. |
| 10 | Cardiac | 2D Echocardiography (ECHO) | DH / Cardiology Centres | Ultrasound heart imaging showing chambers, valves & ejection fraction (differs from electrical ECG). |
| 11 | Imaging | X-Ray | CHC, SDH, DH | Quick bone/chest view; remove metal near region & disclose possible pregnancy. |
| 12 | Imaging | Ultrasound / USG | CHC (FRU), DH | Sound waves (no radiation); abdomen often needs fasting while pelvis/KUB needs full bladder; PC-PNDT ID rules apply. |
| 13 | Imaging | CT Scan | DH / PPP / Tertiary Centres | Cross-sectional X-ray slices; contrast scans often require fasting + recent KFT/creatinine & allergy screening. |
| 14 | Imaging | MRI Scan | DH / Medical College / Tertiary | Magnetic fields & radio waves (no X-ray radiation); strict metal/pacemaker/implant & claustrophobia screening required. |

