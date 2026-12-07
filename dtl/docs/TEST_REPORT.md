# Swasthya 2.0 — Test & Verification Report

Generated strictly from observed runs after the final Phase 7 migration, isolated against `medicine_platform_test` and `medicine_platform_demo` (operational DB `medicine_platform` untouched).

---

## 1. Automated Verification Summary (Final Phase 7 Run)

| Check | Command | Result | Observed Details |
|---|---|---|---|
| **Client Build & Code Splitting** | `npm run build:client` | **PASS** | `vite v8.3.5` built in `1.08s`; initial entry JS `dist/assets/index-CwoL0-BD.js` = `452.13 kB` (`130.73 kB` gzipped reported by Vite; `126.61 kB` gzipped MiB-normalized by bundle audit, `< 200 kB`); lazy chunks: `MapComponent-DE2TaWcJ.js` (`46.44 kB` gz), `xlsx-Sx6neS5-.js` (`141.18 kB` gz), `FacilityView-DswVyVwp.js` (`10.89 kB` gz), `AdminView-D-ccD_WH.js` (`6.22 kB` gz). |
| **Client Lint** | `npm run lint` | **PASS** | `oxlint` exited `0` (0 errors; non-blocking existing React/unused-var warnings remain). |
| **Demo Database Reset & Reseed** | `npm run demo:reseed` | **PASS** | Cleared all 15 collections in `medicine_platform_demo`; seeded `4` facilities, `90` medicines, `348` inventory records (`demoPickupCode: '822617'`). |
| **i18n Key Parity** | `npm run test:i18n` | **PASS** | `250 synchronized keys across en, kn, hi.` |
| **Server Unit & Integration (`node:test`)** | `npm test` | **PASS** | `34` tests, `34` pass, `0` fail, `0` cancelled, `0` skipped (`2831.41ms`). Suites: `availability.test.js`, `auth.test.js`, `reservations.test.js`, `domain-core.test.js`, `trust.test.js`, `search-alternatives.test.js`, `retention-i18n.test.js`. |
| **Patient E2E (`1280x800` & `375x812`)** | `node server/test/e2e-patient.playwright.mjs` | **PASS** | Search (`paracetamol`), strength selector (`Dolo 650`), 4-hour pass creation (`902091`), isolated-context `/r/:id#secret` view/cancel, mobile viewport check. |
| **Pharmacy Staff E2E** | `node server/test/e2e-staff.playwright.mjs` | **PASS** | 10-row stock batch update, pickup lookup & dispense, CSV cross-facility row rejection + verified import commit. |
| **Admin E2E** | `node server/test/e2e-admin.playwright.mjs` | **PASS** | Live search/reservation metrics render, verify + suspend + audit log verification, facility stale-stock drill-down. |
| **Accessibility (`@axe-core/playwright`) & Quality** | `node server/test/e2e-quality-axe.playwright.mjs` | **PASS** | `0` critical/serious WCAG 2.2 AA violations on Patient Search, Privacy Notice (`/privacy`), and Demo Mode banner; bundle budget & demo DB counts verified. |

---

## 2. Usability Evidence

- Validation protocol & participant script: [TASK_SCRIPT.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/docs/validation/TASK_SCRIPT.md)
- Participant observation log: [OBSERVATION_LOG.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/docs/validation/OBSERVATION_LOG.md) (left blank awaiting real human usability sessions; no synthetic observations added).
