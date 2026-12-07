# Swasthya — Public Healthcare Medicine Availability Platform

**Academic Project Report (Design Thinking Lab)**  
**Project Name:** Swasthya — Public Healthcare Medicine Availability Platform (`medicine-availability-platform`)  
**Workspace Root:** [dtl](file:///c:/Users/bsg/Desktop/dtl_temp/dtl) | **Application Build:** [BUILD](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD)  
**Latest Verified Commit:** `96557df` (`phase 6: add validation scaffolding and CHANGES.md`)

---

## Abstract

Out-of-stock essential medicines fo
rce patients—especially low-income and chronic-care citizens—to travel blindly across multiple pharmacies, pay marked-up brand prices when affordable generics exist nearby, or encounter unreliable online stock listings. **Swasthya** is a full-stack web MVP (React 19 + Vite frontend, Express + Mongoose REST API, MongoDB database) developed under the Design Thinking Lab (DTL) curriculum to bridge real-time pharmacy inventory transparency with patient-first accessibility. Patients search without creating accounts (supporting English, Kannada, Hindi, voice input, and symptom/vernacular aliases), inspect explicit stock freshness brackets (`<24h Fresh`, `24–48h Aging`, `>48h Stale`, or `Unknown`), discover generic equivalents (such as *Pradhan Mantri Jan Aushadhi* formulations), lock atomic **4-hour zero-fee digital hold passes** using minimal data (optional nickname only), and submit availability verification feedback or inaccuracy reports that dynamically update each facility's reliability score.

---

## 1. Problem Statement & Design Objectives

### 1.1 Real-World Problem
1. **Blind Pharmacy Hopping:** Citizens often discover a prescribed medicine is unavailable only after traveling to a store.
2. **Stale Data & False Confidence:** Static directories show "in stock" indefinitely without disclosing when stock was last verified by staff.
3. **Affordability & Brand Lock-In:** Patients unaware of identical-salt *Jan Aushadhi* generics purchase higher-priced branded drugs.
4. **Language & Login Friction:** Requiring patient registration, OTP hurdles, or English-only interfaces excludes urgent users and regional-language speakers.
5. **Lack of Counter Accountability:** Without atomic holds or post-visit feedback, stock vanishes en route and inaccurate pharmacies face no ranking penalty.

### 1.2 Frozen MVP Scope & Non-Goals
- **Patients (No Login Required):** Search medicines by brand, salt, symptom, or Kannada/Hindi alias; view distance, price, freshness timestamp, and trust badge; compare generic alternatives; view GIS directions; place 4-hour holds (optional nickname only); cancel holds privately; submit availability feedback or inaccuracy reports.
- **Facility Staff (Email/Username + Password):** Register pharmacy/PHC/Jan Aushadhi facility, manage stock statuses and unit prices, bulk-refresh inventory timestamps, preview and validate Excel/CSV spreadsheets before commit, and confirm/reject/dispense 6-digit pickup codes.
- **Platform Admin (Env/Script-Seeded Only):** Verify newly registered (`pending`) facilities so only admin-verified facilities rank in patient search, resolve/dismiss patient reports, monitor stale (`>48h`) inventories, manage master medicines, and review audit logs.
- **Diagnostics Module (Out of MVP Scope):** Existing diagnostic test tracking code is preserved cleanly behind `ENABLE_DIAGNOSTICS=false` / `VITE_ENABLE_DIAGNOSTICS=false` (`404 FEATURE_DISABLED` on backend, hidden from navigation/tabs on frontend) rather than deleted.

---

## 2. System Architecture & Technology Stack

```mermaid
flowchart LR
    U["Patient / Staff / Admin Browser<br/>React 19 + Vite (Port 3000)"] -->|"/api/v1 proxy"| E["Express REST API<br/>Node.js (Port 5000)"]
    E -->|"Mongoose 9 ODM"| M[("MongoDB<br/>medicine_platform")]
    E -->|"Nominatim HTTP"| N["OpenStreetMap<br/>Geocoder"]
    U -->|"Tiles"| OSM["OpenStreetMap<br/>Leaflet Map"]
    S["60s Background Sweeper<br/>setInterval"] -->|"Idempotent Expiry"| M
    E -->|"Simulated SMS Payload"| L["Console & Notification<br/>Collection"]
```

### 2.1 Observed Technology Stack

| Layer | Technologies & Verified Package Versions | Entrypoints & Responsibilities |
|---|---|---|
| **Frontend SPA** | `react ^19.3.1`, `react-dom ^19.3.1`, `vite ^8.3.4` (`vite v8.3.5` runtime), `@vitejs/plugin-react ^6.1.2`, `lucide-react ^1.61.0`, `oxlint ^1.88.0` | [main.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/main.jsx), [App.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/App.jsx), dev port `3000` ([vite.config.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/vite.config.js)) |
| **GIS & Visualization** | `leaflet ^1.9.4`, `react-leaflet ^5.0.0`, OpenStreetMap Nominatim `/api/v1/geocode` | [MapComponent.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/components/MapComponent.jsx) |
| **Backend API** | `express ^4.21.2`, `cors ^2.8.5`, `dotenv ^16.4.5`, `jsonwebtoken ^9.0.2`, `multer ^1.4.5-lts.1` | [server.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/server.js), [api.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/routes/api.js), port `5000` |
| **Database & ODM** | `mongodb ^7.7.0`, `mongoose ^9.11.4` (`medicine_platform` DB on `127.0.0.1:27017`) | [mongo.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/db/mongo.js) (14 schemas, `2dsphere` & text indexes) |
| **Spreadsheet Tooling** | SheetJS `xlsx ^0.18.5` (client parsing + server export/import support) | [ExcelUploadModal.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/components/ExcelUploadModal.jsx), [inventoryController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/inventory/inventoryController.js) |
| **Testing & Automation** | Built-in `node:test` + `node:assert/strict` | [reservations.test.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/test/reservations.test.js), [trust.test.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/test/trust.test.js) |

### 2.2 Modular Directory Layout
- **Frontend (`BUILD/client/src/`):**
  - **Views:** `PatientView.jsx`, `MyHoldsView.jsx`, `FacilityView.jsx`, `AdminView.jsx` (+ unmounted `LandingPageView.jsx`)
  - **Components:** `Navbar.jsx`, `MapComponent.jsx`, `AlternativesModal.jsx`, `ReservationModal.jsx`, `FeedbackModal.jsx`, `ReportModal.jsx`, `ExcelUploadModal.jsx`, `AnalyticsGraphView.jsx` (+ unmounted `AuthModal.jsx`, `DesignThinkingPhase4Modal.jsx`)
  - **Services & i18n:** `services/api.js`, `i18n/translations.js` (`226` keys across `en`, `kn`, `hi`)
- **Backend (`BUILD/server/src/`):**
  - **Config & Middleware:** `config/constants.js`, `middleware/auth.js`
  - **Database & Seeds:** `db/mongo.js`, `db/mongo-seed.js`, `db/seed-admin.js`, `db/clean-demo-data.js`
  - **Domain Modules:** `modules/auth/`, `modules/search/`, `modules/alternatives/`, `modules/inventory/`, `modules/reservations/`, `modules/trust/`, `modules/admin/`, `modules/notifications/`
  - **Background Job:** `jobs/sweeper.js`

---

## 3. Database Design & Indexing Strategy

Implemented in [mongo.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/db/mongo.js) with 14 Mongoose collections:

| Collection / Model | Key Fields & Constraints | Purpose |
|---|---|---|
| `User` | `id` (unique), `username`, `email`, `password_hash`, `role` (`patient`/`staff`/`admin`), `language` | Staff and admin credentials; `scrypt` salted hashes |
| `Facility` | `id`, `name`, `type` (`govt_hospital`/`phc`/`chc`/`jan_aushadhi`/`private_pharmacy`/`diagnostic_center`), `location` (`2dsphere` GeoJSON `Point`), `status` (`pending`/`verified`/`suspended`), `reliability_score`, `staff_members[]` | Store directory, ownership RBAC, verification gate, trust score |
| `GenericGroup` | `id`, `name`, `description` | Links branded drugs to *Jan Aushadhi* / generic equivalents |
| `Medicine` | `id`, `brand_name`, `generic_name`, `composition`, `strength`, `form` (enum, lowercase), `is_generic`, `price`, `generic_group_id`, `aliases[{alias, language}]`, full-text index | Multilingual catalog & salt equivalence |
| `Inventory` | Unique compound index `(facility_id, medicine_id)`, `status` (`in_stock`/`low`/`out_of_stock`), `quantity`, `reserved_quantity`, `unit_price`, `batch_number`, `last_updated` | Live stock, atomic hold counter, pricing, and staleness tracking |
| `InventoryHistory` | `inventory_id`, `old_status`, `new_status`, `source` (`dashboard`/`csv`/`system`/`sms`), `changed_at` | Audit trail of stock transitions |
| `Reservation` | `id`, `code` (unique 6-digit), `access_secret` (48-hex-char), `user_id`, `patient_nickname` (optional), `facility_id`, `medicine_id`, `quantity`, `status`, `hold_expires_at` | 4-hour atomic digital hold pass lifecycle |
| `Feedback` & `Report` | Availability confirmation (`was_available`, `rating` 1–5) & open/resolved inaccuracy reports | Community trust loop inputs |
| `StockAlert`, `AuditLog`, `Notification` | Back-in-stock subscriptions, admin audit trail, simulated SMS notification logs | Alerts, governance, and event logs |
| `Service`, `FacilityService` | Diagnostic test catalog & per-facility pricing/availability | Preserved behind `ENABLE_DIAGNOSTICS` flag |

---

## 4. Core Algorithms & Engineering Hardening

### 4.1 Search, Multilingual Ranking & Freshness Guardrails
Implemented in [searchController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/search/searchController.js) and [constants.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/config/constants.js):

1. **Tokenized + Multilingual Alias Matching:** Queries are escaped via `replace(/[.*+?^${}()|[\]\\]/g, '\\$&')` to prevent regex injection/crashes and matched across `brand_name`, `generic_name`, `composition`, and `aliases.alias` (English, Kannada, Hindi, and symptom terms such as `ಜ್ವರದ ಮಾತ್ರೆ`), then expanded across `generic_group_id` siblings. Exact full-phrase matches are weighted higher than partial single-token matches (multiplier `0.6` applied when full phrase misses).
2. **Verified-Only & Unknown Stock Distinction:**
   - Only `Facility.status === 'verified'` records rank in patient search.
   - If a matched `Medicine` has **no `Inventory` document**, search returns `status: 'unknown'` and `freshness: 'unknown'` (with reservation disabled) instead of falsely labeling it out of stock.
3. **Freshness Thresholds & Ranking Formula:**
   - `< 24h` (`FRESH_MS`): `fresh` (`Fresh (<1h ago)` / `Fresh (Xh ago)`)
   - `24h – 48h` (`AGING_MS`): `aging` (`Aging (Xh ago)`)
   - `> 48h`: `stale` (`Stale (>48h • Xd ago)`)
   - Composite score (`RANKING_WEIGHTS`):
     $$\text{Score} = 0.40 \cdot \text{Distance} + 0.30 \cdot \text{Availability} + 0.20 \cdot \text{Freshness} + 0.10 \cdot \text{Reliability}$$
   - **Stale-Stock Guardrail:** For `stale` records, reliability contribution is forced to `0` and `totalScore` is capped at `0.35`, ensuring stale stock cannot outrank fresh/aging in-stock options or appear confidently available regardless of a high facility trust score.

### 4.2 Atomic Single-Document Reservations & Minimal-Data Privacy
Implemented in [reservationsController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/reservations/reservationsController.js) and [sweeper.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/jobs/sweeper.js):

- **Why Single-Document Conditional Updates:** Local standalone MongoDB (`127.0.0.1:27017`) is not initialized as a replica set, so multi-document transactions are unsupported. Concurrency safety is achieved using atomic single-document conditional `Inventory.findOneAndUpdate`:
  - Condition verifies `status: { $in: ['in_stock', 'low'] }`, `quantity !== null`, and `(quantity - reserved_quantity) >= qty`.
  - No phantom inventory is ever created if missing (`404 INVENTORY_NOT_FOUND`).
  - If two requests race for the last unit, MongoDB's document-level write lock lets exactly one `$inc: { reserved_quantity: qty }` succeed and rejects the second (`409 INSUFFICIENT_STOCK`). If creating the `Reservation` document subsequently fails, a compensating release decrements `reserved_quantity`.
- **Cryptographic Pickup Codes & Guest Secret:**
  - 6-digit pickup codes use `crypto.randomInt(100000, 1000000)`.
  - Guest patients supply at most an optional nickname (`patient_nickname`, max 40 chars — no phone number or login required) and receive a random 48-hex-character `access_secret` (`crypto.randomBytes(24).toString('hex')`) stored in `localStorage` and verified in constant time via `crypto.timingSafeEqual`.
- **Facility-Scoped Dispense & Idempotent Lifecycle:**
  - `POST /reservations/:id/collect`, `/confirm`, and `/reject` require authenticated staff belonging to the reservation's owning `facility_id` (`staff_members.user_id`). Wrong pickup codes return `404` and never fall back to another hold.
  - `cancel` and the 60-second `runSweep()` job transition status conditionally (`status: { $in: ['pending', 'confirmed'] }`) before clamping `reserved_quantity = max(0, reserved_quantity - qty)`, guaranteeing stock is released **at most once**.
  - `collectReservation` atomically updates `quantity = max(0, quantity - qty)` and `reserved_quantity = max(0, reserved_quantity - qty)` together.

### 4.3 Community Trust Score Calculation
Implemented in [trustController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/trust/trustController.js):
- Combines positive availability confirmation rate (`70%`) + 5-star rating (`30%`) into `feedbackScore` (`55%` weight), reservation non-rejection rate into `resScore` (`25%` weight), a `+20` base, and `-10` penalty per `open` report (capped at `-40`), clamped to `[15, 100]`.
- Resolving or dismissing reports in [AdminView.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/views/AdminView.jsx) automatically recomputes the facility's score.

### 4.4 Authentication & Security Hardening (Phases 1 & 4)
- **Zero Third-Party Auth Lock-In:** Removed all `@clerk/express`, `@clerk/clerk-react`, `@clerk/react`, `ClerkWrapper.jsx`, and `syncClerkUser` code.
- **No Hardcoded Secrets or Privilege Escalation:** [constants.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/config/constants.js) throws at startup if `JWT_SECRET` is unset. `authController.js` uses `crypto.scryptSync` (16-byte random salt, `timingSafeEqual`) with 24h access / 7d refresh JWTs. Admin accounts cannot be registered through the UI or auto-promoted by username; they are created strictly via [seed-admin.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/db/seed-admin.js) (`npm run seed:admin`) or env-driven seed. Newly registered staff facilities initialize as `status: 'pending'` until approved by an admin.
- **Dead Code Removal:** Unused legacy SQLite Clean Architecture directories (`adapters/`, `application/`, `core/`, `infrastructure/`, `db/seed.js`) verified unreferenced in Phase 0 were removed in Phase 1.

---

## 5. Seeded Demo Dataset & Multilingual Coverage

Run via `npm run seed` inside [BUILD](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD) ([mongo-seed.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/db/mongo-seed.js), explicitly labeled `[DEMO DATA]`):

- **6 Verified Bengaluru Facilities** across `private_pharmacy`, `jan_aushadhi`, `phc`, and `govt_hospital` (`Sri Balaji Chemist & Druggist`, `Pradhan Mantri Jan Aushadhi Kendra (BTM)`, `Government PHC Medical Dispensary`, `LifeLine 24/7 Medical & Emergency Pharmacy`, `Sri Omkara Pharmacy (RVCE Gnana Bharathi)`, `RV Campus Medical Store`).
- **18 Medicines & 9 Generic Groups** covering common primary-care molecules (Paracetamol, Azithromycin, Metformin, Amoxicillin, Cetirizine, Omeprazole, Amlodipine, ORS, Salbutamol) plus `Insulin Glargine 100 IU (Demo)` intentionally left without an inventory row to demonstrate the `Unknown` availability state.
- **48 Inventory Records (Clean-Seed Count)** seeded across deliberate freshness ages: Fresh (`1h–8h`), Aging (`26h–40h`), and Stale (`60h–96h` at `RV Campus Medical Store`), plus an out-of-stock `Azithral 500` record at `Sri Balaji Chemist` to demonstrate the generic substitutes modal and an active hold pass (`822617`) for staff counter testing.
- **i18n Parity:** [translations.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/i18n/translations.js) maintains exact key parity of **`226` keys** across English (`en`), Kannada (`kn`), and Hindi (`hi`), verified programmatically.

---

## 6. Verification, Build & Testing Evidence

### 6.1 Automated Backend & Security Suite (`node:test`)
Executed in `c:\Users\bsg\Desktop\dtl_temp\dtl\BUILD` via `node --test server/test/reservations.test.js server/test/trust.test.js`:

- **Result:** **`10` passed, `0` failed, `0` skipped** (`3416.17 ms`)
- **Verified Test Cases ([reservations.test.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/test/reservations.test.js)):**
  1. `never auto-creates inventory when medicine is unstocked`
  2. `two concurrent requests for the last unit: exactly one succeeds`
  3. `wrong pickup code is rejected and never falls back to another pending reservation`
  4. `other facility staff is rejected when viewing, confirming, or collecting a reservation`
  5. `cancel then sweeper releases reserved stock exactly once`
  6. `sweeper expires overdue pending hold idempotently`
  7. `collect updates quantity and reserved_quantity together consistently`
- **Verified Test Cases ([trust.test.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/test/trust.test.js)):**
  8. `unverified facility does not rank for patients until admin verifies it`
  9. `report and negative feedback change reliability score and search reflects it`
  10. `high reliability score never makes stale (>48h) data look fresh`

### 6.2 Client Build, Lint & Runtime Checks
- **`npm run build:client` (`vite build` v8.3.5):** Exited `0` — transformed `1,989` modules in `1.43s` (`dist/assets/index-u1b7wKip.js`: `1,011.64 kB`, gzip `305.37 kB`; emits Rollup/Rolldown chunk-size advisory `> 500 kB`).
- **`npm run lint --prefix client` (`oxlint` v1.88.0):** Exited `0` (0 errors; pre-existing unused-import and hook warnings remain in UI components).
- **`node --check server/src/server.js`:** Exited `0`.
- **Live Server Verification:** Frontend served HTTP `200` at `http://localhost:3000/` and proxied `GET http://localhost:3000/api/v1/health` returned `200 OK` (`{"status":"ok","service":"Medicine Availability Platform API","version":"1.0.0"}`) backed by MongoDB Service (`Running`).

### 6.3 Real-User Validation Readiness (Phase 6)
Validation artifacts have been prepared under [docs/validation](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/docs/validation):
- [TASK_SCRIPT.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/docs/validation/TASK_SCRIPT.md): 4 non-leading facilitator scenarios covering Patient freshness evaluation, Generic substitute + 4-hour hold pass, Kannada/Hindi switching + hold cancel/reporting, and Staff dispense + validated spreadsheet import.
- [OBSERVATION_LOG.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/docs/validation/OBSERVATION_LOG.md) & `screenshots/{before,after}/`: Participant rows (`P1`–`P5`) and before/after slots are **intentionally left blank** awaiting live human user-testing sessions (no synthetic participant results fabricated).

---

## 7. Known Limitations & Future Scope

As documented in [CHANGES.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/CHANGES.md) and verified in code:
1. **Static Trend Charts in Admin Analytics:** Live KPI totals come from `/admin/metrics`, whereas [AnalyticsGraphView.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/components/AnalyticsGraphView.jsx) renders static sample 7-day trend/category curves (`trendData`, `categories`).
2. **Simulated SMS Gateway:** [notifier.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/notifications/notifier.js) persists notification documents in MongoDB and logs SMS/WhatsApp payloads to stdout rather than dispatching via an external telecom API.
3. **Standalone MongoDB Locking:** Atomic single-document updates guarantee inventory safety without replica-set setup; scaling to multi-collection atomic workflows in production would require MongoDB replica-set transactions.
4. **Bundle Code-Splitting & Unused Components:** `vite build` produces a `1,011.64 kB` single JS chunk (due to `xlsx` and `leaflet` in the main bundle), and unmounted legacy files (`LandingPageView.jsx`, `AuthModal.jsx`, `DesignThinkingPhase4Modal.jsx`) still exist in `client/src/`.
5. **Live Browser Viewport Walkthrough & User Testing:** Automated checks verified API, database concurrency, i18n key parity, lint, and Vite production build; interactive Chrome click-through across desktop (`1280×800`) / mobile (`375×812`) viewports ([DEMO_PATH.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/DEMO_PATH.md)) and real participant observations ([OBSERVATION_LOG.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/docs/validation/OBSERVATION_LOG.md)) remain to be completed and logged during user evaluation.

---

## 8. Key Project Artifacts & Documentation Index

- **Setup & Demo Walkthrough:** [DEMO_PATH.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/DEMO_PATH.md)
- **Phase 0 Baseline Inspection:** [BASELINE.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BASELINE.md)
- **Cumulative Changes & Decisions:** [CHANGES.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/CHANGES.md)
- **User Validation Templates:** [TASK_SCRIPT.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/docs/validation/TASK_SCRIPT.md), [OBSERVATION_LOG.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/docs/validation/OBSERVATION_LOG.md)
- **Presentation Deck:** [DTL_Phase_4_Prototyping_Presentation.pptx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/docs/DTL_Phase_4_Prototyping_Presentation.pptx)

