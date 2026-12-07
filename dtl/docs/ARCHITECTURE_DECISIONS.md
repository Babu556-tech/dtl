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

*Research decisions from Phase 1 (`UX_RESEARCH.md`, `COMPETITOR_ANALYSIS.md`, `USER_JOURNEYS.md`) will append ADR-008+.*
