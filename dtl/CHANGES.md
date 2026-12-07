# Swasthya MVP — Changes, Decisions & Known Issues

## 1. Modified, Added & Deleted Files (Since Phase 0 Baseline)

### Added
- [BASELINE.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BASELINE.md) — Phase 0 baseline audit of structure, installs, build/lint, Clerk/SQLite imports, and phased plan.
- [DEMO_PATH.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/DEMO_PATH.md) — Step-by-step click walkthrough from a clean seed (`npm run seed`).
- [CHANGES.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/CHANGES.md) — This summary of files, decisions, and remaining issues.
- [seed-admin.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/db/seed-admin.js) — Env-driven admin creation/update script (`npm run seed:admin`).
- [reservations.test.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/test/reservations.test.js) — `node:test` concurrency, authorization, expiry, cancel, and dispense suite.
- [trust.test.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/test/trust.test.js) — `node:test` admin verification, report/feedback scoring, and stale-guard suite.
- [TASK_SCRIPT.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/docs/validation/TASK_SCRIPT.md), [OBSERVATION_LOG.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/docs/validation/OBSERVATION_LOG.md), `docs/validation/screenshots/{before,after}/.gitkeep` — Real-user validation scaffolding (empty participant rows).

### Modified
- **Root / Config:**
  - `dtl/BUILD/package.json`, `dtl/BUILD/package-lock.json` — Removed `@clerk/express`; added `seed:admin` script.
  - `dtl/BUILD/client/package.json`, `dtl/BUILD/client/package-lock.json` — Removed `@clerk/clerk-react` and `@clerk/react`.
  - `dtl/BUILD/.env.example`, `dtl/BUILD/docker-compose.yml` — Removed Clerk keys and hardcoded Compose `JWT_SECRET`. (Local gitignored `.env`, `server/.env`, `client/.env` also updated to remove Clerk and add `VITE_ENABLE_DIAGNOSTICS=false` + `ADMIN_*` env vars.)
- **Backend (`dtl/BUILD/server/src/`):**
  - `config/constants.js` — Load `dotenv`, require `JWT_SECRET` on startup (no fallback), set `FRESHNESS.FRESH_MS = 24h` & `AGING_MS = 48h`, add `ENABLE_DIAGNOSTICS` flag.
  - `server.js` — Removed `@clerk/express` middleware.
  - `routes/api.js` — Removed `/auth/clerk/sync`, gated diagnostics behind `requireDiagnosticsEnabled` (404 when off, preserved code), required `authenticate` on `/reservations/:id/collect`.
  - `db/mongo.js` — Removed `clerk_id`; added `is_generic` + `price` + `powder` + `lowercase: true` form on `MedicineSchema`, `unit_price` + `batch_number` on `InventorySchema`, `access_secret` + `patient_nickname` on `ReservationSchema`.
  - `db/mongo-seed.js` — Fixed duplicate medicine entries, labeled demo data explicitly, seeded deliberate Fresh (`<24h`), Aging (`24-48h`), and Stale (`>48h`) inventory mix plus an unstocked medicine (`med-insulin-glargine-demo`) and `access_secret` on demo reservation.
  - `modules/auth/authController.js` — Removed `syncClerkUser` and username/email auto-admin promotion; new staff-registered facilities start as `pending` until admin verification.
  - `modules/inventory/inventoryController.js` — Escaped regex queries, projected `unit_price`, aligned freshness thresholds (`<24h`/`24-48h`/`>48h`/`unknown`), and added strict validation + duplicate rejection on `importStock`.
  - `modules/search/searchController.js` — Computed `alternatives_count`, fixed `unit_price` lookup (no fake `₹25` fallback), returned `status: 'unknown'` & `freshness: 'unknown'` for unstocked medicines, boosted exact phrase matches (e.g. Kannada `ಜ್ವರದ ಮಾತ್ರೆ`), penalized stale records and zeroed reliability boost on stale items.
  - `modules/alternatives/alternativesController.js` — Included `unit_price`, `is_generic`, `freshness`, `last_updated`, `latitude`, `longitude`.
  - `modules/reservations/reservationsController.js` — Atomic conditional `findOneAndUpdate` against `quantity - reserved_quantity >= requested`, no auto-created inventory, `crypto.randomInt` pickup codes scoped to owning facility (no fallback), random `access_secret` for guest view/cancel, idempotent cancel/reject, atomic `quantity` + `reserved_quantity` collect, minimal optional nickname only.
  - `jobs/sweeper.js` & `modules/admin/adminController.js` — Idempotent atomic expiry sweep releasing `reserved_quantity` at most once (clamped `>= 0`).
  - `modules/trust/trustController.js` — Updated reliability score computation from feedback availability/rating, reservation rejection rate, and open report penalties.
