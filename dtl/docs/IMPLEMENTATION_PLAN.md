# Swasthya 2.0 — Phased Implementation Plan

Executed strictly in order without skipping verification or overwriting user work.

---

## Phase 0 — Repository Audit (Current)
- Preserve uncommitted user edits (`App.jsx`, `e2e-quality-axe.playwright.mjs`) and record baseline state.
- Produce [CURRENT_STATE.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/docs/CURRENT_STATE.md), [IMPLEMENTATION_PLAN.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/docs/IMPLEMENTATION_PLAN.md), and [ARCHITECTURE_DECISIONS.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/docs/ARCHITECTURE_DECISIONS.md).
- Commit Phase 0 baseline.

## Phase 1 — Research & Product Design
- Research real patient journeys across Tata 1mg, PharmEasy, Apollo Pharmacy, Practo, Jan Aushadhi Sugam, and NHS/Walgreens pickup/stock-check flows (via web inspection + public documentation; zero copied brand/assets).
- Document findings cleanly separating verified evidence from engineering assumptions in:
  - `docs/UX_RESEARCH.md`
  - `docs/USER_JOURNEYS.md`
  - `docs/COMPETITOR_ANALYSIS.md`
  - Update `docs/ARCHITECTURE_DECISIONS.md` with API contract, screen map, and route map.

## Phase 2 — Database & Backend Foundation
- **MongoDB & Serverless Readiness:** Update `mongo.js` with `MONGODB_URI` + `MONGODB_DB`, cached singleton connection (`maxPoolSize: 5`), single-node replica-set transaction helper (`withTransaction` supporting both replica set sessions and single-doc conditional fallback when local daemon is standalone — also test replica-set transaction path via `mongodb-memory-server` or replica-set config!).
- **Persistence & Expiry:** Replace in-memory `rateLimit.js` with MongoDB TTL-backed `RateLimitBucket`; replace cron/Cron-only dependency with **lazy expiry** (`expireOverdueReservations`) executed on search, medicine details, and reservation creation + `POST /api/maintenance` protected by `CRON_SECRET` (disable/guard `setInterval` when serverless!).
- **Auth & Security:** Close the `register` `facilityId` hijack bug; implement request-to-join onboarding (`StaffJoinRequest` / pending facility workflow); block pending facilities from inventory writes; support HTTP-only cookie + Bearer compatibility for staff/admin sessions; add security headers middleware; centralize business rules in `services/`.
- **API Extensions:** `GET /api/medicines/:id` (clinical info + evaluated facility inventory + generic alternatives), `GET /api/medicines/suggest`, `GET /api/reservations/:id/ics`, Web Push endpoints (`/api/push/*`), admin staff approval & password reset endpoints.
- **Tests:** Run unit + integration suite (including concurrency, idempotency, rate-limit, cross-facility, pending facility block, lazy expiry, replica-set transactions).

## Phase 3 — Deterministic 4-Facility Demo Environment
- Author deterministic committed catalogue (`~90` verified/sourced medicines with source notes & price basis) and inventory dataset (`~350` rows across `F1–F4`: Arogya Jan Aushadhi Kendra, Sanjeevini PHC Dispensary, Nirmaya 24x7 Pharmacy, City General Hospital Pharmacy).
- Exact accounts (`kendra.jayanagar@swasthya.demo`, `phc.hebbal@swasthya.demo`, `nirmaya.indiranagar@swasthya.demo`, `cgh.pharmacy@swasthya.demo`, `admin@swasthya.demo`) hashed with `DEMO_PASSWORD` (`Swasthya@Demo26` default).
- Exact Scenarios 1–8 data: Dolo 650 (F3=120@2h, F4=6@30h, F2=0@3h, F1=none), Jan Aushadhi Paracetamol 650, Azithral 500, Metformin 500, Insulin glargine (all none), Amlodipine 5 (50 qty, 10 reserved across 4+6 seeded reservations), exact F1–F4 freshness distributions & feedback/report seeds.
- Implement `npm run demo:reseed`, `npm run demo:age -- <hours>`, `npm run demo:scenario -- <scenario>`, `npm run demo:warm`, and determinism test.

