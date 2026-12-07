# Swasthya 2.0 — Architecture Decisions Record (ADR)

Every major engineering choice is recorded below with Problem, Evidence, Decision, Alternatives, Consequences, and Validation need. Previous Phase 0–7 baseline choices from `docs/DECISIONS.md` are consolidated and extended here for Swasthya 2.0.

---

### ADR-001: Modular Monolith on Express + React 19 + MongoDB
- **Problem:** Keep Swasthya simple enough for serverless Vercel deployment and college prototype maintenance while isolating clinical domains cleanly.
- **Evidence:** The current Express server handles 14 Mongoose models and 8 controllers cleanly inside one runtime; splitting into microservices would add network latency, cross-service transactions, and deployment overhead.
- **Decision:** Retain a domain-oriented modular monolith (`routes` -> `controllers` -> `services` -> `domain` -> `models`).
- **Alternatives Considered:** Separate auth/search/reservation microservices.
- **Reason for Selection:** Single atomic deployment target on Vercel, shared pure domain functions (`availability`, `compositionMatcher`, `openingHours`), zero RPC failure modes.
- **Consequences:** All modules share one Node bundle and MongoDB connection pool; strict folder boundaries prevent cross-module coupling.
- **Needs Usability Validation:** No.

### ADR-002: Database Isolation (`medicine_platform` vs `medicine_platform_demo` vs `medicine_platform_test`)
- **Problem:** Prevent automated tests and deterministic demo resets from mutating live/operational records.
- **Evidence:** Operational data currently resides in `medicine_platform`, while demo/test runs perform destructive resets.
- **Decision:** Strictly partition databases via `MONGODB_URI` / `MONGODB_DB`: `medicine_platform_demo` for deterministic demo (`DEMO_MODE=true`), `medicine_platform_test` for automated suites, leaving `medicine_platform` untouched.
- **Alternatives Considered:** Tenant flag inside one shared database.
- **Reason for Selection:** Collection-level wipe (`demo:reset`) is zero-risk when isolated by database name.
- **Consequences:** Environment variables must explicitly target `MONGODB_DB` in Vercel Preview vs Production.
- **Needs Usability Validation:** No.

### ADR-003: Incremental TypeScript Adoption Inside Client (`src/types` + Typed Modules + Preserved JSX)
- **Problem:** Spec lists `src/types/`, `hooks/`, `lib/`, `app/` with React 19 + Vite + TypeScript, while current client files are JavaScript `.jsx`.
- **Evidence:** 20+ existing `.jsx` components and Vite 8 already compile fast (`~1s`, `130 kB` gz entry); wholesale mechanical renaming of working UI logic creates unnecessary regression risk without adding runtime value.
- **Decision:** Add TypeScript support cleanly (`typescript`, `tsconfig.json` with `allowJs: true`) and type core contracts/hooks/services/new components under `src/types/`, `src/lib/`, `src/hooks/`, and redesigned pages in `.ts/.tsx` while refactoring existing modules cleanly.
- **Alternatives Considered:** Pure JavaScript everywhere vs rewriting every legacy `.jsx` file to strict `.tsx` immediately.
- **Reason for Selection:** Preserves working code incrementally while giving compile-time safety to API contracts, availability state types, and reservation models.
- **Consequences:** `tsc --noEmit` can type-check new `.ts/.tsx` modules cleanly during builds.
- **Needs Usability Validation:** No.

### ADR-004: Lazy Reservation Expiry + Protected Maintenance Endpoint (Serverless-Safe)
- **Problem:** Current `setInterval` sweeper fails on Vercel Serverless Functions, where no persistent background process exists.
- **Evidence:** Section 11 & 17 require correctness independent of cron execution.
- **Decision:** Execute idempotent `expireOverdueReservations({ facilityId, medicineId })` lazily before search/medicine availability reads and inside reservation creation, paired with `POST /api/maintenance` authenticated by `Authorization: Bearer <CRON_SECRET>` for scheduled cleanup. Only enable `setInterval` in long-lived local `node server.js` mode.
- **Alternatives Considered:** Vercel Cron-only expiry (up to daily delay on Hobby plan) or external queue workers.
- **Reason for Selection:** Guarantees patients and staff never observe phantom reserved stock from expired holds, regardless of cron frequency.
- **Consequences:** Adds one indexed query on overdue reservations when reads/writes occur; mitigated by composite index `{ status: 1, hold_expires_at: 1 }`.
- **Needs Usability Validation:** Yes (verify hold transition visibility on mobile UI).

