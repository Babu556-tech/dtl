# Swasthya 2.0 — Implementation Progress

| Phase | Scope | Status | Exit Check & Notes |
|---|---|---|---|
| **0. Audit** | Gap analysis, decisions log, regression tests (`auth`, `reservations`, `trust`) | `Done` | Committed `docs/GAP_ANALYSIS.md`, `docs/DECISIONS.md`, `server/test/auth.test.js`; isolated test DB `medicine_platform_test`. `node --test`: 13/13 passed. |
| **1. Domain Core** | Migrations, `availability` pure function, reservation state machine, `idempotency_key`, closing-time expiry, `#secret` link, reconciliation job, response envelope, `SearchEvent` | `In Progress` | Starting data model migration, pure availability evaluator, reservation state machine, envelope middleware, and reconciliation job. |
| **2. Search & Ranking** | Fuzzy index, strength picker/autocomplete, match labels, no-results & symptom flows, exact generic matching, 2-stage ranking | `Pending` | — |
| **3. Patient UX** | Direct search, optional location + PIN code, comparison (3 stores), hold & collect-by UX, recovery, voice confirmation, i18n | `Done` | Committed `PatientView.jsx`, `CompareModal.jsx`, `ReservationModal.jsx`, `AlternativesModal.jsx`, `MyHoldsView.jsx` (`/r/:id#secret`), `errorMessages.js`. Main chunk: `107.51 kB` gz; Playwright 1280×800 & 375×812 passed. |
| **4. Staff UX** | Priority dashboard, Stock Update Workspace, ordered verification queue, reservation queue, pickup lookup, verified import | `Done` | Committed `FacilityView.jsx`, `ExcelUploadModal.jsx` (lazy `xlsx`, physical verification tick, cross-facility reject), `inventoryController.js` workspace batch. `xlsx` isolated in separate 141 kB gz chunk; Playwright 10-row batch + dispense + import passed. |
| **5. Admin UX** | Verification/suspension audit, facility→stale drill-down, reliability tiers/counts, live `SearchEvent` + reservation charts | `In Progress` | Removing static sample charts in `AnalyticsGraphView.jsx`, adding live `SearchEvent` & reservation telemetry, facility→stale medicines drill-down, and reliability rates with sample counts. |
| **6. Demo, Privacy & Quality** | `medicine_platform_demo` reset/reseed + banner, privacy page, 90d retention job, WCAG 2.2 AA / `axe-core`, lazy chunks (`<200 kB` gz) | `Pending` | — |
| **7. Structure Migration** | Feature folders (`features/patient|pharmacy|admin`), React Router, TanStack Query (where beneficial), cleanup | `Pending` | — |