## Phase 4 — Patient Application Redesign (Mobile-First 360×800)
- Reorganize client into `app/`, `components/`, `design-system/`, `features/patient|pharmacy|admin/`, `hooks/`, `lib/`, `services/`, `i18n/`, `types/` with TypeScript config + shared components.
- Implement max-4 bottom navigation (`Search`, `Reservations`, `Pharmacies`, `More` with Language/Help/Privacy/About Swasthya/For pharmacies → `/staff`), desktop responsive shell.
- Calm Home (`"Find medicines before visiting a pharmacy."`), voice confirmation (`"We heard: ..."`), PIN code/locality, local recent searches, 6 non-prescriptive categories.
- Rich autocomplete, Medicine Details page (`/medicine/:id`) separating clinical details from reported stock, separate Stock Status & Freshness badges, compare up to 3 pharmacies, secondary map with legend, `"Reserve medicine"` stepper flow, Reservation Details page (`/r/:id#secret`) with `"Find this medicine at another pharmacy"`, `.ics` download, WhatsApp share, copy link, offline/error/404 states, full `en`/`kn`/`hi` parity.

## Phase 5 — Pharmacy Staff Application (`/staff`)
- Request-to-join onboarding + email/password sign-in (`DEMO_MODE=true` helper panel only when active).
- Mobile bottom nav (`Today`, `Stock`, `Collect`, `More`) + desktop sidebar.
- Actionable Today view, mobile Stock cards + desktop bulk table with `"Verify unchanged"` & review-before-save modal, numeric pickup-code collect keypad, reject with reason, spreadsheet preview/validate/review/commit (without false physical verification).

## Phase 6 — Administrator Application (`/admin`)
- Facility approve/suspend, staff join requests & password resets, inventory quality dashboard highlighting weak facilities (F2), report & feedback resolution, `Insufficient (<3)` / `Limited (3–9)` / `Established (>=10)` reliability tiers with counts, live `SearchEvent` & `Reservation` analytics, full audit log viewer.

## Phase 7 — PWA & Web Push Notifications
- Web App Manifest, custom SVG icons, Service Worker (`sw.js`) for app shell offline fallback + read-only cached reservation lookup, graceful offline banner.
- Real VAPID Web Push subscription storage & server delivery with iOS/Android capability notes and non-push fallback.

## Phase 8 — Integration, Accessibility, Security & Performance Hardening
- Author `docs/DEMO_SCRIPT.md` and Playwright E2E covering Scenarios 1–8 across `360×800`, `375×812`, `390×844`, `768×1024`, and `1280×800` with zero horizontal overflow.
- Run `axe-core`, manual keyboard-only verification, Lighthouse mobile audit (targeting Performance `>= 85`, Accessibility `>= 95`), initial JS `< 200 kB` gzipped check, security header/rate-limit verification.

## Phase 9 — Vercel & MongoDB Atlas Preparation
- Create `api/index.js` serverless entrypoint + `vercel.json` (rewrites, SPA fallback, headers, cron backstop if eligible under Hobby plan limits — verified via official Vercel docs).
- Verify `vercel build` (if CLI installed/runnable cleanly or Vite/Node bundle checks) & check official Atlas/Vercel Hobby limits + Bengaluru-optimal regions (`ap-south-1` / `bom1`).

## Phase 10 — Final Handover
- Update `BUILD/README.md`, `BUILD/.env.example`, `docs/DEPLOY.md`, `docs/DEMO_SCRIPT.md`, `docs/ARCHITECTURE_DECISIONS.md`, `docs/TEST_RESULTS.md`, and `docs/KNOWN_LIMITATIONS.md`.
- Final verification run after last edit, followed by evidence-backed final report.

