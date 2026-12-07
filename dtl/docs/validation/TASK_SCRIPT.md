# Real-User Validation Task Script (Swasthya 2.0)

> **Instructions for Facilitator:** Read the scenario prompt aloud without guiding the participant to specific buttons. Record task completion, hesitation, errors, and verbatim quotes in [OBSERVATION_LOG.md](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/docs/validation/OBSERVATION_LOG.md). Leave participant rows blank until real sessions run.

---

## Task 1 — Check Freshness & Compare Pharmacies (Patient, English)
- **Scenario:** "You need **Dolo 650** (Paracetamol) today. Without logging in, find a nearby pharmacy where you can trust it is verified fresh right now, compare two pharmacies, and check the opening hours."
- **Success Criteria:**
  - Searches `dolo 650` or `paracetamol` without login and selects strength `650mg`.
  - Distinguishes **Fresh (`<24h`)** stock from **Aging (`24–48h`)** or **Stale (`>48h`)** stock and notes the exact verification timestamp.
  - Compares up to 3 pharmacies side-by-side (`Compare`).

## Task 2 — Bilingual Search & Generic Substitute Discovery (Patient, Kannada or Hindi)
- **Scenario (Kannada / Hindi):** "ಕನ್ನಡ (ಅಥವಾ हिंदी) ಭಾಷೆಯನ್ನು ಆಯ್ಕೆ ಮಾಡಿ. **Azithral 500** ಸ್ಟಾಕ್ ಮುಗಿದಿದ್ದರೆ, ಅದೇ ರಾಸಾಯನಿಕ ಸಂಯೋಜನೆಯ **Jan Aushadhi** ಪರ್ಯಾಯವನ್ನು ಹುಡುಕಿ 1 ಸ್ಟ್ರಿಪ್ ಹೋಲ್ಡ್ ಮಾಡಿ. (Or in Hindi: हिंदी चुनें, Azithral 500 खत्म होने पर समान सॉल्ट वाला जन औषधि विकल्प खोजें और 4 घंटे का होल्ड पास बुक करें।)"
- **Success Criteria:**
  - Switches language using the navbar selector and verifies UI labels update cleanly while medicine compositions remain intact.
  - Opens **Generic Substitutes**, reads the pharmacist verification note, selects a fresh Jan Aushadhi equivalent, and confirms a hold (optional nickname only).
  - Locates the 6-digit pickup code, collect-by time against closing time, and private `/r/:id#secret` link.

## Task 3 — Symptom Intent Guidance & Hold Cancel (Patient)
- **Scenario:** "Search **`fever`** (or **`ಜ್ವರ`** / **`बुखार`**) to see what the platform tells you, then open **My Reservations** and cancel one test hold."
- **Success Criteria:**
  - Observes `"Ask your pharmacist"` category guidance (zero auto-recommended brands).
  - Opens **My Passes** / **My Reservations**, observes countdown, and cancels a hold cleanly.

## Task 4 — Staff Stock Update Workspace, Pickup Lookup & Import (Pharmacist)
- **Scenario:** "Sign in as demo pharmacist (`staff` / `password123`). Review stale items at the top of the **Stock Update Workspace**, mark unchanged items with **Verify unchanged**, change one quantity, submit all in one batch, verify a 6-digit pickup code (`822617`), and preview a CSV sheet with the physical verification checkbox."
- **Success Criteria:**
  - Stages unchanged + edited rows and submits in one batch.
  - Looks up `822617`, confirms/collects cleanly.
  - Previews CSV upload and notes the `"I physically verified these quantities"` checkbox requirement.
