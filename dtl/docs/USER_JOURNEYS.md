# Swasthya 2.0 — Core User Journeys

Mapped across Patient (`360×800` mobile baseline), Pharmacy Staff (`/staff`), and Administrator (`/admin`).

---

## 1. Patient Journey: Search → Verify → Reserve → Collect

### 1.1 Discovery & Search (`/`, `/search`)
1. **Calm Home Entry:** Displays headline `"Find medicines before visiting a pharmacy."`, dominant search box, optional voice mic button, compact location/PIN-code selector (optional — never blocks search), up to 5 locally cached recent searches, and 6 non-prescriptive category shortcuts (`Fever and pain relief`, `Diabetes`, `Blood pressure`, `Allergy`, `Antibiotics`, `ORS and hydration`).
2. **Disambiguated Autocomplete:** Typing `dolo650` or `paraceta` triggers debounced suggestions displaying `Brand/Generic — Composition — Strength — Form` (e.g., `Dolo 650 — Paracetamol — 650 mg — Tablet`), avoiding noisy strength-chip walls prior to selection.
3. **Symptom Guardrail:** Typing symptom queries (`fever`, `cough`, `body pain`) never maps to a medicine; opens a neutral `"Ask your pharmacist"` category view and logs anonymized unmet search intent.
4. **Search Results Cards:** Grouped clearly per product with Rx badge, pack size, number of verified pharmacies reporting availability, and lowest comparable per-unit price (when known). Tapping a card opens `/medicine/:id`.

### 1.2 Medicine Verification & Comparison (`/medicine/:id`)
1. **Product Header (Separated from Stock):** Brand/generic identity, manufacturer (or `Unknown`), exact composition, strength, form, pack size, pack MRP, per-unit price (`₹/unit`), and prescription status.
2. **Pharmacy Availability List (Default: `Freshest`):**
   - Options: `Freshest` (default) | `Nearest` | `Cheapest`.
   - Separate status badges per pharmacy card: Stock status (`In stock`, `Low stock`, `Out of stock`, `Check by phone`, `No information`) + Freshness (`Verified 2h ago` `<24h`, `Last verified 30h ago` `24–48h`, `Stale >48h`, `Unknown`) + Today's closing status + Distance + Call link.
   - `Compare` toggles up to 3 pharmacies side-by-side (`Compare Pharmacies` sheet/modal).
   - `Map view` toggle loads Leaflet lazily below a clear legend (`Verified fresh`, `Check by phone`, `Unavailable / unverified`).
3. **Generic Alternatives Section:** Lists strict composition-set + strength + form equivalents with explicit pack size comparison and note: *"Same composition, strength and form. Confirm any substitution with your pharmacist or prescriber."*

### 1.3 Accountless Reservation & Recovery (`/medicine/:id` → `/r/:id#secret`, `/reservations`)
1. **Reserve Medicine Drawer:** Shows selected medicine, pharmacy, quantity stepper (`1..available_quantity`), unit/total price, collection deadline (`min(now + 4h, closing_time)`), closing time, optional pickup name, and Rx reminder when applicable. Refuses reservation if pharmacy closes within 60 minutes (`CLOSING_SOON`) or stock is aging/stale/unknown.
2. **Reservation Details (`/r/:id#secret`):** Confirms ONLY after server response (`201`). Renders large 6-digit pickup code, reservation ID, status badge (`Confirmed` / `Pending` / `Collected` / `Rejected` / `Cancelled` / `Expired`), live local-time countdown, pharmacy hours, `Call pharmacy`, Google/OSM `Directions`, `Copy reservation link`, `Share via WhatsApp`, `Download .ics calendar`, optional Web Push prompt (detecting iOS standalone vs browser tab), recovery notice explaining why the secret link must be saved, and `Cancel reservation`.
3. **Recovery Paths:**
   - **Reservations Tab (`/reservations`):** Lists locally cached reservations cleanly (`This browser only — not a cloud account`), allows opening any `/r/:id#secret` URL directly, or clearing old local entries.
   - **Failed / Terminal Recovery:** If rejected (showing reason), cancelled, or expired, renders **`"Find this medicine at another pharmacy"`** deep-linking back to `/medicine/:id` with up to 3 currently reservable alternatives.

---

## 2. Pharmacy Staff Journey (`/staff`)

1. **Onboarding & Login:** Staff sign in at `/staff` via email + password (`DEMO_MODE=true` reveals 4 demo store quick-fill accounts; hidden in production). New pharmacies/staff submit a **Request to Join** (`pending` facility / staff request) blocked from inventory publishing until Admin verifies the facility.
2. **Today Tab (`/staff`):** Prioritized queues: reservations awaiting confirmation (`Pending`), active holds expiring within 60 minutes, low-stock items, stale inventory (`>48h`) needing verification, and recent store actions.
3. **Stock Tab (`/staff/stock`):**
   - Mobile: clean medicine cards with physical quantity, reserved quantity, available quantity, stepper, and one-tap **`Verify unchanged`**.
   - Desktop: dense searchable table with multi-row checkboxes, bulk inline updates, **review summary modal** before commit, and CSV/Excel import modal (`Upload -> Parse -> Validate -> Preview -> Review -> Commit`, where physical verification requires an explicit physical-check tick and cross-facility rows are rejected).
4. **Collect Tab (`/staff/collect`):** Large numeric pickup code keypad (`rate-limited`), instant preview of reservation details (medicine, quantity, nickname, expiry), `Confirm Collect` (reduces `quantity` & `reserved_quantity` together) or `Reject with reason`.

---

## 3. Administrator Journey (`/admin`)

1. **Unlisted Route:** Accessed directly at `/admin` (never shown in patient navigation).
2. **Facility & Staff Governance:** Review pending facility onboarding & staff join requests, approve/verify or suspend facilities, and trigger staff password resets (every action audited).
3. **Quality & Trust Oversight:** Surface weakest inventory-quality facilities (e.g., F2 stale % drill-down), triage open patient stock reports (`open -> resolved/dismissed`), inspect feedback logs + reliability tiers (`Insufficient evidence <3`, `Limited feedback 3–9`, `Established feedback >=10`), inspect real `SearchEvent` demand & `Reservation` funnel analytics, and browse the immutable audit trail.

