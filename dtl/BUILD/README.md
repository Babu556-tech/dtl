# Swasthya 2.0 — Medicine Availability Coordination Platform

**Stack:** React 19 + Vite (Client) · Express + Mongoose (API Server) · MongoDB (`medicine_platform` operational / `medicine_platform_demo` synthetic demo / `medicine_platform_test` automated tests) · Leaflet + OpenStreetMap

---

## Quick Start (Clean Clone)

### Prerequisites
- Node.js `v20+` (verified on `v24.22.1`)
- MongoDB Community Server running locally on `127.0.0.1:27017`

### 1. Install Dependencies
```powershell
cd BUILD
npm install
npm install --prefix server
npm install --prefix client
```

### 2. Configure Environment
Copy `.env.example` to `.env` and `server/.env` (set a strong `JWT_SECRET` and `ADMIN_PASSWORD`):
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/medicine_platform
JWT_SECRET=<your-secret>
ADMIN_USERNAME=admin
ADMIN_EMAIL=admin@swasthya.gov.in
ADMIN_PASSWORD=<admin-password>
```
And in `client/.env`:
```env
VITE_ENABLE_DIAGNOSTICS=false
```

### 3. Run Database Migration (Operational DB) or Seed Demo DB (`medicine_platform_demo`)
- **To run in Demo Mode safely (never touches `medicine_platform`):**
  ```powershell
  npm run demo:reseed
  npm run build:client
  npm run demo:server
  ```
- **To migrate an existing operational database to Swasthya 2.0 schema:**
  ```powershell
  npm run migrate
  # Rollback if needed:
  npm run migrate:rollback
  ```
- **To run development UI + operational server separately:**
  ```powershell
  npm run seed:admin
  npm run server   # Port 5000
  npm run client   # Port 3000 (proxies /api -> 5000)
  ```

---

## Testing & Verification Commands

| Check | Command (from `BUILD/`) | Purpose |
|---|---|---|
| **Backend Unit & Integration Suite** | `npm test` | Runs availability, auth, concurrency reservations, domain core, trust, search/alternatives, and 90d retention suites on `medicine_platform_test` |
| **Multilingual Key Parity** | `npm run test:i18n` | Verifies exact `en` / `kn` / `hi` translation key parity |
| **Client Build & Lint** | `npm run build` / `npm run lint` | Verifies Vite bundle size (`<200 kB` gz initial JS, split `xlsx` & `leaflet`) and `oxlint` |
| **Playwright E2E + axe-core WCAG** | `npm run test:e2e` | Exercises Patient, Staff, Admin, Demo Banner, Privacy Notice, and `axe-core` WCAG 2.2 AA checks at `1280×800` & `375×812` |

---

## Documentation Index
- [GAP_ANALYSIS.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/docs/GAP_ANALYSIS.md) — Phase 0 system & dead-code audit
- [DECISIONS.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/docs/DECISIONS.md) — Engineering decisions & trade-offs
- [API.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/docs/API.md) — Envelope schema, error codes, and mapped endpoints
- [MIGRATION.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/docs/MIGRATION.md) — v2 schema migration & rollback guide
- [DEMO_PATH.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/DEMO_PATH.md) — Full click-by-click demo walkthrough
- [TEST_REPORT.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/docs/TEST_REPORT.md) — Observed verification results
