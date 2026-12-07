# Swasthya 2.0 — Clean-Clone Run & Demo Walkthrough Guide

> **Safety Rule:** Operational data lives in `medicine_platform`. All simulated demo data lives exclusively in `medicine_platform_demo` and displays a persistent **DEMO MODE** banner across the application.

---

## 0. Clean Demo Setup (From Scratch)

1. Ensure MongoDB Community Server is running on `mongodb://127.0.0.1:27017`.
2. From `dtl/BUILD`, verify `.env` / `server/.env` has `JWT_SECRET` and `ADMIN_PASSWORD` (see [README.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/README.md)).
3. Reset & seed **only** the isolated demo database (`4` facilities, `90` medicines, `348` inventory records):
   ```powershell
   npm run demo:reseed
   ```
4. Build the client (or run Vite dev server) and start the server in **DEMO MODE**:
   ```powershell
   npm run build:client
   npm run demo:server
   # Optional for hot-reload client in a second terminal:
   npm run client
   ```
5. Open `http://localhost:5000/` (production bundle) or `http://localhost:3000/` (Vite dev proxy). Confirm the amber top banner reads:
   `DEMO MODE – Simulated pharmacies, prices and inventory. Not live availability.`

---

## 1. Patient Flow (No Login Required)

1. **Direct Search, Typo & Space-Insensitive Matching:**
   - Search `dolo 650`, `paraceta`, or `dolo650`.
   - Select an exact strength from the **Strength Selector** (`500mg` tablet vs `650mg` tablet vs syrup).
2. **Stage-2 Sort, Freshness & Side-by-Side Comparison:**
   - Toggle **Freshest** / **Nearest** / **Cheapest** (stale `>48h` entries stay guarded below fresh/aging stock with no hold button).
   - Select up to 3 pharmacies with **Compare** and click **Compare Pharmacies** to inspect price per unit, opening hours, last verified time, and reliability sample counts.
3. **Symptom Query & No-Results Guardrails:**
   - Search `fever` / `ಜ್ವರ` -> opens **Ask your pharmacist** category guidance (no product auto-recommendation).
   - Search `xyzqwerty999` -> displays `"This medicine is not in our current catalog."` with zero fabricated listings.
4. **Exact Generic Substitutes (`Composition + Strength + Form`):**
   - Search `azithral` and click **Generic Substitutes** -> confirms `"Same ingredient, strength and form. Confirm with your pharmacist or prescriber."`, price per unit, and Jan Aushadhi option.
5. **4-Hour Hold Pass & Cross-Device Private Link (`/r/:id#secret`):**
   - Click **Lock 4-Hr Pass** on fresh stock (closing time >= 60 mins away), optionally enter nickname, and click confirm.
   - Observe the large 6-digit pickup code, collect-by time vs pharmacy closing time, and copy/open `/r/:id#secret` in an incognito window.

---

## 2. Pharmacy Staff Flow (`staff` / `password123`)

1. Open **Pharmacy & Hospital Portal** and sign in (`staff` / `password123`).
2. Inspect **Priority Attention Cards** (Active holds -> Stale/unverified -> Low/Out-of-stock).
3. In **Stock Update Workspace**, click **Verify unchanged** on unchanged items, edit quantities on changed items, and click **Submit Verified Update(s)** in one batch.
4. In **Pickup Code Lookup & Dispense Desk**, enter demo code `822617`, click **Find Hold**, and click **Collect & Dispense**.
5. Open **Excel / CSV Import**, verify invalid/cross-facility row blocking, check **I physically verified these quantities**, and commit.

---

## 3. Admin Flow (Seeded Only)

1. Click **Admin Panel** in footer and sign in with seeded admin credentials from `.env`.
2. View live **Analytics & Telemetry** (`SearchEvent` volume, `Reservation` status funnel, inventory freshness breakdown — zero static sample curves).
3. Under **Facilities**, approve or suspend a facility and verify entries appear under **Audit Logs**.
4. Under **Inventory Drill-Down**, expand a stale facility to inspect individual stale/unverified medicines.
