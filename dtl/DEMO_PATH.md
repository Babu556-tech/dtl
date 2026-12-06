# Swasthya — Click-by-Click Demo Path

> All seeded records below are **demo data** (`npm run seed` inside `dtl/BUILD`).

---

## 0. Clean Setup (From Scratch)

1. Ensure MongoDB Community Server is running on `mongodb://127.0.0.1:27017/medicine_platform`.
2. Verify `dtl/BUILD/.env` and `dtl/BUILD/server/.env` define `JWT_SECRET` and `ADMIN_PASSWORD` (see `dtl/BUILD/.env.example`).
3. From `dtl/BUILD`, seed demo data and start both servers:
   ```powershell
   npm run seed
   npm run server
   # In a second terminal:
   npm run client
   ```
4. Open `http://localhost:3000/` in a desktop browser (e.g. `1280×800`) or mobile viewport (e.g. `375×812`).

---

## 1. Patient Flow (No Login Required)

1. **Search English brand / generic (`Dolo 650` / `paracetamol`):**
   - On **Find Medicines**, type `dolo` in the search box and press **Enter** or click **Search**.
   - **Expected:** Results rank **Fresh (`<24h`)** facilities first (`Sri Balaji Chemist`, `Government PHC Dispensary`), followed by **Aging (`24-48h`)** (`Sri Omkara Pharmacy`, `LifeLine 24/7`), and **Stale (`>48h`)** (`RV Campus Medical Store`) at the bottom with an amber caution badge `⚠ Reported In Stock (Stale >48h)` and exact `Updated:` timestamp.
2. **Switch Language & Search Kannada Alias:**
   - Use the language dropdown in the top-right navbar and select **ಕನ್ನಡ (Kannada)**.
   - **Expected:** Navbar tabs, hero heading, filter pills, and card buttons immediately translate to Kannada.
   - Type `ಜ್ವರದ ಮಾತ್ರೆ` and click **ಹುಡುಕಿ** (Search) (or switch back to **English** afterward).
   - **Expected:** `Dolo 650` appears first with `Fresh` status.
3. **Unknown Availability (No Inventory Record):**
   - Search `insulin`.
   - **Expected:** `Insulin Glargine 100 IU (Demo)` displays `? Unknown` availability, `"No pharmacy inventory reported yet for this medicine."`, and the **Lock 4-Hr Pass** button is disabled.
4. **Generic Alternatives (Out-of-Stock -> Jan Aushadhi):**
   - Search `azithral`.
   - At `Sri Balaji Chemist` (`Out of Stock`), click **See Generic Substitutes**.
   - **Expected:** `AlternativesModal` opens showing `Jan Aushadhi Azithromycin 500` (cheaper generic equivalent) and nearby facilities carrying `Azithral 500`.
   - Click **Reserve** on `Jan Aushadhi Azithromycin 500`.
5. **4-Hour Hold Pass (Minimal Optional Nickname Only):**
   - In the reservation modal, choose quantity `1` (or `2`), optionally type a nickname (no phone number or login required), and click **Confirm 4-Hour Hold Pass (Free)**.
   - **Expected:** A random **6-digit pickup code** and live `03h : 59m : ...` countdown appear.
   - Click **Done • View My Active Holds**, then click **My Passes** in the navbar.
   - **Expected:** Your active hold pass is listed with **Open Directions**, **Call Store**, **Verify Stock**, **Cancel Hold**, and **Clear Pass**.
6. **Cancel Hold (Optional Check):**
   - On a second hold or test hold in **My Passes**, click **Cancel Hold**.
   - **Expected:** The hold transitions to **Cancelled** and releases `reserved_quantity` once on the server.
7. **Trust Loop (Feedback & Report Incorrect Availability):**
   - Return to **Find Medicines**, search `dolo`.
   - Click the **Report** (red octagon) icon on a facility card, choose `"Stock shown in app was actually out of stock"`, and click **Submit Report**.
   - **Expected:** Search refreshes and that facility's `⭐ XX% Trust` badge decreases immediately.
   - Click the **Verify Stock** (green thumbs-up) icon, choose `Yes, Available!`, rate 5 stars, and click **Submit Feedback**.
   - **Expected:** Reliability score updates and refreshes in the search list.

---

## 2. Staff Flow (Email/Username + Password)

1. Click **Pharmacy & Hospital Portal** in the navbar.
2. Under **Sign In**, enter demo staff credentials:
   - Username: `staff` | Password: `password123`
   - Click **Sign In to Facility Portal**.
3. **Dispense Hold Pass:**
   - In **Quick Dispense & Token Verification Desk**, enter the 6-digit pickup code from Step 1.5 (or the seeded demo code `822617`) and click **Verify & Process**.
   - **Expected:** Confirmation banner appears; inventory `quantity` and `reserved_quantity` both decrement cleanly.
   - Enter an invalid code like `000000` and click **Verify & Process**.
   - **Expected:** Rejected with `"No matching reservation found for your facility with this pickup code"`.
4. **Update Stock & Validate Spreadsheet Import:**
   - Click a stock status badge (e.g. `In Stock` -> `Low Stock`) to toggle it live.
   - Click **Excel / CSV Import**, download the sample template or upload a `.xlsx`/`.csv` file.
   - **Expected:** Preview table shows row-by-row validation and blocks import if invalid or duplicate rows are present.

---

## 3. Admin Flow (Seeded via Script/Env Only)

1. Click **Admin Panel** in the footer, and sign in with the seeded admin credentials from `.env` (`ADMIN_USERNAME` / `ADMIN_PASSWORD`).
2. Open **Shop Approvals** to verify a newly registered `pending` facility (only `verified` facilities appear in patient search).
3. Open **User Reports** to inspect and resolve patient reports submitted in Step 1.7.