### ADR-005: MongoDB-Backed Rate Limiting + HTTP-Only Session Cookie + Token Fallback
- **Problem:** In-memory `Map` rate limiting resets between serverless invocations; storing staff/admin JWTs only in `localStorage` exposes tokens to XSS.
- **Evidence:** Vercel functions do not share memory across instances; pickup code brute-force protection must persist across cold starts.
- **Decision:** Store rate-limit counters in a MongoDB `RateLimitBucket` collection with TTL index; issue `HttpOnly; SameSite=Lax; Secure` (in HTTPS) cookies for staff/admin web login while continuing to accept `Authorization: Bearer` headers for automated integration tests and stateless API callers.
- **Alternatives Considered:** Redis/Upstash external service vs cookie-only breaking existing bearer tests.
- **Reason for Selection:** Zero new infrastructure/cost on Atlas + keeps existing API regression tests intact.
- **Consequences:** Login & logout update cookie and client session state safely; staff routes inspect `req.cookies` or `Authorization`.
- **Needs Usability Validation:** No.

### ADR-006: Replica-Set Transaction Helper With Single-Node Compatibility
- **Problem:** Multi-document reservation writes (status update + inventory decrement) require MongoDB transactions when running on a replica set (Atlas / local RS), whereas current local Windows `mongod` (`v9.0.4`) defaults to standalone (`isReplicaSet: false`).
- **Evidence:** Atlas free-tier and replica-set clusters support multi-document ACID transactions; standalone `mongod` rejects `startSession().withTransaction()`.
- **Decision:** Detect `mongoose.connection.client.topology` / `hello.setName` to run real MongoDB multi-document transactions when a replica set is active (tested explicitly against a replica set / memory replica set in `node:test`), and use atomic conditional updates + compensating rollback when running against a standalone dev `mongod`.
- **Alternatives Considered:** Failing startup unless standalone local Windows service is reconfigured.
- **Reason for Selection:** Runs seamlessly on both standalone local Windows dev AND Atlas / single-node replica-set environments, with real transaction verification in automated tests.
- **Consequences:** Document replica-set setup step for local transaction testing in `docs/DEPLOY.md` and `README.md`.
- **Needs Usability Validation:** No.

### ADR-007: Search & Substitution Rules (No Symptom Mapping, Strict Composition/Strength/Form)
- **Problem:** Patients search by symptoms, brand names, typos, or spacing variants (`dolo650`, `paraceta`), and pharmacists warn against unsafe generic mismatches across FDCs or strengths.
- **Evidence:** Tested in `search-alternatives.test.js` and documented in patient safety rules.
- **Decision:** Keep custom in-memory multi-stage catalog index (`searchIndexService.js`) emitting explicit `match_reason`, route symptom words to neutral `"Ask your pharmacist"` category view (logging anonymized unmet intent), and enforce exact composition-set + strength + form equality (`compositionMatcher.js`) with mandatory pharmacist confirmation notice.
- **Alternatives Considered:** Database regex only or LLM/symptom-to-drug mapping.
- **Reason for Selection:** Sub-millisecond deterministic matching on ~90–500 medicines without unsafe clinical recommendations.
- **Consequences:** Index invalidates/rebuilds cleanly in serverless cold starts or after medicine writes.
- **Needs Usability Validation:** Yes (tested across Task Script scenarios).

---

