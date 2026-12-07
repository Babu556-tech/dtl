# Swasthya 2.0 — Phase 0 Current State Audit

Audited against workspace `c:\Users\bsg\Desktop\dtl_temp\dtl` (`BUILD/`) at commit `2ba40b6` (plus preserved uncommitted banner-removal edits in `BUILD/client/src/App.jsx` and `BUILD/server/test/e2e-quality-axe.playwright.mjs`).

---

## 1. Repository, Git & Runtime Baseline

- **Working Tree:** Clean except preserved uncommitted edits removing the `DEMO MODE` UI banner (`BUILD/client/src/App.jsx`, `BUILD/server/test/e2e-quality-axe.playwright.mjs`, updated Phase 6 screenshots).
- **Databases Observed:**
  - Local MongoDB Server `v9.0.4` on `mongodb://127.0.0.1:27017` (`isReplicaSet: false`, standalone instance).
  - Operational DB `medicine_platform` (untouched by tests/demo).
  - Test DB `medicine_platform_test` (`node:test` integration & Playwright E2E).
  - Demo DB `medicine_platform_demo` (currently has old synthetic schema with `fac-demo-retail`, not F1–F4).
- **Existing Automated Verification:**
  - Backend unit/integration (`npm test`): `34/34` passing (`node:test`).
  - i18n key parity (`npm run test:i18n`): `250` keys across `en`, `kn`, `hi`.
  - Client build (`npm run build:client`): Vite 8.3.5, JS entry `130.61 kB` gzipped (`< 200 kB`), lazy chunks for `MapComponent`, `xlsx`, `FacilityView`, `AdminView`.
  - Existing 4 Playwright suites (`npm run test:e2e`): pass on Chromium/Edge `1280×800` and `375×812`.

---

## 2. Backend Inventory & Verified Gaps

| Area | Current Implementation | Verified Gaps vs Swasthya 2.0 Master Spec |
|---|---|---|
| **Server Entry & Serverless** | `BUILD/server/src/server.js` (`app.listen`), `jobs/sweeper.js` (`setInterval` every 60s), in-memory `Map` rate limiter (`rateLimit.js`), basic `connectDB()` without singleton cache/pool limits. | No `vercel.json` or `api/index.js` handler; `setInterval` & in-memory rate limits break on Vercel serverless; no `CRON_SECRET`-protected `/api/maintenance` endpoint; **no lazy expiry** on read/reserve paths; missing HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`); env checks only validate `JWT_SECRET` (not `MONGODB_DB`/`CRON_SECRET` readiness). |
| **Auth & Onboarding** | `scrypt` password hashing, `jsonwebtoken`, `authenticate`, `requireRole`, `requireFacilityStaff`. | **Security bug in `authController.js` (`L226-L231`)**: public `POST /auth/register` with `role: 'staff'` + existing `facilityId` immediately adds caller to `facility.staff_members` as `'owner'`. New facility registration creates active `staff` user before admin approves facility. Pending facilities are not blocked from writing/publishing inventory. Sessions are Bearer JWT in `localStorage` rather than HTTP-only cookies (+ CSRF mitigation). |
| **Demo Dataset** | `demo-seed.js` seeds generic facilities (`fac-demo-retail`, etc.) with `password123`, lacks scenario CLI flags. | Must implement deterministic F1–F4 (`Arogya Jan Aushadhi Kendra`, `Sanjeevini PHC Dispensary`, `Nirmaya 24x7 Pharmacy`, `City General Hospital Pharmacy`), exact staff emails (`@swasthya.demo`), `DEMO_PASSWORD` (`Swasthya@Demo26`), `~90` verified/sourced medicines, `~350` deterministic inventory rows matching Scenario 1–8 quantities & freshness curves, plus `demo:reseed`, `demo:age`, `demo:scenario`, `demo:warm`. |
| **Search & Medicine Details** | `searchIndexService.js` + `compositionMatcher.js` + `searchController.js`. | No dedicated `GET /api/medicines/:id` endpoint separating clinical medicine monograph metadata from reported pharmacy stock rows; autocomplete endpoint doesn't return complete disambiguated labels + generic/brand flags cleanly. |
| **Transactions & Notifications** | Single-doc conditional `findOneAndUpdate` in `reservationsController.js`; mock console `notifier.js`. | Need replica-set-aware `withTransaction` helper (`session` when replica set connected, tested against single-node replica set), `.ics` calendar generation, Web Push VAPID subscribe/unsubscribe/send (`web-push`), no real SMS claims. |

---

## 3. Frontend Inventory & Verified Gaps

| Area | Current Implementation | Verified Gaps vs Swasthya 2.0 Master Spec |
|---|---|---|
| **Language & Structure** | React 19 + Vite in `.jsx`; organized under `features/{patient,pharmacy,admin}`, `shared/`, `design-system/`. | Spec expects TypeScript (`src/types/`, TS utilities/services) + folders `app/`, `components/`, `design-system/`, `features/`, `hooks/`, `lib/`, `services/`, `i18n/`, `types/`, and React Router + TanStack Query. `index.html` currently uses title `AushadhiSetu` and `user-scalable=no` (WCAG issue). |
| **Patient UX & IA** | Top navbar exposes `Find Medicines`, `Pharmacy & Hospital Portal`, `My Passes`, and `Admin Panel`. | Top bar leaks staff/admin roles to patients; uses `"Hold Pass"` / `"My Passes"` instead of `"Reservation"`. Missing mobile bottom nav (`360×800`: Search, Reservations, Pharmacies, More), calm Home screen (`"Find medicines before visiting a pharmacy."`), medicine categories, dedicated Medicine Details page (`/medicine/:id`), separate Stock Status + Freshness labels, Reservation Details page with `.ics` + WhatsApp + Web Push, `/pharmacies`, `/more`, `/404`, and complete recovery/offline UI states. |
| **Staff & Admin Portals** | Staff at `/pharmacy`, Admin at `/admin`. | Staff portal must move to `/staff` (mobile bottom nav: Today, Stock, Collect, More), include request-to-join onboarding, review step before bulk/CSV commit, demo credential quick-fill ONLY when `DEMO_MODE=true`. Admin `/admin` needs staff access approval queue, password reset, `Insufficient`/`Limited`/`Established` reliability tiers, feedback/report resolution UI. |
| **PWA & Performance** | Lazy `MapComponent`, `xlsx`, `FacilityView`, `AdminView`. | Missing `manifest.webmanifest`, install icons, service worker (`sw.js`) for offline app shell & cached reservation read-only view, Lighthouse measurement & 360px overflow verification. |

