# Swasthya 2.0 — Phase 0 Gap Analysis

> Audited directly against the existing codebase at [BUILD](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD) prior to any Swasthya 2.0 code edits.

---

## 1. Data Model Mapping (`BUILD/server/src/db/mongo.js`)

| Model | Current State | Swasthya 2.0 Requirement | Gap / Conflict |
|---|---|---|---|
| **Inventory** | `id`, `facility_id`, `medicine_id`, `status`, `quantity`, `reserved_quantity`, `unit_price`, `batch_number`, `updated_by`, `last_updated` | Add `last_verified_at`, `verification_method`, `verified_by`, `version`; backfill `last_verified_at = last_updated`; compute freshness strictly from `last_verified_at` | Missing verification metadata & optimistic version field; freshness currently reads `last_updated`, so imports without explicit verification would appear fresh |
| **Facility** | `id`, `name`, `type`, `address`, `latitude`, `longitude`, `location (2dsphere)`, `phone`, `hours` (`Mixed`), `status`, `reliability_score`, `verified_at`, `staff_members` | Add structured `opening_hours` (per weekday + `is_24x7` flag + `timezone: 'Asia/Kolkata'`) and required `phone` at registration | `hours` is untyped `Mixed`; registration sets a placeholder `'+918022000000'` when `phone` is omitted instead of requiring a valid phone & opening hours |
| **Reservation** | `id`, `code`, `access_secret` (plaintext hex), `user_id`, `patient_nickname`, `facility_id`, `medicine_id`, `quantity`, `status`, `reject_reason`, `hold_expires_at`, `created_at`, `confirmed_at`, `collected_at` | Add `idempotency_key` (unique), `status_history[]`, per-state timestamps (`rejected_at`, `cancelled_at`, `expired_at`), hashed access secret (`access_secret_hash`) | No `idempotency_key`; `access_secret` is stored plaintext in MongoDB; no `status_history`; holds currently start `pending` with fixed `+4h` ignoring pharmacy closing time |
| **SearchEvent** | *Does not exist* | New model: normalised query, result count, selected medicine, language, timestamp, zero personal data | Missing search intent telemetry and unmet symptom/no-result analytics |
| **Medicine** | `brand_name`, `generic_name`, `composition`, `strength`, `form`, `is_generic`, `price`, `generic_group_id`, `aliases[]` | Support exact composition-set + strength + dosage-form matching, fixed-dose combination multi-ingredient parsing, prescription flag (`requires_prescription`), pack/unit basis, and symptom/category metadata without symptom-to-product auto-recommendation | `alternativesController` matches broadly on `generic_group_id` even if strength/form differ; no structured ingredient/prescription metadata; symptom aliases like `"fever"` currently return products directly |
| **User / Others** | `User`, `GenericGroup`, `InventoryHistory`, `Service`, `FacilityService`, `Feedback`, `Report`, `StockAlert`, `AuditLog`, `Notification` | Retain; preserve `Service`/`FacilityService` behind diagnostics flag; add 90-day privacy retention anonymisation across `SearchEvent` and `Reservation` | No 90-day retention job or anonymisation fields yet |

---

## 2. Backend Route Mapping (`BUILD/server/src/routes/api.js`)

