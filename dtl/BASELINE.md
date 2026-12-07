# Phase 0 — Baseline Inspection

> Recorded before any MVP refactoring edits (`Phase 0 - Baseline`, no code changes).

## 1. Repository Structure

- **Repository root:** `dtl/` (`c:\Users\bsg\Desktop\dtl_temp\dtl`)
  - `docs/` — Phase 4 presentation & SVG prototype assets (`docs/prototype_assets/*.svg`)
  - `scripts/`, `tools/` — Python asset/seed helper scripts
  - `BUILD/` — Application root (`100` non-`node_modules`/non-`dist` source/config files)
    - `BUILD/client/` — React 19 + Vite frontend (`src/App.jsx`, `src/main.jsx`, `src/components/*`, `src/views/*`, `src/services/*`, `src/i18n/translations.js`)
    - `BUILD/server/` — Express + Mongoose backend (`src/server.js`, `src/routes/api.js`, `src/modules/*`, `src/middleware/auth.js`, `src/jobs/sweeper.js`, `src/db/mongo.js`, `src/db/mongo-seed.js`, `src/db/clean-demo-data.js`, `src/config/constants.js`)
    - `BUILD/server/src/{adapters,application,core,infrastructure}/` & `src/db/seed.js` — Legacy/unused SQLite Clean Architecture skeleton
    - `BUILD/server/test/verify-system.js`, `BUILD/server/src/test-api.js`, `BUILD/test-e2e-user-flow.js`, `BUILD/test-real-flow.js` — Existing verification scripts
    - `BUILD/Dockerfile`, `BUILD/docker-compose.yml` — Containerization config

## 2. Dependency Versions & Entrypoints

- **Runtime:** Node.js `v24.22.1`, npm `11.19.1`
- **Root `BUILD/package.json`:** Entrypoint `server/src/server.js` (`start`, `server`, `dev:server`, `client`, `build:client`, `seed`, `clean:data`, `test:api`). Dependency: `@clerk/express ^2.1.83`.
- **Server `BUILD/server/package.json`:** Main `src/server.js`. Dependencies: `cors ^2.8.5`, `dotenv ^16.4.5`, `express ^4.21.2`, `jsonwebtoken ^9.0.2`, `mongodb ^7.7.0`, `mongoose ^9.11.4`, `multer ^1.4.5-lts.1`, `xlsx ^0.18.5`.
- **Client `BUILD/client/package.json`:** Entrypoint `src/main.jsx` -> `src/App.jsx` (Vite dev port `3000`, proxy `/api` -> `http://localhost:5000`). Dependencies: `@clerk/clerk-react ^5.61.11`, `@clerk/react ^6.18.1`, `leaflet ^1.9.4`, `lucide-react ^1.61.0`, `react ^19.3.1`, `react-dom ^19.3.1`, `react-leaflet ^5.0.0`, `xlsx ^0.18.5`. DevDependencies: `@types/react ^19.3.0`, `@types/react-dom ^19.3.0`, `@vitejs/plugin-react ^6.1.2`, `oxlint ^1.88.0`, `vite ^8.3.4`.

## 3. Baseline Install, Build & Lint Results

- `npm install` (root `BUILD`): **PASS** (exit `0`, 30 packages, 0 vulnerabilities).
- `npm install --prefix server`: **PASS** (exit `0`, 21 packages).
- `npm install --prefix client`: **PASS** (exit `0`, 10 packages; npm warning about `@clerk/shared@3.48.0` postinstall).
- `npm run build:client` (`vite build`): **PASS** (exit `0`, 2042 modules transformed in `1.08s`; chunk warning: `dist/assets/index-Bwm65fsS.js` is `952.77 kB > 500 kB`).
- `npm run lint --prefix client` (`oxlint`): **PASS with warnings** (exit `0`; unused imports/vars and hook warnings across `Navbar.jsx`, `FeedbackModal.jsx`, `App.jsx`, `MapComponent.jsx`, `DesignThinkingPhase4Modal.jsx`, `ClerkWrapper.jsx`, `LandingPageView.jsx`, `PatientView.jsx`, `FacilityView.jsx`).
- **Server syntax check** (`node --check server/src/server.js`): **PASS** (exit `0`). Note: `server/package.json` has no `lint` script configured.

## 4. Clerk & Legacy SQLite Audit (Not Deleted in Phase 0)

