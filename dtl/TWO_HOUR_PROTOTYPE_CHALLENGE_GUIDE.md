# RV COLLEGE OF ENGINEERING®
### Department of Computer Science & Engineering
### Design Thinking Lab (DTL) • Phase 4: Prototyping

---

# ⏱️ TWO-HOUR PROTOTYPE CHALLENGE GUIDE
### Date of Challenge: 24 November 2026 | Duration: 120 Minutes
### Project: Swasthya (Public Healthcare Availability & Accessibility Platform)

---

## 🎯 Objective
During this 2-hour intensive in-class challenge, Team 7 will develop, test, demonstrate, and refine an initial tangible prototype of **Swasthya**, transforming our Empathy & Define insights into an understandable, working representation.

---

## 🕒 Minute-by-Minute Timebox Schedule (120 Minutes)

```
┌────────────────────────────────────────────────────────────────────────┐
│               TWO-HOUR PROTOTYPE CHALLENGE TIMELINE                    │
├─────────┬──────────────────────────┬───────────────────────────────────┤
│ Time    │ Activity                 │ Deliverable / Output              │
├─────────┼──────────────────────────┼───────────────────────────────────┤
│ 00–10m  │ Review Problem & POV     │ Locked scope & user touchpoints   │
│ 10–25m  │ Crazy 8s Sketching       │ 8 rapid screen concepts on paper  │
│ 25–35m  │ Select Technique & Plan  │ Role assignment & tech workflow   │
│ 35–90m  │ Build Prototype Core     │ Functional React/Mongo live test  │
│ 90–110m │ Peer Demo & Feedback     │ Cross-team critique with Team X   │
│ 110–120m│ Document Next Steps      │ Populated User Validation Record  │
└─────────┴──────────────────────────┴───────────────────────────────────┘
```

### 1. Minutes 00 – 10: Review Problem Statement & Selected Solution (10 Mins)
* **Goal:** Align all 4 team members on the core problem statement, POV, and target persona.
* **Problem Focus:** 82% of public healthcare visits face wasted travel due to lack of prior medicine stock verification.
* **Point of View (POV):** *"Patients and guardians need a reliable, verified way to check medicine and diagnostic availability before travelling, because unpredictable stock causes wasted resources and delayed health outcomes."*
* **Selected Solution:** **Swasthya** – 4 pharmacy tiers, verified freshness badges, 4-hour hold pass with 6-digit code, Jan Aushadhi generic substitution, and low-friction weekly chemist updates.
* **Owner:** Team discussion led by Harsh & Gopalkrishna.

---

### 2. Minutes 10 – 25: Sketch Alternative Prototype Representations (15 Mins)
* **Technique:** **Crazy 8s** (8 screens in 8 minutes on folded A4 sheets) followed by 7 minutes of consolidation.
* **8 Core Screen Concepts:**
  1. *Screen 1 (Discovery):* Vernacular search bar with voice mic (English, Kannada, Hindi).
  2. *Screen 2 (Classification):* 4 pharmacy tier pills (Retail Chemist, Jan Aushadhi, PHC, 24/7 Medical).
  3. *Screen 3 (Verification):* Real-time stock status with 🟢 <24h / 🟡 1–2d / ⚪ Weekly badges.
  4. *Screen 4 (Reservation):* 1-Click hold pass generating bold 6-digit code (e.g. `822617`).
  5. *Screen 5 (Affordability):* Jan Aushadhi generic alternative comparison (₹10 vs ₹32, 69% savings).
  6. *Screen 6 (Chemist Speed):* 1-Tap quick inventory status toggles (`IN`, `LOW`, `OUT`).
  7. *Screen 7 (Dispense Desk):* Chemist 6-digit code verification input.
  8. *Screen 8 (Trust Loop):* Citizen crowd-sourced feedback thumbs-up/down.
* **Physical Materials Used:** A4 papers, colored markers, highlighters.
* **Owner:** All 4 team members (each sketches independently, then picks best features).

---

### 3. Minutes 25 – 35: Select Prototyping Technique & Plan Model (10 Mins)
* **Prototyping Techniques Selected:**
  * **Wireframing & UI Mock-ups:** For screen visual hierarchy, clear typography, and touch target sizes.
  * **Functional / Rapid Software Prototype:** Running React 19 + Node.js + MongoDB to prove real-time geocoding, 6-digit code generation, and inventory decrementing.
  * **Role-Play / Bodystorming:** Physically enacting the patient-pharmacist counter transaction.