| Route Group & Endpoints | Current Behaviour | Swasthya 2.0 Gap / Conflict |
|---|---|---|
| **Health & Meta:** `GET /`, `GET /health` | Returns raw `{ status, service, version, timestamp }` | Needs envelope middleware compatibility + `/meta` or `demo_mode` indicator for `medicine_platform_demo` banner |
| **Geocoding:** `GET /geocode` | Proxies Nominatim with Bengaluru fallback | Preserved; patient manual PIN code lookup needed cleanly |
| **Auth:** `POST /auth/login`, `POST /auth/register`, `POST /auth/otp/request`, `POST /auth/otp/verify`, `POST /auth/refresh`, `GET /me`, `GET /me/reservations`, `GET /me/notifications` | Working scrypt + JWT login/register (`pending` facility on staff signup). Unwrapped JSON responses | **Conflict 1:** `/auth/register` must require `phone` & `opening_hours` for staff facilities. **Conflict 2:** Legacy OTP stub (`otp/request`, `otp/verify`) should remain deprecated or disabled cleanly; verify envelope compatibility |
| **Public Search & Discovery:** `GET /medicines`, `GET /search/medicines`, `GET /medicines/suggest`, `GET /medicines/:id/alternatives`, `GET /facilities/nearby`, `GET /facilities/:id` | Mongo regex queries + `haversineDistance`; composite score (`0.40/0.30/0.20/0.10`); broad `generic_group_id` matching; symptom aliases auto-return products | **Major gaps:** No in-memory fuzzy index; no strength-selector grouping (`dolo650` fails space-insensitive match cleanly); composite score used instead of 2-stage eligibility + patient sort (`freshest`/`nearest`/`cheapest`); no `match_reason` labels; no structured no-results / symptom `"Ask your pharmacist"` category flow; alternatives don't enforce exact ingredient set + strength + form; reliability shows raw number instead of tier + sample count; doesn't check `opening_hours` |
| **Diagnostics (Flagged):** `GET /search/services`, `GET/POST/PUT /facilities/:id/services*` | Properly gated behind `requireDiagnosticsEnabled` (`404 FEATURE_DISABLED` when off) | Compliant — preserve behind flag |
| **Facility Inventory (Staff):** `GET/POST/PUT/DELETE /facilities/:id/inventory*`, `POST .../bulk`, `POST .../import`, `PUT .../hours`, `GET .../history` | Scoped with `authenticate` + `requireFacilityStaff`. Updates `last_updated` directly; `bulkUpdate` sets `last_updated` without tracking quantity changes vs unchanged; `importStock` always refreshes `last_updated` even without verification confirmation | **Major gaps:** Must require explicit `verified_physically` flag on import (otherwise preserve or mark unverified without setting `last_verified_at`), support batch Stock Update Workspace (unchanged vs changed quantities + `version`), and support structured `opening_hours` in `PUT /facilities/:id/hours` |
| **Reservations:** `POST /reservations`, `GET /reservations/:id`, `POST /reservations/:id/cancel`, `GET /facilities/:id/reservations`, `POST /reservations/:id/confirm`, `POST /reservations/:id/reject`, `POST /reservations/code/collect` (plus `POST /reservations/:id/collect`) | Atomic `Inventory.findOneAndUpdate`, `crypto.randomInt` 6-digit code, plaintext `access_secret` query param, facility-scoped confirm/reject/collect | **Major gaps:** Wait—verify `/reservations/code/collect` route vs `/reservations/:id/collect`! **BUG/ROUTE AUDIT:** `reservations.test.js` calls `/reservations/code/collect` while `api.js` line 126 ONLY declares `/reservations/:id/collect` (`id = 'code'`!). Missing `idempotency_key`, missing `AUTO_CONFIRM_FRESH` behavior, missing closing-time cap & `CLOSING_SOON` guard, missing hashed secret (`#secret`), missing pickup-code lookup endpoint + rate limiting, missing top-3 alternative pharmacies returned on `reject`, missing reconciliation job |
| **Trust & Admin:** `POST /feedback`, `POST /reports`, `POST/DELETE /alerts`, `GET/POST /admin/*` | Feedback/report recompute `reliability_score`; admin lists/verifies/suspends facilities, resolves reports, lists stale facilities, triggers sweep, returns metrics & audit logs | **Gaps:** Admin `getMetrics` lacks `SearchEvent` & funnel metrics; needs inventory-quality drill-down endpoint (facility -> stale items); facility reliability needs sample counts/tiers; `AnalyticsGraphView` renders static mock data |

---

## 3. Frontend Screen & Component Mapping (`BUILD/client/src/`)

