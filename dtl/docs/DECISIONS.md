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

---

## Deviations

> None yet. Any forced deviation from the specification will be logged here with its cause and smallest viable alternative.
