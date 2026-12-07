# Real-User Validation Task Script (Swasthya MVP)

> **Instructions for Facilitator:** Read the scenario prompt aloud without guiding the participant to specific buttons. Record task completion, hesitation, errors, and quotes in `OBSERVATION_LOG.md`. Leave no leading hints.

---

## Task 1 — Check Freshness & Find Reliable Stock (Patient)
- **Scenario:** "You have a high fever and need **Dolo 650** (Paracetamol) quickly. Use the app to find a nearby store where you can trust the medicine is actually in stock right now."
- **Success Criteria:**
  - Participant enters `dolo` (or `paracetamol`) without logging in.
  - Participant identifies a **Fresh (`<24h`)** listing over an **Aging (`24-48h`)** or **Stale (`>48h`)** listing and notes the exact update time / caution on stale stock.

## Task 2 — Handle Out-of-Stock & Discover Generic Alternative (Patient)
- **Scenario:** "Your doctor prescribed **Azithral 500**, and Sri Balaji Chemist shows it is out of stock. Find an affordable equivalent and reserve 1 strip for pickup."
- **Success Criteria:**
  - Participant opens **See Generic Substitutes** on `Azithral 500`.
  - Participant selects a **Jan Aushadhi** or nearby stocked alternative and clicks **Reserve**.
  - Participant locks a **4-hour hold pass** (optional nickname only) and locates the 6-digit pickup code.

## Task 3 — Language Switch, Hold Management & Reporting (Patient)
- **Scenario:** "Switch the app to **Kannada** (or **Hindi**), check your active hold pass, cancel one hold or report an inaccurate stock listing if a shop did not have what was listed."
- **Success Criteria:**
  - Participant switches language from the top-right selector and navigates **My Passes**.
  - Participant locates **Cancel Hold** or submits a stock **Report** / **Verify Stock** feedback on a listing.

## Task 4 — Dispense & Update Weekly Stock (Pharmacy Staff)
- **Scenario:** "You are the pharmacist at Sri Balaji Chemist (`staff` account). Verify a customer's 6-digit pickup code (`822617` or the code from Task 2), reject an invalid code (`000000`), and preview a weekly Excel/CSV stock sheet before importing."
- **Success Criteria:**
  - Participant signs in with username + password on **Pharmacy & Hospital Portal**.
  - Participant verifies valid code (stock updates) and observes rejection of invalid code.
  - Participant opens **Excel / CSV Import** and inspects the row validation preview before committing.

