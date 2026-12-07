# Swasthya 2.0 — UX & Field Domain Research

This document explicitly separates **documented external/regulatory findings** from **engineering assumptions** requiring validation during live user testing.

---

## 1. Documented Findings (Verified External & Regulatory Context)

### 1.1 Medicine Identification, Brand vs Generic & Strip Literacy (India)
- **Look-Alike Sound-Alike (LASA) & Brand Dominance:** Public e-pharmacy patterns (Tata 1mg, PharmEasy, Apollo) consistently elevate the **chemical salt composition** directly below brand names because Indian prescriptions commonly specify brand names (`Dolo 650`, `Azithral 500`, `Augmentin Duo`) while public dispensaries (PMBJP / Jan Aushadhi) stock generics (`Paracetamol Tablets IP 650 mg`, `Azithromycin Tablets IP 500 mg`).
- **Pack Size & Strip Confusion:** Published Jan Aushadhi (PMBI/BPPI) circulars sell generics across varying strip sizes (`10's` vs `15's`, `3's` vs `10's`). Comparing pack MRP without normalizing to **per-unit price alongside explicit pack size** causes false price conclusions.
- **Safety Guardrail on Generic Swaps:** Both commercial e-pharmacies and clinical safety guidelines require exact equivalence (active ingredient set, strength, dosage form) plus an explicit pharmacist/prescriber check disclaimer rather than presenting substitutions as medical advice.

### 1.2 Why Patients Travel in Vain & Reservation Abandonment Triggers
- **Unverified / Outdated Stock:** Aggregators without store-level sync (like directory-style locators) send patients to closed counters or zero-stock shelves, eroding trust on first failure.
- **Phone Verification Escape Valve:** When pharmacy inventory freshness exceeds 24–48 hours, presenting a prominent **Call pharmacy** action alongside closing times prevents wasted travel better than hiding stock completely.
- **Urgency & Friction at Booking:** Mandatory login, multi-step address forms, or mandatory phone OTP screens cause high abandonment for acute needs (fever, antibiotics, pediatric syrups). Accountless reservations using an optional name + instant pickup code + local countdown minimize abandonment.

### 1.3 Pharmacy Staff Reality (Small Retail, PHC & Hospital Counters)
- **Dual Counter Burden:** Small Indian pharmacies serve walk-in customers simultaneously while holding reservations; desktop tables work well for afternoon bulk stock entry, whereas mobile-sized screens require fast single-tap **`Verify unchanged`** confirmations and large numeric **pickup code** entry.
- **Spreadsheet Import Pitfall:** Importing stock CSVs from billing software shows paper ledger quantities, not necessarily physical shelf checks; auto-marking CSV imports as freshly verified corrupts trust scores (`import -> preview -> review -> explicit physical verification` prevents false freshness).

### 1.4 Multilingual Support (`en`, `kn`, `hi`) & Mobile Bandwidth Constraints in India
- **Script Mixing Reality:** Bengaluru patients frequently search English phonetic/brand terms (`dolo650`, `paraceta`) or Kannada/Hindi symptom descriptions even while browsing localized labels.
- **Clinical Safety Constraint on Translation:** UI chrome, navigation, error messages, and instructions must translate completely (`en`, `kn`, `hi`), whereas **chemical composition, dosage strengths (`mg`, `mcg`, `IU`), and brand identities** must remain pharmacopoeially exact without distorting chemical names.
- **Low-End Viewport & Bandwidth:** Baseline mobile devices (`360×800`) on 3G/4G networks require lean initial JS (`<200 kB` gzipped), delayed loading of heavy map (`Leaflet`) and spreadsheet (`SheetJS`) dependencies, explicit 44×44 px touch targets, and non-color-dependent status indicators.

### 1.5 Indian DPDP Act 2023 & Data Protection Principles
- Under the **Digital Personal Data Protection (DPDP) Act, 2023** & DPDP Rules:
  - Healthcare/patient data is high-risk; **data minimization** forbids collecting unnecessary diagnoses, medical histories, or mandatory phone numbers when unnecessary for fulfilling a counter hold.
  - **Informed privacy notice** must state what is collected, why, retention duration, and contact channel.
  - **Storage limitation** requires automated anonymisation/deletion once the hold lifecycle purpose ends (configured 90-day retention sweep; **no legal compliance claim is made** without formal institutional DPO legal review).

### 1.6 Web Push & Serverless Platform Constraints (Verified Platform Docs)
- **iOS Safari (`16.4+`):** Web Push works **only** when installed to the Home Screen and launched in `standalone` mode; regular Safari tabs do not support `PushManager` subscriptions. Android Chrome/Edge allow Web Push from tabs, though OEM battery savers may delay background delivery. Fallback links (copy link, WhatsApp share, `.ics` calendar) are essential across all devices.
- **Vercel Hobby Plan & MongoDB Atlas M0:**
  - Hobby plan allows 1 deployment region (`bom1` / Mumbai aligns with Bengaluru latency) and restricts scheduled cron jobs to **once per day** (`300s` max function duration, `512 MB` storage / `500` concurrent connections on Atlas M0 3-node replica set in `ap-south-1`).
  - Therefore, reservation expiry correctness **cannot** wait on daily cron execution; lazy expiry inside read/reserve API flows is mandatory.

---

## 2. Engineering Assumptions Requiring Live Usability Validation

> The following are explicit hypotheses (not pre-proven facts) scheduled for testing via [TASK_SCRIPT.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/docs/validation/TASK_SCRIPT.md) and logged in [OBSERVATION_LOG.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/docs/validation/OBSERVATION_LOG.md):

1. **Closing-Time Hold Refusal (`CLOSING_SOON` < 60 min):** Assuming patients understand why a pharmacy closing in <60 minutes declines a new reservation and prefers a `Call pharmacy` fallback instead of hiding the store.
2. **Dual Label Separation (`Stock Status · Freshness`):** Assuming low-literacy users quickly grasp `"Check by phone · Last verified 30 hours ago"` without expecting guaranteed stock.
3. **Anonymous Link Recovery (`/r/:id#secret`):** Assuming walk-in patients can copy, WhatsApp-share, or bookmark their private reservation link on their phone without losing their pickup code across sessions.
4. **Staff `"Verify unchanged"` Batch Flow:** Assuming PHC/Jan Aushadhi clerks can review and confirm 10 unchanged stock rows in under 60 seconds during a shift check.

