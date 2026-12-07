# Swasthya 2.0 — Known Limitations & Explicit Constraints

1. **Local Standalone MongoDB vs Replica Set Transactions:**
   - The local MongoDB `v9.0.4` instance inspected at `127.0.0.1:27017` runs standalone (`isReplicaSet: false`).
   - `withMongoTransaction()` in [mongo.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/db/mongo.js) detects `hello.setName` and uses real multi-document ACID `ClientSession` transactions whenever connected to a replica set (e.g., MongoDB Atlas `M0`), while executing single-document conditional `findOneAndUpdate` + compensating rollback on standalone local instances.
2. **Lighthouse Audit Timeout:**
   - Running `npx --yes lighthouse` against headless Edge timed out after `120s` in this offline/local Windows environment. Initial patient JS bundle size (`128.44 kB` gzipped), lazy code splitting (`MapComponent`, `xlsx`, `FacilityView`, `AdminView`), and `@axe-core/playwright` (`0` critical/serious violations) are verified directly.
3. **Web Push Platform Constraints:**
   - Real VAPID sending via `web-push` activates only when `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` are supplied.
   - Per iOS Safari (`16.4+`) platform rules, Web Push requires Home Screen installation (`standalone` mode); browser tabs without standalone installation show fallback guidance (`Copy link`, `WhatsApp share`, `.ics` calendar export).
4. **Medicine & Facility Data Provenance:**
   - The 4 demo pharmacies (`F1–F4`), placeholder telephone numbers (`+91-80-0000-010x`), and curated 90-medicine prices are demonstration data isolated in `medicine_platform_demo`. Real pharmacy opening hours, verified phone numbers, and committed staff update cadence must be provided by participating stores before live rollout. Unverified manufacturers are marked `Unknown` rather than guessed.
5. **Vercel Deployment & DPDP Legal Review:**
   - Vercel configuration (`vercel.json`, `api/index.js`, `dtl/BUILD/vercel.json`, `dtl/BUILD/api/index.js`) is tested locally via `serverless-handler.test.js` and `npm run vercel-build`. Live `https://dtl-liard.vercel.app/` returned `500 FUNCTION_INVOCATION_FAILED` prior to this push; redeploying from the updated GitHub `main` branch with `MONGODB_URI`, `MONGODB_DB`, and `JWT_SECRET` configured in Vercel Dashboard is required to verify live cloud endpoints.
   - The `/privacy` notice describes DPDP-aligned minimization and 90-day retention mechanics but is **not** a substitute for formal institutional Data Protection Officer legal review.
6. **Physical Microphone & Real Diagnostic Facility Validation Pending:**
   - Web Speech (`SpeechRecognition` / `speechSynthesis`) permission denied, empty transcript, start/stop toggle, and unsupported browser fallbacks were verified via Playwright mocks in headless Edge; physical microphone hardware capture across Android/iOS browsers remains untested in CI.
   - Real-human usability trials and real diagnostic facility onboarding (replacing synthetic `FacilityService` entries in `medicine_platform_demo`) remain open before production rollout.

