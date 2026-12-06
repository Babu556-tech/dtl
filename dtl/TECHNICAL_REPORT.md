# Swasthya — Full Technical Audit & Engineering Report

> **Scope:** End-to-end codebase audit of [BUILD](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD) and supporting project assets in [dtl](file:///c:/Users/bsg/Desktop/dtl_temp/dtl). Every file path, symbol, bug, and upgrade item below is verified directly against the current source files.

---

## 1. Technology Stack & Architecture

| Layer | Technologies & Libraries (Observed Versions) | Runtime / Entrypoints |
|---|---|---|
| **Frontend SPA** | React `^19.3.1`, Vite `^8.3.4` (`@vitejs/plugin-react ^6.1.2`), `lucide-react ^1.61.0`, `oxlint ^1.88.0` | [main.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/main.jsx), [App.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/App.jsx), port `3000` ([vite.config.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/vite.config.js)) |
| **Backend API** | Node.js, Express `^4.21.2`, `cors ^2.8.5`, `dotenv ^16.4.5`, `jsonwebtoken ^9.0.2`, `multer ^1.4.5-lts.1`, `xlsx ^0.18.5` | [server.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/server.js), [api.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/routes/api.js), port `5000` |
| **Database & ODM** | MongoDB Community (`mongodb ^7.7.0`, `mongoose ^9.11.4`), database `medicine_platform` | [mongo.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/db/mongo.js) (14 Mongoose schemas + `2dsphere` & text indexes) |
| **GIS & Mapping** | `leaflet ^1.9.4`, `react-leaflet ^5.0.0`, OpenStreetMap Nominatim HTTP geocoder | [MapComponent.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/components/MapComponent.jsx), `/api/v1/geocode` |
| **Authentication** | Custom `crypto.scryptSync` + JWT (`JWT_SECRET`), optional Clerk (`@clerk/clerk-react ^5.61.11`, `@clerk/react ^6.18.1`, `@clerk/express ^2.1.83`) | [authController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/auth/authController.js), [auth.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/middleware/auth.js), [ClerkWrapper.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/components/ClerkWrapper.jsx) |
| **Spreadsheet Parsing** | SheetJS (`xlsx ^0.18.5`) client-side `.xlsx`/`.xls`/`.csv` parsing | [FacilityView.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/views/FacilityView.jsx), [inventoryController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/inventory/inventoryController.js) |
| **Background Jobs** | Node `setInterval` (60s) hold-expiry sweeper | [sweeper.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/jobs/sweeper.js) |
| **Containers & Scripts** | Multi-stage `node:22-alpine` Docker + `mongo:7.0` Compose; Python asset scripts | [Dockerfile](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/Dockerfile), [docker-compose.yml](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/docker-compose.yml), [scripts](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/scripts) |

---

## 2. Summary of Implemented Features (What & How)

### 2.1 Medicine Search & 4-Factor Geo-Ranking
Tokenizes user queries into regex matchers across `brand_name`, `generic_name`, `composition`, and multilingual `aliases.alias` in [searchController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/search/searchController.js), expanding matches to `generic_group_id` siblings. It joins verified `Facility` and `Inventory` records and sorts results by a weighted composite score (40% Haversine distance, 30% availability, 20% freshness, 10% reliability).

### 2.2 Autocomplete & Vernacular / Voice Search
[suggestMedicines](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/search/searchController.js#L43-L96) queries up to 10 `Medicine` docs and returns up to 8 brand/alias suggestions tagged by language (`en`, `kn`, `hi`). [PatientView.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/views/PatientView.jsx#L117-L136) debounces typeahead calls by 250ms and integrates Web Speech API (`SpeechRecognition`) switched to `en-IN`, `kn-IN`, or `hi-IN`.

### 2.3 Multilingual UI Localization (i18n)
[translations.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/i18n/translations.js) stores 227 synchronized keys across English (`en`), Kannada (`kn`), and Hindi (`hi`), persisted in `localStorage` (`swasthya_lang`) by [App.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/App.jsx). Switching the language selector in [Navbar.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/components/Navbar.jsx) propagates `t` live across all primary views and reservation/alternatives modals.

### 2.4 Diagnostic Services & Machine Status Tracking
[FacilityView.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/views/FacilityView.jsx) provides a Diagnostics tab where staff add custom tests (`Pathology`, `Radiology`, `Cardiology`, etc.) and toggle operational status (`Available` vs `Machine Down`). [inventoryController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/inventory/inventoryController.js) persists `Service` and `FacilityService` records, while [searchServices](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/search/searchController.js#L277-L353) serves distance-sorted active tests to patients.

### 2.5 4-Hour Digital Hold Pass & Dispense Desk
[createReservation](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/reservations/reservationsController.js#L12-L102) generates a 6-digit pickup code, sets a 4-hour `hold_expires_at` deadline, increments `reserved_quantity`, and returns a pass saved in `localStorage` (`swasthya_active_holds`). Patients track live countdowns in [MyHoldsView.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/views/MyHoldsView.jsx), and staff enter the 6-digit code in the dispense desk (`collectReservation`) to decrement stock and mark it `collected`.

### 2.6 Background Reservation Expiry Sweeper
[sweeper.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/jobs/sweeper.js) runs `runSweep()` at server startup and every 60 seconds via `setInterval`. It finds `pending`/`confirmed` holds past `hold_expires_at`, releases `reserved_quantity` back on `Inventory`, marks reservations `expired`, and logs a simulated SMS notification.

### 2.7 Generic Equivalents & Jan Aushadhi Discovery
[alternativesController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/alternatives/alternativesController.js) looks up other verified facilities holding the exact medicine plus all in-stock `Medicine` siblings sharing the same `generic_group_id`. Results are distance-sorted via `haversineDistance` and exposed at `GET /api/v1/medicines/:id/alternatives` for [AlternativesModal.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/components/AlternativesModal.jsx).

### 2.8 Facility Inventory Management & Excel/CSV Import
Staff can add existing catalog or custom medicines (`addItem`), cycle stock statuses (`in_stock` → `low` → `out_of_stock` via `updateStock`), delete items (`deleteItem`), and 1-tap refresh all timestamps (`bulkUpdate` with `confirmAllUnchanged`). [FacilityView.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/views/FacilityView.jsx#L350-L385) parses `.xlsx`/`.csv` files in-browser with SheetJS (`xlsx`) and posts normalized rows to `/inventory/import`.

### 2.9 Interactive GIS Map & Address Geocoding
[MapComponent.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/components/MapComponent.jsx) renders OpenStreetMap tiles via `react-leaflet` with color-coded facility pins, a user GPS dot, and auto-fit bounds (`MapUpdater`). During facility registration, [authController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/auth/authController.js) and `/api/v1/geocode` resolve addresses to coordinates via OpenStreetMap Nominatim with Bengaluru fallback coordinates.

### 2.10 Authentication, RBAC & Optional Clerk SSO
[authController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/auth/authController.js) implements `scrypt` salted password hashing, 24h access / 7d refresh JWTs, staff facility onboarding, and `syncClerkUser` for Google/Clerk SSO. Route protection in [auth.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/middleware/auth.js) enforces `authenticate`, `requireRole`, and `requireFacilityStaff` ownership checks against `Facility.staff_members`.

### 2.11 Community Trust Loop & Simulated Notifications
[trustController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/trust/trustController.js) handles availability feedback (`submitFeedback`), inaccuracy reports (`submitReport`), and back-in-stock SMS alert subscriptions (`createStockAlert`), recomputing `Facility.reliability_score` from feedback ratio, reservation rejection rate, and open reports. [notifier.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/notifications/notifier.js) persists notification records in MongoDB and logs SMS/WhatsApp payloads to stdout.

### 2.12 Directorate Admin API & Unused Admin/Analytics UI
[adminController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/admin/adminController.js) exposes 10 `admin`-gated endpoints for facility verification/suspension, report resolution, stale (>48h) detection, manual sweeps, platform metrics, master medicine creation, and `AuditLog` inspection. [AdminView.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/views/AdminView.jsx) and [AnalyticsGraphView.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/components/AnalyticsGraphView.jsx) implement the UI for these workflows.

---

## 3. What Is Broken (Verified Bugs & Wiring Gaps)

### Critical Bugs
1. **`AlternativesModal` API Contract & Prop Mismatch (Always Shows Empty)**
   - **Where:** [alternativesController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/alternatives/alternativesController.js#L101-L113) vs [AlternativesModal.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/components/AlternativesModal.jsx#L176-L300) vs [PatientView.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/views/PatientView.jsx#L860-L872).
   - **What fails:** Backend returns `generic_substitutes`, `same_medicine_in_stock_elsewhere`, and `searched_medicine` (flat objects), whereas `AlternativesModal` reads `same_composition_alternatives` (nested `.medicine`/`.facility`), `nearest_stock_same_medicine`, and `queried_medicine`. Additionally, `PatientView` passes `onSelectAlternative` while `AlternativesModal` expects `onReserve`, so reserving from the modal is a no-op.
2. **Generic Substitutes Banner Never Renders in Search Results**
   - **Where:** [PatientView.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/views/PatientView.jsx#L600) vs [searchController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/search/searchController.js#L210-L256).
   - **What fails:** `PatientView` gates the "Jan Aushadhi generic equivalent available" button on `res.alternatives_count > 0`, but `searchMedicines` never computes or returns `alternatives_count`.
3. **Diagnostic Prices Always Render as `₹0` in Patient Search**
   - **Where:** [searchController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/search/searchController.js#L323-L344) vs [PatientView.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/views/PatientView.jsx#L809).
   - **What fails:** `searchServices` omits `price` from both `res` and `res.service`, and `PatientView` reads `srv.price` (`res.service.price`), so every diagnostic test shows `Free / ₹0` even when a tariff is saved on `FacilityService`.
4. **Unsafe Pickup Code Fallback & Missing Auth on Dispense/Confirm/Reject**
   - **Where:** [reservationsController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/reservations/reservationsController.js#L265-L273), [api.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/services/api.js), [routes/api.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/routes/api.js#L115-L117).
   - **What fails:** In `collectReservation`, if an entered code doesn't match, lines 266–273 hijack the most recent `pending` reservation in the entire database across any facility, overwrite its `code`, and dispense it. Moreover, `/collect` uses `optionalAuth` and `/confirm` + `/reject` lack `requireFacilityStaff`.
5. **Unauthenticated `cancelReservation` Crashes with `TypeError`**
   - **Where:** [routes/api.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/routes/api.js#L111) & [reservationsController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/reservations/reservationsController.js#L336).
   - **What fails:** The route uses `optionalAuth`, but the handler unconditionally evaluates `req.user.id`, throwing a 500 `TypeError` when called without a JWT.

### High / Medium Bugs
6. **`InventorySchema` Strips `unit_price` & `batch_number` on Save; `getFacilityInventory` Omits `unit_price`**
   - **Where:** [mongo.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/db/mongo.js#L93-L102) & [inventoryController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/inventory/inventoryController.js#L81-L170).
   - **What fails:** Mongoose strict mode drops `unit_price` and `batch_number` because they are absent from `InventorySchema`, and `getFacilityInventory` doesn't project `unit_price`, causing the Facility table to show `₹0` for all items.
7. **Over-Reservation & Phantom Inventory Creation**
   - **Where:** [reservationsController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/reservations/reservationsController.js#L22-L43).
   - **What fails:** `createReservation` never validates stock status (`out_of_stock`) or remaining quantity (`quantity - reserved_quantity`), uses non-atomic read-then-save increments, discards `patient_name`/`patient_phone` from `req.body`, and fabricates a `quantity: 50` inventory row if none exists.
8. **`diagnostic_center` Facility Type Silently Coerced to `private_pharmacy`**
   - **Where:** [authController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/auth/authController.js#L176-L177) vs [FacilityView.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/views/FacilityView.jsx#L627).
   - **What fails:** Staff registration UI offers `diagnostic_center`, but `allowedTypes` only accepts `['private_pharmacy', 'jan_aushadhi', 'phc', 'govt_hospital']`.
9. **Unescaped Regex in Medicine Add & CSV Import**
   - **Where:** [inventoryController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/inventory/inventoryController.js#L57-L58) & [lines 343-344](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/inventory/inventoryController.js#L343-L344).
   - **What fails:** Brand names containing `+`, `(`, `)`, or `[` throw `SyntaxError: Invalid regular expression` in `addItem` and `importStock`.
10. **Unwired / Dead Frontend Views & Modals**
    - **Where:** [App.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/App.jsx), [PatientView.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/views/PatientView.jsx#L6), [AdminView.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/views/AdminView.jsx).
    - **What fails:** `AdminView`, `FeedbackModal` (imported in `PatientView` but unrendered), `ReportModal`, `ExcelUploadModal`, `AuthModal`, and `LandingPageView` are unreachable from `App.jsx`, leaving patients with no UI to submit trust feedback or inaccuracy reports and admins with no UI route.
11. **Non-Deterministic `client/src/services/api.js` Port Routing**
    - **Where:** [api.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/services/api.js#L1-L7) vs [vite.config.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/vite.config.js#L9-L14).
    - **What fails:** `api.js` overrides `/api/v1` with hardcoded `http://localhost:5000/api/v1` whenever `port !== '5000'`, bypassing Vite's proxy and breaking LAN/reverse-proxy deployments on localhost.
12. **Docker Build & Env Gaps**
    - **Where:** [Dockerfile](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/Dockerfile), [docker-compose.yml](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/docker-compose.yml).
    - **What fails:** `@clerk/express` is in root [package.json](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/package.json) instead of [server/package.json](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/package.json) (missing in Docker server image), and `VITE_CLERK_PUBLISHABLE_KEY` is passed as a runtime `environment` variable in Compose instead of a Docker `ARG` at `vite build` time.

### Security & Hardening Issues
- **Hardcoded Fallback `JWT_SECRET`:** [constants.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/config/constants.js#L3) defaults to `'dtl-healthcare-secret-key-prod-2026'`, and [docker-compose.yml](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/docker-compose.yml#L30) commits a static secret.
- **Admin Privilege Escalation Risk:** [authController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/auth/authController.js#L9-L13) auto-promotes any user with username `'admin'` or `'bgouri556'` (or `bgouri556@*`) to `admin`, and `syncClerkUser` trusts client-supplied `clerkId`/`email`/`role: 'staff'` without verifying a Clerk session token server-side when `CLERK_SECRET_KEY` is absent.
- **Open CORS & Missing Rate Limiting:** [server.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/server.js#L20-L24) sets `origin: '*'` with no rate-limiting, Helmet headers, or input schema validation.

---

## 4. Upgrade Roadmap (Sub-Task by Sub-Task)

| Sub-Task / Area | Required Technical Upgrades | Target Files |
|---|---|---|
| **1. Search & Ranking Engine** | Compute `alternatives_count` in `searchMedicines`; include `price` & `FacilityService._id` in `searchServices`; replace full-collection scans + JS Haversine with MongoDB `$geoNear` (`2dsphere` index) + pagination (`limit`/`skip`); add `is_generic` on `MedicineSchema` and `department`/`turnaround_hours` on `ServiceSchema`. | [searchController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/search/searchController.js), [mongo.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/db/mongo.js) |
| **2. Generic Alternatives Flow** | Align JSON payload keys between `alternativesController.getAlternatives` and `AlternativesModal.jsx`; wire `onReserve` from `PatientView` to open `ReservationModal` directly with the selected substitute facility & medicine. | [alternativesController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/alternatives/alternativesController.js), [AlternativesModal.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/components/AlternativesModal.jsx), [PatientView.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/views/PatientView.jsx) |
| **3. Reservations & Concurrency** | Replace read-modify-save with atomic MongoDB `findOneAndUpdate` (`$expr` / `$gte` check ensuring `quantity - reserved_quantity >= reqQty`); remove the cross-facility fallback in `collectReservation`; store `patient_name` & `patient_phone` on `ReservationSchema`; require `authenticate` + `requireFacilityStaff` on `confirm`, `reject`, `collect`, and `authenticate` on `cancel`. | [reservationsController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/reservations/reservationsController.js), [routes/api.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/routes/api.js), [mongo.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/db/mongo.js) |
| **4. Inventory & Pricing** | Add `unit_price`, `batch_number`, and `is_generic` fields to `InventorySchema` / `MedicineSchema`; project `unit_price` in `getFacilityInventory`; escape regex metacharacters in `addItem` and `importStock`; add a 2-step preview/validation modal before bulk CSV/Excel commit. | [mongo.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/db/mongo.js), [inventoryController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/inventory/inventoryController.js) |
| **5. Auth & Security Hardening** | Remove hardcoded `JWT_SECRET` and auto-admin username promotion; verify Clerk JWTs server-side via `@clerk/express` `getAuth(req)` before trusting `syncClerkUser`; add `'diagnostic_center'` to `allowedTypes`; add `helmet`, `express-rate-limit`, `zod`/`joi` request validation, and restricted CORS origins. | [authController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/auth/authController.js), [constants.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/config/constants.js), [server.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/server.js) |
| **6. Frontend Routing & Dead Code** | Wire `AdminView`, `FeedbackModal`, and `ReportModal` into `App.jsx`/`PatientView` (with proper route URLs or React Router); replace hardcoded mock `trendData`/`categories` in `AnalyticsGraphView.jsx` with live `/admin/metrics` aggregations; use relative `/api/v1` in `api.js` so Vite proxy works uniformly; code-split bundle (`>500 kB` Vite warning). | [App.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/App.jsx), [PatientView.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/views/PatientView.jsx), [AnalyticsGraphView.jsx](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/components/AnalyticsGraphView.jsx), [api.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/client/src/services/api.js) |
| **7. Real Notifications & Alerts** | Integrate an actual SMS/WhatsApp provider (Twilio / MSG91) behind `notifier.js`; mark `StockAlert.active = false` after dispatch (currently re-notifies on every restock); trigger back-in-stock alerts from `importStock` and `addItem` too, not only `updateStock`. | [notifier.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/notifications/notifier.js), [inventoryController.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/modules/inventory/inventoryController.js) |
| **8. Architecture Cleanup** | Remove unused legacy SQLite Clean Architecture directories (`adapters/`, `application/`, `core/`, `infrastructure/`, `db/connection.js`, `db/seed.js`) or unify repository interfaces onto Mongoose so there is one canonical backend architecture. | [server/src](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src) |
| **9. Automated Testing & CI** | Replace ad-hoc scripts (`test-api.js`, `test-e2e-user-flow.js`) with `vitest`/`jest` + `supertest` + `mongodb-memory-server` covering auth, concurrency locks, alternatives, diagnostics, and RBAC; run `oxlint` and `vite build` in CI. | [test-api.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/test-api.js), [test-e2e-user-flow.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/test-e2e-user-flow.js) |
| **10. Docker & Deployment** | Move `@clerk/express` into `server/package.json`; pass `VITE_CLERK_PUBLISHABLE_KEY` as a Docker build `ARG` in `Dockerfile`/`docker-compose.yml`; use `.env` secrets instead of committed keys; switch `server` dev script from `node --watch` (which restarts on `node_modules` changes on Windows) to `node --watch-path=server/src` or `nodemon`. | [Dockerfile](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/Dockerfile), [docker-compose.yml](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/docker-compose.yml), [package.json](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/package.json), [server/package.json](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/package.json) |

