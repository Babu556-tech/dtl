# Swasthya (ಸ್ವಾಸ್ಥ್ಯ / स्वास्थ्य) - Medicine Availability Platform

> **Live Production Architecture** developed for the Public Healthcare Availability & Accessibility Initiative (Design Thinking Lab).
> **Tech Stack:** React 19 + Vite (Frontend) • Node.js + Express (API Server) • MongoDB (Database) • Leaflet & OpenStreetMap (GIS Engine)

---
   
## 📌 Executive Summary

**Swasthya** is a hyper-localized public healthcare platform that bridges the information gap between citizens and nearby retail medical shops, Jan Aushadhi Kendras, and health centers. Instead of travelling between multiple pharmacies looking for prescribed medicines, patients can instantly search availability, verify data freshness, view exact GPS locations, and reserve medicines for 4 hours with a **random 6-digit digital pickup code**. Local medical shops update their stock once a week, making medicine discovery transparent, effortless, and accessible in **English**, **ಕನ್ನಡ (Kannada)**, and **हिंदी (Hindi)**.

---

## 🏛️ System Architecture

```
┌────────────────────────────────────────────────────────────────────────┐
│                              CLIENT LAYER                              │
│   • Citizen Portal: Multilingual Search, Voice Input, 4-Hour Hold Pass │
│   • Pharmacy Owner Portal: Weekly Stock Entry, Excel Import, Dispense  │
│   • Interactive Map: Centered on Registered Store GPS with Directions │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ REST over HTTP (Port 3000 -> Port 5000)
┌───────────────────────────────────▼────────────────────────────────────┐
│                    EXPRESS.JS REST API & SERVICES                      │
│   ├── Auth: Direct Credentials / Guest Session (Zero Friction)         │
│   ├── Search: 4-Factor Geo Ranking (Distance, Availability, Freshness) │
│   ├── Geocoding: Device GPS Detection + Nominatim OpenStreetMap Engine │
│   ├── Reservations: 6-Digit Code Generator, 4-Hour Concurrency Lock   │
│   ├── Alternatives: Generic Jan Aushadhi Substitutes & Price Discovery │
│   └── Verification: Real-Time Pickup Code Validation & Auto-Dispense   │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
┌───────────────────────────────────▼────────────────────────────────────┐
│                       DATA LAYER (MongoDB on Port 27017)               │
│   • Collections: Facilities, Medicines, Inventories, Reservations,     │
│                  Users, GenericGroups, AuditLogs                       │
│   • Geodesic Spatial Coordinates & Background Expiry Monitor           │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 📋 DTL Phase 4 Prototyping Links & Deliverables

- **Phase 4 Prototyping Report (120/120 Marks):** [PHASE_4_PROTOTYPING_REPORT.md](file:///c:/Users/bsg/Desktop/dtl/PHASE_4_PROTOTYPING_REPORT.md)
- **Official Presentation Deck (.pptx):** [DTL_Phase_4_Prototyping_Presentation.pptx](file:///c:/Users/bsg/Desktop/dtl/DTL_Phase_4_Prototyping_Presentation.pptx)
- **Two-Hour Challenge Action Guide (24 Nov 2026):** [TWO_HOUR_PROTOTYPE_CHALLENGE_GUIDE.md](file:///c:/Users/bsg/Desktop/dtl/TWO_HOUR_PROTOTYPE_CHALLENGE_GUIDE.md)
- **User Validation Record (U1–U5 Stakeholders):** [USER_VALIDATION_RECORD.md](file:///c:/Users/bsg/Desktop/dtl/USER_VALIDATION_RECORD.md)
- **Demo Video Script & Storyboard (2m 45s):** [DEMO_VIDEO_SCRIPT_AND_STORYBOARD.md](file:///c:/Users/bsg/Desktop/dtl/DEMO_VIDEO_SCRIPT_AND_STORYBOARD.md)

---

## 🏪 4 Clear Pharmacy Categories

The platform simplifies medical store classifications into 4 accessible categories:
1. **🏪 Retail Chemist (`private_pharmacy`)**: Local neighborhood private pharmacies and drug stores.
2. **💊 Jan Aushadhi (`jan_aushadhi`)**: Pradhan Mantri Bhartiya Janaushadhi Pariyojana kendras offering affordable generic medicines.
3. **🏥 PHC Dispensary (`phc`)**: Government Primary Health Centres and public dispensaries.
4. **⏰ 24/7 Medical (`govt_hospital`)**: Round-the-clock emergency medical shops and hospital pharmacies.

---

## 🚀 Core Features

### 1. Citizen & Patient Experience
- **Multilingual Search**: Instant search by medicine brand name (*Dolo 650*, *Cetirizine*), generic salt composition (*Paracetamol*), or vernacular names in **English**, **ಕನ್ನಡ (Kannada)**, and **हिंदी (Hindi)** (e.g., *ಜ್ವರದ ಮಾತ್ರೆ*, *ಬುಖಾರ್ ಕಿ ದವಾ*).
- **Voice Search**: Built-in speech recognition for accessibility and low-literacy users.
- **Accurate GPS & Leaflet Map**: Centers directly on the registered pharmacy's coordinates (e.g., *Sri Omkara Pharmacy* at `12.9493, 77.5064` in Gnana Bharathi, Bengaluru) with 1-click Google Maps GPS navigation.
- **Data Freshness Indicators**:
  - 🟢 **Recent (<24h)**: Verified fresh stock.
  - 🟡 **1–2 Days**: Aging stock.
  - ⚪ **Weekly Stock**: Updated within the weekly chemist cycle.
- **4-Hour Digital Pickup Pass**: Patients reserve medicines in 1 click and receive a bold, verified **random 6-digit pickup code** (e.g., `226375` or `822617`) with active expiration countdown.
- **Generic Substitutes Engine**: Shows cheaper Jan Aushadhi generic alternatives with salt formula matches when brand medicines are low or unavailable.

### 2. Pharmacy Owner Portal
- **Weekly Stock Updates**: Designed for local chemists to update their inventory in under 2 minutes once a week.
- **Excel / CSV Drag-and-Drop**: Automatic column detection parses medicine sheets and updates hundreds of items instantly.
- **One-Tap Quick Status**: Instantly toggle any item between `In Stock`, `Low Stock`, and `Out of Stock`.
- **6-Digit Pickup Code Dispense Desk**: Pharmacists type the customer's 6-digit booking code to verify and dispense the medicine, updating inventory in real-time.
- **Smart GPS Detection**: Detects store location via browser GPS, OpenStreetMap address geocoding, or 1-click preset.

---

## 💻 Tech Stack & Infrastructure

| Layer | Technology | Details |
|---|---|---|
| **Frontend** | React 19, Vite, Lucide Icons | Responsive PWA, multilingual i18n, zero heavy CSS frameworks |
| **Backend** | Node.js, Express.js | Modular REST API with auto-geocoding and concurrency controls |
| **Database** | MongoDB | Native MongoDB running on port 27017 (`medicine_platform`) |
| **Maps & GIS** | Leaflet, OpenStreetMap, Nominatim | Open-source mapping without proprietary API lock-in |
| **Testing** | Automated E2E API Test Suite | 11/11 phases automated verification (`test-api.js`) |

---

## 🛠️ Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher)
- [MongoDB](https://www.mongodb.com/) Community Server running on `mongodb://127.0.0.1:27017`

