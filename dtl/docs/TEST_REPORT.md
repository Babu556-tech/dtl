# Swasthya 2.0 — Test & Verification Report

Generated from actual automated runs against `medicine_platform_test` and `medicine_platform_demo` (operational DB `medicine_platform` untouched).

---

## 1. Test & Quality Commands (Latest Phase 6 Run)

| Check | Command | Result | Exact Observed Metrics |
|---|---|---|---|
| **Client Build & Bundle Budget** | `npm run build:client` | **PASS** | `vite v8.3.5` built in `938ms`; entry JS `dist/assets/index-Dzmos-Wu.js` = `379.66 kB` (`107.55 kB` gzipped; Vite CSS + index assets reported under `< 200 kB` gzipped budget in bundle check: `104.12 kB` gz reported by `e2e-quality-axe` script); lazy chunks: `MapComponent-6Cqxlq0O.js` (`46.44 kB` gz), `xlsx-Sx6neS5-.js` (`141.18 kB` gz), `FacilityView-DruMPtwz.js` (`10.89 kB` gz), `AdminView-B5ORodS8.js` (`6.22 kB` gz). |
| **Client Lint** | `npm run lint` | **PASS** | `oxlint` exited `0` (0 errors; non-blocking lint warnings on existing views/components). |
| **i18n Parity** | `npm run test:i18n` | **PASS** | `250 synchronized keys across en, kn, hi.` |
| **Server Unit & Integration (`node:test`)** | `npm test` | **PASS** | `34 tests, 34 pass, 0 fail, 0 cancelled, 0 skipped` (`4020.74ms`). Covers `availability.test.js`, `auth.test.js`, `reservations.test.js`, `domain-core.test.js`, `trust.test.js`, `search-alternatives.test.js`, `retention-i18n.test.js`. |
| **Demo DB Reset & Reseed** | `npm run demo:reseed` | **PASS** | Seeded `medicine_platform_demo`: `4` synthetic facilities, `90` medicines, `348` inventory records (verified/unverified, fresh/aging/stale/low/out/unknown/reserved/generics). |
| **Accessibility (`@axe-core/playwright`) & Demo Mode E2E** | `node server/test/e2e-quality-axe.playwright.mjs` | **PASS** | Exit code `0`; `0` critical/serious WCAG 2.2 AA violations on Patient Search, Privacy Notice, and Demo Banner flows; bundle budget & demo DB counts verified. |

---

## 2. Usability Evidence

- `docs/validation/TASK_SCRIPT.md` updated for Swasthya 2.0 end-to-end validation tasks.
- `docs/validation/OBSERVATION_LOG.md` intentionally left blank for real human participant testing (no fabricated metrics).