### Clerk References
- **Packages:** `@clerk/express` (`BUILD/package.json`), `@clerk/clerk-react` & `@clerk/react` (`BUILD/client/package.json`).
- **Env / Docker:** `BUILD/.env`, `BUILD/server/.env`, `BUILD/client/.env`, `BUILD/docker-compose.yml` (`CLERK_PUBLISHABLE_KEY`, `VITE_CLERK_PUBLISHABLE_KEY`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`).
- **Client source:** `client/src/main.jsx` (`SafeClerkProvider`), `client/src/components/ClerkWrapper.jsx`, `client/src/components/Navbar.jsx` (`SafeUserButton`, `useSafeUser`), `client/src/services/clerkAuth.js`, `client/src/components/AuthModal.jsx`, `client/src/views/AdminView.jsx` (`SafeSignInButton`).
- **Server source:** `server/src/server.js` (`@clerk/express` middleware), `server/src/routes/api.js` (`POST /auth/clerk/sync`), `server/src/modules/auth/authController.js` (`syncClerkUser`), `server/src/db/mongo.js` (`clerk_id` field). (Also mentioned in legacy SQLite `core/entities/User.js`, `infrastructure/database/Schema.js`, `adapters/repositories/SqliteUserRepository.js`.)

### Legacy SQLite / Clean Architecture Imports
- Scan of all `.js` files in `BUILD/server/src` confirms **zero active runtime files** (`server.js`, `routes/api.js`, `modules/*`, `middleware/auth.js`, `jobs/sweeper.js`, `db/mongo.js`, `db/mongo-seed.js`) import `adapters/`, `application/`, `core/`, `infrastructure/`, `sqlite`, or `db/seed.js`.
- Only legacy files import one another (`application/use-cases/search/*` -> `core/*`, `db/seed.js` -> `db/connection.js`, `infrastructure/database/DatabaseConnection.js` -> `Schema.js`). Note: `db/connection.js` is a 4-line MongoDB re-export shim (`module.exports = require('./mongo')`).

## 5. Confirmed Failures & Gaps to Fix

1. **Auth & Admin Security (Phase 1):** `constants.js` has a hardcoded fallback `JWT_SECRET`; `authController.js` auto-promotes `bgouri556` / `admin` identifiers to `admin` role on login; Clerk packages and routes remain wired; `mongo-seed.js` seeds `admin` with hardcoded password `'password123'` rather than env/dedicated admin seed control.
2. **Demo Path Search / Alternatives / Freshness / Import (Phase 2):**
   - `AlternativesModal.jsx` reads `same_composition_alternatives` / `nearest_stock_same_medicine` / `queried_medicine` and expects `onReserve`, while `alternativesController.js` returns `generic_substitutes` / `same_medicine_in_stock_elsewhere` / `searched_medicine` and `PatientView.jsx` passes `onSelectAlternative`.
   - `searchController.searchMedicines` never populates `alternatives_count` (button never renders in `PatientView`).
   - `InventorySchema` lacks `unit_price` and `batch_number` (stripped by Mongoose strict mode) and `getFacilityInventory` omits `unit_price`.
   - `addItem` and `importStock` build `new RegExp` with unescaped user strings.
   - `PatientView` treats missing inventory inconsistently / `searchMedicines` skips medicines without inventory; freshness buckets in `constants.js` (`12h` / `48h`) and `searchController.js` (`Updated recently` fallback) do not match `<24h Fresh`, `24-48h Aging`, `>48h Stale`, `none Unknown`, and UI does not show exact update timestamp or warn on stale stock.
   - Excel/CSV import commits immediately without preview/validation/duplicate checks.
   - Diagnostics tab/mode is still visible in `PatientView` and `FacilityView` despite being out of MVP scope (needs feature flag hiding without deleting).
3. **Reservations & Concurrency (Phase 3):**
   - `createReservation` auto-creates `quantity: 50` inventory if missing, does not atomically check `quantity - reserved_quantity >= requested`, and discards `patient_name` / `patient_phone`.
   - `collectReservation` falls back to any random recent `pending` reservation across facilities if a wrong code is entered, and is unprotected (`optionalAuth`); `/confirm` and `/reject` lack `requireFacilityStaff`.
   - `cancelReservation` crashes (`req.user.id`) when called without auth and lacks a per-reservation secret token for guest patients.
   - `rejectReservation` / `cancelReservation` decrement `reserved_quantity` without clamping at `0` (`Math.max(0, ...)`), and sweeper / cancel / reject idempotency is not enforced via conditional status transitions.
4. **Trust Loop & Admin Verification (Phase 4):**
   - `FeedbackModal.jsx` and `ReportModal.jsx` are not mounted in `PatientView.jsx` / `MyHoldsView.jsx`.
   - `AdminView.jsx` is not mounted in `App.jsx` (and its analytics use hardcoded mock arrays).
   - `searchMedicines` mixes `reliability_score` into composite score without demoting/guarding stale stock; staff registration auto-verifies (`status: 'verified'`) instead of requiring admin verification (or allowing admin verification workflow cleanly).
5. **Demo Readiness & Validation Scaffolding (Phases 5–6):**
   - `mongo-seed.js` seeds all inventory as fresh (`now`), with no aging/stale demo mix and no explicit `"demo data"` labeling.
   - No `DEMO_PATH.md`, `CHANGES.md`, or `docs/validation/` scaffolding yet.

## 6. Phased Plan

- **Phase 1:** Remove Clerk completely, enforce `JWT_SECRET` from env on startup, remove auto-admin promotion, move admin seeding to env-controlled seed, remove unused legacy SQLite Clean Architecture files.
- **Phase 2:** Hide diagnostics behind a feature flag, fix `AlternativesModal` contract + `alternatives_count`, expose `unknown` status for unstocked medicines, fix `unit_price` schema/projection + regex escaping, implement `<24h` / `24-48h` / `>48h` / `Unknown` freshness with exact timestamp and stale caution, add spreadsheet import preview & row validation.
- **Phase 3:** Atomic conditional reservation updates, crypto-secure pickup codes scoped to facility (no fallback), random `access_secret` for guest view/cancel, idempotent cancel/expiry release, minimal optional nickname only, `node:test` concurrency/security suite.
- **Phase 4:** Wire `FeedbackModal`, `ReportModal`, and `AdminView` (without Clerk), ensure stale records never appear fresh regardless of reliability score, enforce admin facility verification (`verified` only in patient search).
- **Phase 5:** Update demo seed with fresh/aging/stale demo records clearly labeled `"demo data"`, verify `en`/`kn`/`hi` key parity on demo path, polish loading/empty/error states, write `DEMO_PATH.md` and verify desktop + mobile.
- **Phase 6:** Create `docs/validation/` (task script, empty observation log template, before/after screenshot folder) and `CHANGES.md`.