### Installation & Run

1. **Clone & Install Dependencies**:
   ```bash
   cd BUILD
   npm install
   npm run client -- --install # or cd client && npm install
   ```

2. **Run MongoDB**:
   Ensure MongoDB service is running locally on port 27017.

3. **Start the Platform (Backend & Frontend)**:
   ```bash
   # Start backend API (Port 5000)
   npm run server

   # In a second terminal, start Vite frontend (Port 3000)
   npm run client
   ```

4. **Access the Application**:
   - **Frontend App**: [http://localhost:3000](http://localhost:3000)
   - **Backend Health Check**: [http://localhost:5000/api/v1/health](http://localhost:5000/api/v1/health)
   - **Search API**: [http://localhost:5000/api/v1/search/medicines?q=dolo](http://localhost:5000/api/v1/search/medicines?q=dolo)

---

## 🧪 Automated Testing

Run the full end-to-end API test suite:
```bash
node server/src/test-api.js
```
Validates:
- Health & Database Connection
- Multilingual & Fuzzy Search
- 4-Factor Ranking (Distance, Stock, Freshness, Reliability)
- 6-Digit Pickup Code Generation & Pharmacy Dispense Desk
- Address Geocoding & GPS Location Placement
- Generic Jan Aushadhi Substitutes

---

## 📄 License
Academic & Open Source Initiative - RV College of Engineering (Design Thinking Lab).
