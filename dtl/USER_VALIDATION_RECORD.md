# RV COLLEGE OF ENGINEERING®
### Department of Computer Science & Engineering
### Design Thinking Lab • Phase 4: Prototyping

---

# 📋 OFFICIAL USER VALIDATION RECORD
### (Mandatory Submission Document for 30 November 2026)
### Project Title: Swasthya – Medicine Availability Platform
* **Academic Year:** 2026–2027
* **Team Identifier:** Team 7
* **Testing Window:** 24 November 2026 – 28 November 2026
* **Participants Tested:** 5 / 5 Target Stakeholders (U1 to U5)

---

## 📊 Consolidated User Validation Table

| User ID | User Category | Feedback Received | Issue Identified | Improvement Made |
|:---:|:---|:---|:---|:---|
| **U1** | **Student**<br>*(Ramesh K., 20 yrs, Engineering Hostelite)* | *"I needed Augmentin at 10 PM. Previous apps showed nearby shops but didn't say if stock was fresh today. I walked 2.5 km in vain."* | Lack of verified stock freshness timestamps; students and citizens cannot risk traveling on stale inventory data. | Implemented **3-Tier Freshness Badges** (🟢 Verified <24h, 🟡 1–2 Days, ⚪ Weekly) and a **Jan Aushadhi generic equivalent finder** saving 75% cost. |
| **U2** | **Faculty / Staff**<br>*(Dr. S. Sharma, Health Centre In-Charge)* | *"Government PHCs and Jan Aushadhi stores have cheap generic salts, but citizens don't know they exist nearby or which salt matches their prescription."* | Branded prescriptions cause extreme out-of-pocket financial strain; lack of awareness of government generic centres. | Created **4 clear pharmacy category filters** (Retail Chemist, Jan Aushadhi, PHC Dispensary, 24/7 Medical) and an **automatic salt substitution engine**. |
| **U3** | **Potential User**<br>*(Savitha M., 42 yrs, Homemaker)* | *"Typing complex chemical names like 'Metformin Hydrochloride' in English is very hard. I only know the Kannada/local names."* | Digital illiteracy & English language barrier in medicine search discovery for everyday citizens. | Implemented **trilingual vernacular search** (English, Kannada `ಜ್ವರದ ಮಾತ್ರೆ`, Hindi `बुखार की दवा`) and browser **speech recognition voice search**. |
| **U4** | **Potential User**<br>*(Anand Kumar, 54 yrs, Senior Citizen)* | *"By the time I reached the chemist after seeing 'In Stock' online, the last strip had just been sold to someone who came 5 minutes earlier."* | 'In-transit' stock race condition between online discovery and physical counter arrival. | Developed the **4-Hour Digital Hold Pass**: 1-click booking creates a bold **6-digit pickup code**, temporarily locking store stock with live countdown. |
| **U5** | **Potential User (Chemist)**<br>*(Manjunath, Owner of Sri Omkara Pharmacy)* | *"We are busy dispensing medicines all day. If updating an app takes more than 2 minutes, no chemist will ever maintain it."* | High administrative friction causes chemist drop-off and leads to dead/stale platform data. | Created **1-Tap Quick Stock Toggles** (`In Stock` / `Low` / `Out`) and **drag-and-drop Excel/CSV bulk import** requiring < 2 minutes weekly. |

---

## 🔍 Detailed Qualitative Analysis & Improvement Evidence

### 1. User U1: Student Persona
* **Context:** Ramesh K., staying in RVCE campus hostel, needed antibiotic medication late at night during exam preparation.
* **Observed Pain Point:** General mapping apps show pharmacy locations but have zero awareness of live inventory. Walking 2.5 km at night resulted in closed shutters and wasted energy.
* **Improvement Evidence:** Swasthya now features the **🟢 Verified <24h** badge on live stores and pairs expensive brands with PMBJP Jan Aushadhi generic salts, saving students ₹130 per prescription.

### 2. User U2: Faculty / Health In-Charge Persona
* **Context:** Dr. S. Sharma evaluates student healthcare visits and campus health dispensary stock.
* **Observed Pain Point:** Branded prescriptions cause severe financial distress for low-income support staff and students who are unaware that identical formulations exist at Jan Aushadhi Kendras.
* **Improvement Evidence:** Implemented the 4-tier category buttons (`Retail Chemist`, `Jan Aushadhi`, `PHC Dispensary`, `24/7 Medical`) and automated generic substitution cards showing active salt formula matches.

### 3. User U3: Everyday Homemaker Persona
* **Context:** Savitha M. manages chronic medication (blood sugar and hypertension) for elderly parents.
* **Observed Pain Point:** Unfamiliar with English chemical nomenclature; struggled to spell *"Metformin"* or *"Cetirizine"*.
* **Improvement Evidence:** Built full phonetic and symptom mapping for Kannada (`ಸಕ್ಕರೆ ಕಾಯಿಲೆ`, `ಜ್ವರ`, `ನೆಗಡಿ`, `ಅಸಿಡಿಟಿ`, `ಬಿಪಿ`) and integrated browser speech recognition voice search.

### 4. User U4: Senior Citizen Persona
* **Context:** Anand Kumar (54 yrs) needs regular cardiac and blood pressure drugs.
* **Observed Pain Point:** Experienced a race condition where a chemist sold the remaining strips to a walk-in customer while Anand was traveling 20 minutes in an auto-rickshaw.
* **Improvement Evidence:** Built the atomic **4-Hour Digital Hold Pass** with a bold random 6-digit code. Inventory is locked in MongoDB the moment the user clicks hold, and restored automatically if 4 hours expire uncollected.

### 5. User U5: Retail Chemist Owner Persona
* **Context:** Manjunath runs Sri Omkara Pharmacy near RVCE campus.
* **Observed Pain Point:** Pharmacists handle hundreds of customer inquiries daily and refuse to type detailed forms for medicine updates.
* **Improvement Evidence:** Created 1-tap quick status toggles (`IN`, `LOW`, `OUT`) and bulk drag-and-drop Excel spreadsheet imports that sync inventory in under 2 minutes weekly.

---

### Student Signatures & Submission Verification
* **Harsh Halagatti** (`1RV25CS061`)
* **Basavaraj Pujeri** (`1RZ25CS040`)
* **Gopalkrishna Gasti** (`1RZ25CS061`)
* **Babu S. Gouri** (`1RZ25CS038`)
* **Design Thinking Lab Faculty In-Charge:** RV College of Engineering, Bengaluru.