| Component / View | Current State | Swasthya 2.0 Gap / Conflict |
|---|---|---|
| `App.jsx` & `Navbar.jsx` | State-based `currentRole` switcher (`patient`, `facility`, `holds`, `admin`); single footer + navbar; no URL routing for `/r/:id#secret` or `/privacy` | Needs shareable link handling (`/r/:id#secret`), privacy notice page, persistent Demo Mode banner, WCAG 2.2 AA target sizes/focus styles, consistent help location |
| `PatientView.jsx` | Direct search view, language switching, GPS detection, typeahead suggestions, voice search (auto-fires immediately!), Leaflet map toggle, inline `FeedbackModal`/`ReportModal`/`AlternativesModal`/`ReservationModal` | Missing: manual PIN code entry, strength-picker step before pharmacy list, `match_reason` pills, sort selector (`Freshest`/`Nearest`/`Cheapest`), side-by-side comparison (up to 3 pharmacies), `"We heard: ..."` voice confirmation gate, `"Ask your pharmacist"` symptom category page, structured no-results fallback, patient-side initial bundle `< 200 kB` gzipped (currently `leaflet` and `xlsx` bloat main chunk to `1,011 kB` raw / `305 kB` gzipped) |
| `MyHoldsView.jsx` | Reads `localStorage` + `/me/reservations`; countdown timer; cancel & feedback | Missing `/r/:id#secret` cross-device loader, large screenshot-friendly pickup code card, collect-by vs closing time display, prescription reminder, one-tap next-best pharmacy recovery on `rejected`/`expired` |
| `AlternativesModal.jsx` | Fetches `/medicines/:id/alternatives` and renders generic substitutes + same medicine elsewhere | Needs strict composition+strength+form display, price per unit, and mandatory pharmacist/prescriber confirmation note |
| `ReservationModal.jsx` | Minimal nickname-only reservation modal; stores `access_secret` in `localStorage` | Must generate client `idempotency_key`, prevent optimistic duplicate submit on network failure (check status before retry), handle `CLOSING_SOON`, display collect-by vs closing time, pharmacy hours, prescription reminder, and shareable `/r/:id#secret` link |
| `FacilityView.jsx` & `ExcelUploadModal.jsx` | Login/Register (uses placeholder phone), Inventory table + inline status toggle + `"Confirm All Unchanged"`, Hold verification desk (`confirm`/`reject`/`collect`), Diagnostics hidden by flag, Excel preview modal | Missing: dashboard priority cards (what needs attention), editable Stock Update Workspace (`Verify unchanged` + changed-rows review + single batch submit), verification queue ordered `stale -> low -> active holds`, expiry-sorted reservation queue, pickup code lookup (`find by code`), physical verification confirmation checkbox on Excel import, required `phone` + `opening_hours` editor |
| `AdminView.jsx` & `AnalyticsGraphView.jsx` | Tabs for analytics, approvals, reports, stale, catalog, audit | `AnalyticsGraphView` contains **hardcoded mock arrays** (`trendData`, `categories`); lacks drill-down from stale facility to stale medicines list; reliability shown as single `%` without sample tier/count |
| `i18n/translations.js` | `226` synchronized keys (`en`, `kn`, `hi`) | Must preserve 100% key parity as Swasthya 2.0 UI strings are added; never translate medicine names or compositions |

---

## 4. Dead / Legacy Code & Conflicts Identified

1. **Unmounted / Dead Frontend Files (`client/src/`):**
   - `views/LandingPageView.jsx` — unmounted in `App.jsx`; has unused icon lint warnings.
   - `components/AuthModal.jsx` — unmounted in `App.jsx`; superceded by inline auth in `FacilityView.jsx` / `AdminView.jsx`.
   - `components/DesignThinkingPhase4Modal.jsx` — intentionally detached earlier; dead code left on disk.
   - `assets/hero.png`, `assets/react.svg`, `assets/vite.svg` — verify usage during Phase 7 cleanup.
2. **Legacy / Ad-Hoc Test & Utility Scripts (`BUILD/`):**
   - `server/src/test-api.js`, `server/test/verify-system.js`, `test-e2e-user-flow.js`, `test-real-flow.js` — ad-hoc console scripts hitting port `5000` or hardcoded `medicine_platform`, superseded by `node:test` suites.
3. **Database Isolation Conflict:**
   - Existing `BUILD/server/test/reservations.test.js` and `trust.test.js` load `.env` directly (`MONGODB_URI` pointing at `medicine_platform`), meaning running tests modifies `medicine_platform` (even if suffixed docs clean up). **Resolution:** Isolate all tests onto `medicine_platform_test` and isolate demo seeding/reset/run strictly onto `medicine_platform_demo`.
4. **Main Bundle Size Conflict:**
   - Current `vite build` output (`dist/assets/index-*.js`) is **`1,011.64 kB` (`305.37 kB` gzipped)** because `MapComponent.jsx` eagerly imports `leaflet`/`react-leaflet` and `ExcelUploadModal.jsx` eagerly imports `xlsx`, and `App.jsx` eagerly imports `FacilityView` / `AdminView`. Swasthya 2.0 requires lazy-loading `xlsx`, `leaflet`, and staff/admin routes to bring initial patient JS **under `200 kB` gzipped**.
5. **Test Suite Environment Notes:**
   - Playwright and `@axe-core/playwright` are not yet installed in `BUILD` (`npx playwright --version` failed). Edge (`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`) exists on host; Chromium/Playwright should be installed cleanly in Phase 3 for headless viewport verification.

