# Swasthya 2.0 — Engineering Decisions & Deviations Log

---

## Architecture & Implementation Decisions

### DEC-001: Database Isolation (`medicine_platform` vs `medicine_platform_demo` vs `medicine_platform_test`)
- **Options:**
  1. Reuse `medicine_platform` for automated tests and demo scripts.
  2. Enforce separate database names via `MONGODB_URI`: `medicine_platform` (operational/untouched), `medicine_platform_demo` (demo seed/reset/reseed & demo server), `medicine_platform_test` (automated `node:test` integration tests).
- **Choice:** Option 2.
- **Reason:** Guarantees automated test suites and demo seed wipes never mutate or corrupt operational data.

### DEC-002: Test Runner (`node:test` + `node:assert/strict`)
- **Options:**
  1. Add Jest or Vitest + Supertest for backend tests.
  2. Continue using Node.js 24 built-in `node:test` + `node:assert/strict` + native `fetch`.
- **Choice:** Option 2.
- **Reason:** Existing Phase 3/4 tests already run cleanly in ~3.4s using built-in `node:test` with zero extra test dependencies and direct HTTP exercising via ephemeral `app.listen(0)`.

### DEC-003: Legacy Diagnostics Module Gating
- **Options:**
  1. Delete diagnostic routes and schemas outright.
  2. Keep behind `ENABLE_DIAGNOSTICS` (`false` default) and `VITE_ENABLE_DIAGNOSTICS` (`false` default).
- **Choice:** Option 2.
- **Reason:** Matches frozen MVP instructions and preserves reversibility without cluttering patient/staff flows.

### DEC-004: Concurrency Control — Single-Document Conditional Updates vs Multi-Document Replica-Set Transactions
- **Options:**
  1. Require MongoDB replica-set initialization and wrap reservation create/collect/cancel/reject in Mongoose `ClientSession` transactions.
  2. Use single-document conditional `Inventory.findOneAndUpdate` + unique `idempotency_key` index + compensating rollback + periodic `jobs/reconciler.js` drift audit.
- **Choice:** Option 2 for local standalone MVP (documenting Option 1 as production path).
- **Reason:** Standalone `mongod` on `127.0.0.1:27017` has no replica set enabled; conditional atomic document updates guarantee last-unit safety while reconciliation detects/repairs edge crashes. Production clusters with replica sets can wrap the same operations in a MongoDB session transaction.

### DEC-005: Response Envelope With Non-Breaking Top-Level Compatibility
- **Options:**
  1. Immediately return only `{ success: true, data }` breaking all existing client calls until Phase 7.
  2. Use `envelopeMiddleware` to output `{ success: true, message?, data, ...compatKeys }` on 2xx and `{ success: false, error: { code, message } }` on 4xx/5xx.
- **Choice:** Option 2.
- **Reason:** Satisfies canonical envelope structure cleanly while letting existing routes and tests migrate incrementally without breakage.

### DEC-006: Hashing Guest Reservation Secret (`SHA-256`) & Fixed-Window Rate Limiter
- **Options:**
  1. Store plaintext `access_secret` or hash with `scrypt` (expensive per query).
  2. Generate 192-bit random `crypto.randomBytes(24)` secret, store SHA-256 hex digest in `access_secret_hash`, compare with `crypto.timingSafeEqual`, and return the secret once in `/r/:id#secret`. Pair pickup-code lookup with an in-memory fixed-window rate limiter (`rateLimit.js`, zero new npm packages).
- **Choice:** Option 2.
- **Reason:** 192 bits of entropy has zero brute-force feasibility under SHA-256 (`timingSafeEqual`), prevents leaked DB snapshots from exposing active holds, and avoids external Redis/rate-limit dependencies.

---

## Deviations

> None yet. Any forced deviation from the specification will be logged here with its cause and smallest viable alternative.
