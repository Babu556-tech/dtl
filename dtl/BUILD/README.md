# Swasthya 2.0 — Medicine Availability Coordination Platform

**Stack:** React 19 + TypeScript + Vite (Mobile-First PWA Client) · Express + Mongoose (Serverless-ready API) · MongoDB (`medicine_platform` operational / `medicine_platform_demo` synthetic demo / `medicine_platform_test` automated tests) · Leaflet + OpenStreetMap · SheetJS (`xlsx` lazy-loaded) · Web Push (VAPID)

---

## Clean-Clone Setup & Runbook

### Prerequisites
- Node.js `v20+` (verified on `v24.22.1`)
- MongoDB `v7+` (verified on `v9.0.4` on `127.0.0.1:27017` or MongoDB Atlas M0)

### 1. Install Dependencies
```powershell
cd BUILD
npm install
npm install --prefix server
npm install --prefix client
```

### 2. Environment Configuration
Copy [BUILD/.env.example](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/.env.example) to `BUILD/.env` and `BUILD/server/.env`:
- Required: `MONGODB_URI`, `JWT_SECRET` (startup refuses to boot without `JWT_SECRET`)
- Optional/Deployment: `MONGODB_DB`, `CRON_SECRET`, `DEMO_MODE`, `DEMO_PASSWORD`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `ENABLE_DIAGNOSTICS=false`

### 3. Deterministic 4-Facility Demo Commands (`medicine_platform_demo` only)
> Operational DB `medicine_platform` is never modified by demo or test commands.

```powershell
cd BUILD
npm run demo:reseed                # Reset & seed F1-F4, 90 medicines, 354 inventory rows
npm run demo:warm                  # Warm fuzzy catalog search index
npm run demo:age -- 24             # Shift all verified timestamps back by 24h
npm run demo:scenario -- last-unit # Apply named demo scenarios (closing-soon | last-unit | stale-outbreak)
npm run build:client               # Production PWA build into client/dist/
npm run demo:server                # Start Express API + built UI on http://localhost:5000 (DEMO_MODE=true)
```

For Vite hot-reload during development (`http://localhost:3000/` proxying `/api` -> `:5000`):
```powershell
npm run client
```

---

## Automated Verification Commands

| Check | Command (from `BUILD/`) | Purpose |
|---|---|---|
| **TypeScript Check** | `npx --prefix client tsc -p client/tsconfig.json --noEmit` | Type-check React/domain contracts |
| **Client Build** | `npm run build:client` | Production bundle + code-splitting (`<200 kB` gz initial JS) |
| **Lint** | `npm run lint` | `oxlint` static checks |
| **i18n Parity** | `npm run test:i18n` | Enforce exact key parity across `en`, `kn`, `hi` (`273` keys) |
| **Unit & Integration** | `npm test` | `42` `node:test` specs (`availability`, `auth`, `reservations`, `trust`, `search`, `demo-seed`, `serverless`) |
| **Playwright E2E + WCAG** | `npm run test:e2e` | Patient (`360×800`/`1280×800`), Staff (`/staff`), Admin (`/admin`), `@axe-core/playwright`, & Scenarios 1–8 |