- **Frontend (`dtl/BUILD/client/src/`):**
  - `main.jsx` — Removed `SafeClerkProvider`.
  - `App.jsx` — Wired `AdminView` route & footer link without exposing admin in signup.
  - `components/Navbar.jsx` — Removed Clerk buttons; hid `& Tests` when diagnostics disabled; added admin nav pill for signed-in admins.
  - `components/AuthModal.jsx` — Removed Clerk/Google SSO UI.
  - `components/AlternativesModal.jsx` — Fixed API response keys (`generic_substitutes`, `same_medicine_in_stock_elsewhere`, `searched_medicine`) and `onReserve` payload; added error state.
  - `components/ExcelUploadModal.jsx` — Added row-level validation, duplicate detection, error table highlighting, and disabled apply when invalid rows exist.
  - `components/ReservationModal.jsx` — Removed phone input and fake fallback codes; kept optional nickname only and persisted `access_secret`.
  - `services/api.js` — Updated `createReservation`, `cancelReservation` (with `secret`), and `collectReservation` (with `facility_id`).
  - `views/PatientView.jsx` — Hid diagnostics tab behind `VITE_ENABLE_DIAGNOSTICS`; added search error banner + retry; filtered null facilities from `MapComponent`; displayed `unknown`, `fresh`, `aging`, and `stale` caution badges + exact update time + trust score + `FeedbackModal` & `ReportModal` triggers.
  - `views/MyHoldsView.jsx` — Added **Cancel Hold** (using `access_secret`), `Cancelled` badge state, and **Verify Stock** (`FeedbackModal`) action.
  - `views/FacilityView.jsx` — Hid diagnostics behind `VITE_ENABLE_DIAGNOSTICS`, replaced instant file upload with `ExcelUploadModal` preview/validation, showed real facility verification status (`Pending Admin Verification` / `Verified` / `Suspended`), displayed `unit_price` and freshness timestamps, passed `activeFacility.id` on dispense, and removed phone display on holds.
  - `views/AdminView.jsx` — Removed Clerk sign-in button and gated `loadAdminData()` on `user?.role === 'admin'`.

### Deleted
- Clerk client integration: `client/src/components/ClerkWrapper.jsx`, `client/src/services/clerkAuth.js`.
- Unused legacy SQLite Clean Architecture files (verified unreferenced in Phase 0): `server/src/adapters/*`, `server/src/application/*`, `server/src/core/*`, `server/src/infrastructure/*`, `server/src/db/seed.js`, `server/src/db/connection.js`, and `server/data/platform.db*`.

---

## 2. Key Architectural Decisions

1. **Atomic Single-Document Updates Over Multi-Document Transactions:** Local standalone MongoDB (`127.0.0.1:27017`) is not configured as a replica set, so multi-document transactions are unsupported without replica-set init. Instead, inventory holds, expiry, cancel, reject, and collect use MongoDB single-document conditional `findOneAndUpdate` transitions + rollback on insert failure.
2. **Feature-Flagged Diagnostics (`ENABLE_DIAGNOSTICS` / `VITE_ENABLE_DIAGNOSTICS`):** Diagnostic UI tabs and routes return `404 FEATURE_DISABLED` / stay hidden by default (`false`) while keeping the underlying code intact per frozen scope.
3. **Minimal Guest Hold Privacy:** Patients reserve without accounts or phone numbers (optional nickname only) and authenticate view/cancel requests via a 48-hex-char `access_secret` returned at booking and stored in `localStorage`.

---

## 3. Known Remaining Issues & What Could Not Be Verified

1. **Admin Analytics Charts Use Static Sample Trend Curves:** [AnalyticsGraphView.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/components/AnalyticsGraphView.jsx) renders static 7-day trend/category arrays (`trendData`, `categories`) alongside the live KPI counters in `AdminView.jsx`.
2. **Client-Only `api.js` Port Fallback & Unused Legacy Views:** `LandingPageView.jsx`, `AuthModal.jsx`, and `DesignThinkingPhase4Modal.jsx` remain in the repo unmounted; `oxlint` reports pre-existing unused-import/hook warnings (exit code `0`, zero errors).
3. **Notification Delivery Is Console-Logged Only:** `Notifier.send` persists `Notification` records in MongoDB and logs simulated SMS payloads to stdout (no external SMS gateway configured).
4. **Live Desktop & Mobile Browser Rendering Not Executed Automatically:** Chrome remote debugging (`DevToolsActivePort`) is not active in this environment, so `DEMO_PATH.md` was verified end-to-end against the Express + MongoDB API (`reservations.test.js`, `trust.test.js`, and clean-seed API walkthrough) plus `vite build` / `oxlint`, while live desktop (`1280×800`) and mobile (`375×812`) click-through in Chrome remains for manual browser inspection.

