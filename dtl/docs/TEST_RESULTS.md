# Swasthya 2.0 — Final Verification & Test Results

All metrics below come strictly from observed executions against `medicine_platform_test` and `medicine_platform_demo` (operational DB `medicine_platform` untouched).

---

## 1. Static Checks, Build & i18n

| Check | Command | Outcome | Observed Result |
|---|---|---|---|
| **TypeScript Check** | `.\client\node_modules\.bin\tsc.cmd -p .\client\tsconfig.json --noEmit` | **PASS** | `0` type errors across `client/tsconfig.json`. |
| **Production Build & Splitting** | `npm run vercel-build` (repo root) | **PASS** | `vite v8.3.5` built in `618ms`; entry `dist/assets/index-C0L601Cw.js` = `478.25 kB` (`136.57 kB` gz Vite / `132.33 kB` gz MiB-normalized `< 200 kB`). Lazy chunks: `ServicesPage-D2w69jAf.js` (`2.04 kB` gz), `ServiceDetailPage-CarBleYr.js` (`5.76 kB` gz), `MapComponent-Cq9ATXav.js` (`47.12 kB` gz), `xlsx-Sx6neS5-.js` (`141.18 kB` gz), `FacilityView-DuLIn2o3.js` (`14.34 kB` gz), `AdminView-CnR_sFQp.js` (`8.64 kB` gz). |
| **Lint** | `npm run lint` | **PASS** | `oxlint` exited `0` (`0` errors; non-blocking warnings remain). |
| **Translation Parity** | `npm run test:i18n` | **PASS** | `290 synchronized keys across en, kn, hi.` |

---

## 2. Backend Unit & Integration Suite (`npm test`, 50/50 Passed)

Duration: `3012.08ms` (`50 pass, 0 fail, 0 skipped`). Includes all prior 10 suites plus:
- `serverless-handler.test.js` (`2/2`): Tests `BUILD/api/index.js`, `dtl/api/index.js`, and root `api/index.js`; verifies `/api/v1/health` and `/api/v1/search/medicines?q=paracetamol` succeed cleanly even if `JWT_SECRET` is unset in `VERCEL=1` mode while `/api/v1/me` fails safely with `503 AUTH_CONFIG_ERROR`.
- `diagnostic-services.test.js` (`6/6`): Exact `14` curated services across `5` categories, abbreviation/category search (`CBC`, `MRI`), availability freshness evaluator (`UNVERIFIED`, `STALE`), `"Price not provided by facility"` fallback, appointment request deduplication + SHA-256 secret IDOR checks + cancellation, and strict staff/admin RBAC.
- `search-alternatives.test.js` (`6/6`): Includes `/facilities/nearby` outside-25 km fallback so verified pharmacies always display nearest-first.
- `availability.test.js` (`8/8`): freshness strictly from `last_verified_at`, missing row -> `unknown`, inconsistent counts -> `needs_confirmation`, `CLOSING_SOON` `<60m`, closing-time cap.
- `auth.test.js` (`3/3`): role & password validation, no admin self-registration, `/admin` RBAC enforcement.
- `reservations.test.js` (`7/7`): concurrency race on last unit (`1` succeeds, `1` fails), zero inventory auto-creation, facility-scoped pickup codes, cancel + sweeper once-only stock release, collect consistency.
- `domain-core.test.js` (`6/6`): `idempotency_key` deduplication, `AUTO_CONFIRM_FRESH=false` manual confirm without expiry extension, reject + 3 alternatives, CSV physical-verification preservation, reconciler drift repair, idempotent migration.
- `trust.test.js` (`3/3`): unverified exclusion, report + feedback trust scoring, stale (`>48h`) guardrail.
- `search-alternatives.test.js` (`5/5`): `dolo 650`/`paraceta`/`dolo650` matching without strength merging, `"Ask your pharmacist"` symptom routing, strict no-results payload, strict FDC composition matching, stage-2 sort.
- `retention-i18n.test.js` (`2/2`): `en`/`kn`/`hi` parity + 90-day privacy retention anonymisation.
- `phase2-foundation.test.js` (`5/5`): `facilityId` hijack prevention + admin approval gate, pending facility stock block (Scenario 8 backend), lazy expiry on `/medicines/:id` + `.ics` download, `CRON_SECRET` enforcement on `/maintenance`, persistent MongoDB `RateLimitBucket`.
- `demo-seed.test.js` (`2/2`): repeated `demo:reseed` identical snapshot determinism + exact F1–F4 counts/freshness/reserved invariants (`354` inventories, `4+6=10` Amlodipine reserved).
- `serverless-handler.test.js` (`1/1`): `api/index.js` serves `/api/v1/health` with `VERCEL=1`, `setInterval` disabled, security headers active.

---

## 3. End-to-End Playwright, Responsive, Keyboard & Accessibility Suites (`npm run test:e2e`, 6/6 Passed)

1. `e2e-patient.playwright.mjs`: Search `paracetamol`, `/medicine/:id`, separate Stock Status & Freshness pills, `Reserve medicine`, `/r/:id#secret` in isolated browser context, cancel -> `Find this medicine at another pharmacy`; `360×800` & `1280×800` zero horizontal overflow.
2. `e2e-staff.playwright.mjs`: `/staff` login, 10-row verify/edit with review confirmation modal, pickup lookup & dispense, CSV cross-facility reject + verified commit, `360×800` zero overflow.
3. `e2e-admin.playwright.mjs`: `/admin` live metrics, verify/suspend + audit log verification, `Staff Access` tab, facility stale drill-down, `360×800` zero overflow.
4. `e2e-quality-axe.playwright.mjs`: Bundle budget `< 200 kB` gz (`132.33 kB`), Demo DB count (`4 / 90 / 354`), `@axe-core/playwright` (`0` critical/serious WCAG 2.2 AA violations), `>= 44px` primary touch targets, `/privacy` route.
5. `e2e-demo-scenarios.playwright.mjs`: Full scripted **Scenarios 1–8** against `medicine_platform_demo`, keyboard-only patient journey (`Tab`/`Enter`), PWA `manifest.webmanifest` check, and `0` horizontal overflow across **`360×800`, `375×812`, `390×844`, `768×1024`, `1280×800`**.
6. `e2e-services-audio.playwright.mjs`: Web Speech voice search (unsupported browser fallback, permission denied, empty speech, start/stop toggle, editable transcript confirmation), `/services` 14-service catalog & category/keyword search, `/services/srv-cbc` educational content & disclaimer, `/services/srv-mri-scan` facility comparison & appointment request/cancel lifecycle, plus `@axe-core/playwright` WCAG check (`0` critical/serious violations at `360×800`).

---

## 4. Not Run / Blocked Checks

- **Lighthouse CLI (`npx lighthouse`):** Timed out after `120s` in the local headless Edge sandbox; scores are intentionally omitted rather than estimated.
- **Live Vercel Cloud Preview Deployment:** Skipped because `vercel` CLI and `VERCEL_TOKEN` credentials are not present in this environment.
- **Human Usability Sessions:** [OBSERVATION_LOG.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/docs/validation/OBSERVATION_LOG.md) remains intentionally blank pending real participant testing.