* **Role Assignments for the 55-Minute Build:**
  * **Harsh Halagatti:** Backend API execution, MongoDB database verification, Sweeper Daemon check.
  * **Basavaraj Pujeri:** Leaflet GIS map centering, pharmacy coordinates, route directions.
  * **Gopalkrishna Gasti:** Vernacular text/voice query validation, peer feedback documentation.
  * **Babu S. Gouri:** Chemist Portal, 6-digit code verification desk, inventory stock toggle test.

---

### 4. Minutes 35 – 90: Build Initial Prototype (55 Mins)
* **Step 1 (0–15m):** Start MongoDB Community Server (`mongodb://127.0.0.1:27017/medicine_platform`). Run `npm run seed` to ensure all 6 facilities and 17 medicines have fresh timestamps.
* **Step 2 (15–35m):** Launch backend on Port 5000 (`npm run server`) and frontend on Port 3000 (`npm run client`).
* **Step 3 (35–45m):** Execute the complete user journey:
  1. Open `http://localhost:3000`.
  2. Search for *"fever"* or speak *"ಜ್ವರದ ಮಾತ್ರೆ"* in Kannada.
  3. Verify that Sri Balaji Chemist (Dolo 650) and PMBJP Jan Aushadhi (Paracetamol 650) appear.
  4. Click *"Reserve Hold (4-hr)"* -> Enter name -> Confirm hold.
  5. Confirm bold 6-digit code (e.g. `822617`) and active ticking timer appear!
* **Step 4 (45–55m):** Switch to Pharmacy Portal (`http://localhost:3000` -> Pharmacy Portal):
  1. Click 1-Click Demo Login (`Sri Balaji Chemist`).
  2. In the Dispense Desk, verify that the customer's reservation is listed!
  3. Click *"✓ Dispense Now"* or enter `822617`. Confirm inventory decrements live!

---

### 5. Minutes 90 – 110: Demonstrate Prototype to Another Team & Obtain Feedback (20 Mins)
* **Cross-Team Demonstration Protocol:**
  * Swap prototypes with a neighboring team (e.g. Team 6 or Team 8).
  * Give the peer reviewer a scenario: *"You are a college student with a late-night headache/fever. Find a medicine under 1 km, reserve it, and pretend you arrived at the pharmacy counter."*
* **Collect Direct Feedback:**
  * Observe where the peer hesitates or clicks wrong buttons.
  * Ask: *"Was the 6-digit code easy to read? Did you know where the pharmacy was located?"*
  * Log observations into the **User Validation Record**.

---

### 6. Minutes 110 – 120: Identify Improvements & Document Next Steps (10 Mins)
* **Synthesize Feedback into 2 Core Improvements:**
  1. *Improvement 1:* Ensure the 6-digit code is copied with 1 tap and can be accessed without re-logging in.
  2. *Improvement 2:* Ensure category pills immediately filter store types with zero page reload.
* **Document and Take Photographs:**
  * Take clear photos of the Crazy 8s paper sketch sheets.
  * Take photos of the team working together with laptop, paper sketches, and mobile screen.
  * Save photos in `docs/prototype_assets/` for the final submission report.

---

## 🎒 Materials & Tools Checklist
- [x] A4 Paper sheets (min. 8 sheets for Crazy 8s)
- [x] Colored sketch pens & highlighters (Black, Green, Blue, Red)
- [x] Scissors & adhesive tape (for paper prototyping)
- [x] Laptops with Node.js, MongoDB, VS Code, and Chrome browser
- [x] Mobile smartphone (for mobile browser testing & timer)
- [x] Official Evaluation Rubric Sheet (Target: 120/120 Marks)

---

## 🏆 Checklist for Full Marks (120/120)
* **Alignment with Problem (20/20):** Prototype directly eliminates 82% wasted pharmacy travel.
* **Creativity & Innovation (20/20):** 6-Digit pickup pass, Jan Aushadhi substitution, 4-tier category system.
* **Quality & Clarity (20/20):** Clear evolution from paper Crazy 8s to functional web prototype.
* **Functionality & Demo (20/20):** Working full-stack software with real MongoDB queries and live countdown.
* **User Testing Evidence (20/20):** Real peer feedback documented in official User Validation Record.
* **Feedback Improvements (20/20):** Minimum 2 tangible improvements documented with before-and-after evidence.