### ADR-008: Calm Home Screen + Dedicated `/medicine/:id` & Max-4 Mobile Bottom Navigation
- **Problem:** Existing UI exposes `Pharmacy & Hospital Portal` and `Admin Panel` directly to patients alongside dense sorting/filter controls on the home view.
- **Evidence:** Competitor analysis (Tata 1mg PDP vs Jan Aushadhi minimal home) and low-literacy mobile UX guidelines (`360×800` baseline) show single-purpose home discovery plus separated product/store views lower cognitive load.
- **Decision:** Use a 4-item patient bottom bar (`Search`, `Reservations`, `Pharmacies`, `More` with Language/Help/Privacy/About/For pharmacies -> `/staff`), move Staff to `/staff` and Admin to unlisted `/admin`, replace `"Hold Pass"`/`"My Passes"` with `"Reservation"`/`"Reservations"`, and route product selection to `/medicine/:id`.
- **Alternatives Considered:** Keeping single-page expanded accordions on `/`.
- **Reason for Selection:** Supports bookmarkable deep links (`/medicine/:id`, `/r/:id#secret`), cleanly isolates clinical info from store availability, and aligns with WCAG 2.2 AA touch targets (`>=44px`).
- **Consequences:** All patient bookmark/share links remain clean across reloads.
- **Needs Usability Validation:** Yes.

### ADR-009: Request-to-Join Onboarding + Facility Approval Gate
- **Problem:** Public `POST /api/auth/register` previously allowed self-linking to any `facilityId` as `owner` and failed to block pending facilities from publishing stock.
- **Evidence:** Phase 0 code audit of `authController.js` (`L226-L231`) and `inventoryController.js`.
- **Decision:** Require administrator approval (`StaffJoinRequest` / facility `status: 'verified'`) before staff credentials can publish stock or access an existing facility; reject unauthorized `facilityId` self-binding at `register`.
- **Alternatives Considered:** Open facility registration with post-hoc moderation.
- **Reason for Selection:** Prevents inventory poisoning and unauthorized facility takeover.
- **Consequences:** Scenario 8 facility onboarding requires admin approval before stock publishing succeeds (`403 FACILITY_NOT_VERIFIED`).
- **Needs Usability Validation:** No.

---

## Screen, Route & API Contract Summary (Phase 1 Design)

### Frontend Route Map (`client/src/app/`)
| Route | Portal | Purpose |
|---|---|---|
| `/` & `/search` | Patient | Calm home (`Find medicines before visiting a pharmacy`), search, voice confirm, recent searches, 6 categories, search results cards |
| `/medicine/:id` | Patient | Clinical monograph header, pharmacy availability cards (default `Freshest`), compare up to 3, lazy map toggle, strict generics |
| `/pharmacies` | Patient | Verified pharmacy directory by distance / PIN code + lazy map |
| `/reservations` | Patient | Local-device reservations list, open by `/r/:id#secret` link, clear local state |
| `/r/:id` (& `/reservations/:id`) | Patient | Reservation details (`/r/:id#secret`), pickup code, countdown, WhatsApp/`.ics`/Web Push, cancel, alternate pharmacy recovery |
| `/more`, `/privacy`, `/about` | Patient | Language (`en`/`kn`/`hi`), Help, DPDP Privacy Notice, About Swasthya, `For pharmacies` (`/staff`) |
| `/staff` (`/staff/stock`, `/staff/collect`, `/staff/more`) | Staff | Email/password sign-in, request-to-join, `Today` action queue, `Stock` workspace + import, numeric `Collect` keypad |
| `/admin` | Admin | Unlisted admin portal: facility/staff approvals, password resets, quality/stale drill-down, reports, feedback tiers, audit log |
| `*` | Shared | 404 recovery page (`Back to Search`) |

### Backend API Extensions (Phase 2 Contract)
- `GET /api/v1/medicines/suggest?q=` → disambiguated suggestions (`Brand — Generic — Strength — Form`) + categories/symptom detection.
- `GET /api/v1/medicines/:id` → clinical medicine details, evaluated verified facility stock (`evaluateAvailability` after `expireOverdueReservations`), and exact generic substitutes.
- `GET /api/v1/reservations/:id/ics?secret=` → `text/calendar` `.ics` pickup reminder download.
- `POST /api/v1/push/subscribe` & `DELETE /api/v1/push/unsubscribe` & `GET /api/v1/push/vapid-public-key` → Web Push VAPID storage & dispatch.
- `POST /api/v1/maintenance` → `CRON_SECRET`-authenticated overdue expiry + reconciliation + retention sweep.
- `GET /api/v1/admin/staff-requests`, `PUT /api/v1/admin/staff-requests/:id`, `POST /api/v1/admin/users/:id/reset-password` → Admin onboarding & credential management.
