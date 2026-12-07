# Swasthya 2.0 — Master Demonstration Script (Scenarios 1–8)

Runs deterministically against `medicine_platform_demo` (`DEMO_MODE=true`; operational DB `medicine_platform` never touched).

---

## Setup Before Walkthrough

```powershell
cd c:\Users\bsg\Desktop\dtl_temp\dtl\BUILD
npm run demo:reseed
npm run demo:warm
npm run demo:server
```

Demo accounts (password `DEMO_PASSWORD`, dev default `Swasthya@Demo26`):
- **F1 (`Arogya Jan Aushadhi Kendra`, Jayanagar):** `kendra.jayanagar@swasthya.demo`
- **F2 (`Sanjeevini PHC Dispensary`, Hebbal):** `phc.hebbal@swasthya.demo`
- **F3 (`Nirmaya 24x7 Pharmacy`, Indiranagar):** `nirmaya.indiranagar@swasthya.demo`
- **F4 (`City General Hospital Pharmacy`, Shivajinagar):** `cgh.pharmacy@swasthya.demo`
- **Admin:** `admin@swasthya.demo` (route `/admin`, unlisted from patient UI)

---

## Scenarios 1–8 Sequence

1. **Scenario 1 — Medicine Discovery:** Search `dolo650` and `paraceta`; open **Dolo 650** (`/medicine/med-dolo-650`).
   - Verify **F3** (`Nirmaya 24x7 Pharmacy`) is `In stock` + `Fresh` (`2 hours ago`) & reservable.
   - Verify **F4** (`City General Hospital Pharmacy`) is `Check by phone` + `Last verified 30 hours ago`.
   - Verify **F2** (`Sanjeevini PHC Dispensary`) is `Out of stock`.
   - Verify **F1** (`Arogya Jan Aushadhi Kendra`) shows `No information`.
   - Verify generic equivalent (**Jan Aushadhi Paracetamol 650**) appears below with comparable pack size & note: *"Same composition, strength and form. Confirm any substitution with your pharmacist or prescriber."*
2. **Scenario 2 — Accountless Patient Reservation:** At **F3**, tap **Reserve medicine** (1 pack, no phone/login), inspect pickup code + `/r/:id#secret` URL + local countdown.
3. **Scenario 3 — Staff Collection:** Open `/staff`, sign in as `nirmaya.indiranagar@swasthya.demo`, open **Collect**, enter pickup code, click **Find Reservation** -> **Collect & Dispense**. Verify `status === 'collected'`, `reserved_quantity === 0`, and `quantity === 119`.
4. **Scenario 4 — Staff Rejection & Patient Recovery:** Sign in at `/staff` as `cgh.pharmacy@swasthya.demo` (**F4**), lookup seeded pickup code `822617`, reject with reason `"Shelf physical count short"`. Patient opens `/r/res-demo-f4-eligible#...` -> sees rejection reason and **Find this medicine at another pharmacy**.
5. **Scenario 5 — Concurrent Last-Unit Reservation:** Fire two simultaneous reservation requests for the single remaining unit (`qty: 1`) of **Azithral 500** at **F2**. Exactly `1` returns `201` and `1` returns `409 INSUFFICIENT_STOCK`.
6. **Scenario 6 — Inventory Verification:** Sign in as `kendra.jayanagar@swasthya.demo` (**F1**), open **Stock**, click **Verify unchanged** on 10 aging rows (`26–40h`) and modify 2 quantities -> **Review & Save** -> confirm `AuditLog` (`BULK_VERIFY_INVENTORY`) & fresh timestamps (`< 1m`).
7. **Scenario 7 — Administration Observatory:** Open `/admin`, sign in as `admin@swasthya.demo`. Confirm **F2** highlights weakest quality (`~70% stale`), **F4** open stock report appears, reliability tiers match feedback counts (`F3`: Established `12`, `F1`: Limited `5`, `F2`: Insufficient `1`), and audit trail captures all mutations.
8. **Scenario 8 — Facility Onboarding Gate:** Register a new facility under `/staff` (`New Pharmacy`), verify stock writes are blocked (`403 FACILITY_NOT_VERIFIED`), approve in `/admin`, and confirm stock publishing succeeds afterwards.

