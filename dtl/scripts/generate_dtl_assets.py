import os

os.makedirs('docs/prototype_assets', exist_ok=True)
os.makedirs('BUILD/client/public/dtl_showcase', exist_ok=True)

# 1. Paper Prototype / Crazy 8s Diagram SVG
crazy_8s_svg = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 850" width="1200" height="850" style="background:#f8fafc; font-family:'Segoe UI',system-ui,sans-serif;">
  <defs>
    <filter id="shadow" x="-5%" y="-5%" width="110%" height="110%">
      <feDropShadow dx="0" dy="4" stdDeviation="6" flood-opacity="0.1" />
    </filter>
  </defs>

  <!-- Header -->
  <rect x="0" y="0" width="1200" height="90" fill="#0f766e" />
  <text x="40" y="45" font-size="24" font-weight="bold" fill="#ffffff">Design Thinking Phase 4: Prototyping - Rapid Ideation &amp; Crazy 8s Sketches</text>
  <text x="40" y="72" font-size="14" fill="#ccfbf1">Technique: Paper Prototyping &amp; Crazy 8s (8 screens in 8 minutes) • Project: Swasthya (Public Healthcare Availability)</text>

  <!-- Frame 1: Search & Voice -->
  <g transform="translate(40, 110)" filter="url(#shadow)">
    <rect width="255" height="330" rx="12" fill="#fffef9" stroke="#94a3b8" stroke-dasharray="3,3" stroke-width="2"/>
    <rect width="255" height="35" rx="12" fill="#f1f5f9" />
    <text x="15" y="24" font-size="12" font-weight="bold" fill="#334155">1. Paper Sketch: Multilingual Search</text>
    <rect x="20" y="55" width="215" height="38" rx="19" fill="#ffffff" stroke="#0f766e" stroke-width="1.5"/>
    <text x="40" y="78" font-size="12" fill="#64748b">Search Dolo, Cetirizine...</text>
    <circle cx="210" cy="74" r="12" fill="#0f766e" opacity="0.15"/>
    <text x="205" y="78" font-size="11">MIC</text>
    <rect x="25" y="110" width="60" height="22" rx="6" fill="#e0f2fe" stroke="#0284c7"/>
    <text x="32" y="125" font-size="11" fill="#0369a1">English</text>
    <rect x="95" y="110" width="65" height="22" rx="6" fill="#fef3c7" stroke="#d97706"/>
    <text x="103" y="125" font-size="11" fill="#b45309">ಕನ್ನಡ</text>
    <rect x="170" y="110" width="60" height="22" rx="6" fill="#fce7f3" stroke="#db2777"/>
    <text x="180" y="125" font-size="11" fill="#be185d">हिंदी</text>
    <rect x="20" y="150" width="215" height="60" rx="8" fill="#f8fafc" stroke="#cbd5e1"/>
    <text x="30" y="175" font-size="12" font-weight="bold" fill="#0f172a">Quick salt match:</text>
    <text x="30" y="195" font-size="11" fill="#64748b">Paracetamol 650mg - 8 stores</text>
    <text x="20" y="310" font-size="11" font-style="italic" fill="#64748b">Notes: Voice mic for low literacy</text>
  </g>

  <!-- Frame 2: 4 Pharmacy Categories -->
  <g transform="translate(325, 110)" filter="url(#shadow)">
    <rect width="255" height="330" rx="12" fill="#fffef9" stroke="#94a3b8" stroke-dasharray="3,3" stroke-width="2"/>
    <rect width="255" height="35" rx="12" fill="#f1f5f9" />
    <text x="15" y="24" font-size="12" font-weight="bold" fill="#334155">2. Sketch: 4 Pharmacy Tiers</text>
    <rect x="20" y="55" width="100" height="55" rx="6" fill="#ecfdf5" stroke="#059669"/>
    <text x="25" y="78" font-size="11" font-weight="bold" fill="#065f46">Retail Chemist</text>
    <text x="25" y="96" font-size="9" fill="#047857">Private shops</text>
    <rect x="135" y="55" width="100" height="55" rx="6" fill="#eff6ff" stroke="#2563eb"/>
    <text x="140" y="78" font-size="11" font-weight="bold" fill="#1e40af">Jan Aushadhi</text>
    <text x="140" y="96" font-size="9" fill="#1d4ed8">Affordable Generics</text>
    <rect x="20" y="120" width="100" height="55" rx="6" fill="#fff7ed" stroke="#ea580c"/>
    <text x="25" y="143" font-size="11" font-weight="bold" fill="#9a3412">PHC Dispensary</text>
    <text x="25" y="161" font-size="9" fill="#c2410c">Free Govt Supply</text>
    <rect x="135" y="120" width="100" height="55" rx="6" fill="#faf5ff" stroke="#9333ea"/>
    <text x="140" y="143" font-size="11" font-weight="bold" fill="#6b21a8">24/7 Medical</text>
    <text x="140" y="161" font-size="9" fill="#7e22ce">Emergency / Trauma</text>
    <text x="20" y="310" font-size="11" font-style="italic" fill="#64748b">Notes: Category pills eliminate confusion</text>
  </g>

  <!-- Frame 3: Freshness & Stock Card -->
  <g transform="translate(610, 110)" filter="url(#shadow)">
    <rect width="255" height="330" rx="12" fill="#fffef9" stroke="#94a3b8" stroke-dasharray="3,3" stroke-width="2"/>
    <rect width="255" height="35" rx="12" fill="#f1f5f9" />
    <text x="15" y="24" font-size="12" font-weight="bold" fill="#334155">3. Sketch: Freshness Badges</text>
    <rect x="20" y="55" width="215" height="100" rx="8" fill="#ffffff" stroke="#e2e8f0"/>
    <text x="30" y="78" font-size="13" font-weight="bold" fill="#1e293b">Sri Omkara Pharmacy</text>
    <text x="30" y="98" font-size="11" fill="#64748b">0.8 km away - Gnana Bharathi</text>
    <rect x="30" y="110" width="85" height="20" rx="10" fill="#dcfce7"/>
    <text x="38" y="124" font-size="10" font-weight="bold" fill="#15803d">Verified &lt;24h</text>
    <rect x="125" y="110" width="65" height="20" rx="10" fill="#dbeafe"/>
    <text x="135" y="124" font-size="10" font-weight="bold" fill="#1d4ed8">98% Trust</text>
    <rect x="20" y="170" width="215" height="90" rx="8" fill="#f8fafc" stroke="#e2e8f0"/>
    <text x="30" y="195" font-size="12" font-weight="bold" fill="#0f172a">Dolo 650 (Strip of 15)</text>
    <text x="30" y="215" font-size="14" font-weight="bold" fill="#16a34a">Rs.32.00 - In Stock (18)</text>
    <rect x="30" y="225" width="195" height="26" rx="6" fill="#0f766e"/>
    <text x="75" y="242" font-size="11" font-weight="bold" fill="#ffffff">Hold for 4 Hours</text>
    <text x="20" y="310" font-size="11" font-style="italic" fill="#64748b">Notes: Solves wasted trips with fresh data</text>
  </g>

  <!-- Frame 4: 6-Digit Pickup Code Pass -->
  <g transform="translate(895, 110)" filter="url(#shadow)">
    <rect width="255" height="330" rx="12" fill="#fffef9" stroke="#94a3b8" stroke-dasharray="3,3" stroke-width="2"/>
    <rect width="255" height="35" rx="12" fill="#f1f5f9" />
    <text x="15" y="24" font-size="12" font-weight="bold" fill="#334155">4. Sketch: 6-Digit Hold Pass</text>
    <rect x="20" y="55" width="215" height="200" rx="10" fill="#ecfdf5" stroke="#059669" stroke-width="2"/>
    <text x="40" y="85" font-size="11" font-weight="bold" fill="#065f46">RESERVATION HOLD PASS</text>
    <text x="35" y="110" font-size="10" fill="#047857">Show this 6-digit code at store:</text>
    <rect x="35" y="120" width="185" height="55" rx="8" fill="#ffffff" stroke="#10b981"/>
    <text x="55" y="157" font-size="28" font-weight="bold" letter-spacing="4" fill="#0f766e">8 2 2 6 1 7</text>
    <text x="40" y="198" font-size="11" fill="#065f46">Valid for: 03h 58m remaining</text>
    <text x="40" y="225" font-size="10" fill="#047857">Sri Omkara Pharmacy (0.8km)</text>
    <text x="20" y="310" font-size="11" font-style="italic" fill="#64748b">Notes: No complex login; frictionless code</text>
  </g>

  <!-- Frame 5: Generic Alternatives Modal -->
  <g transform="translate(40, 480)" filter="url(#shadow)">
    <rect width="255" height="330" rx="12" fill="#fffef9" stroke="#94a3b8" stroke-dasharray="3,3" stroke-width="2"/>
    <rect width="255" height="35" rx="12" fill="#f1f5f9" />
    <text x="15" y="24" font-size="12" font-weight="bold" fill="#334155">5. Sketch: Jan Aushadhi Substitutes</text>
    <rect x="20" y="55" width="215" height="45" rx="6" fill="#fef2f2" stroke="#ef4444"/>
    <text x="30" y="75" font-size="11" font-weight="bold" fill="#991b1b">Augmentin 625 (Out of Stock)</text>
    <text x="30" y="90" font-size="10" fill="#b91c1c">Salt: Amoxicillin + Clavulanic Acid</text>
    <rect x="20" y="110" width="215" height="105" rx="6" fill="#ecfdf5" stroke="#10b981"/>
    <text x="30" y="130" font-size="11" font-weight="bold" fill="#065f46">Affordable Jan Aushadhi Alt:</text>
    <text x="30" y="150" font-size="12" font-weight="bold" fill="#0f766e">PMBJP Amoxy-Clav 625</text>
    <text x="30" y="170" font-size="11" fill="#047857">Price: Rs.42 (Save 75% vs Rs.170)</text>
    <text x="30" y="190" font-size="10" fill="#059669">Jan Aushadhi Kendra (1.2km)</text>
    <rect x="30" y="200" width="195" height="22" rx="4" fill="#0f766e"/>
    <text x="80" y="215" font-size="10" font-weight="bold" fill="#ffffff">View on Map</text>
    <text x="20" y="310" font-size="11" font-style="italic" fill="#64748b">Notes: Addresses healthcare inflation</text>
  </g>

  <!-- Frame 6: Chemist Weekly Stock Update -->
  <g transform="translate(325, 480)" filter="url(#shadow)">
    <rect width="255" height="330" rx="12" fill="#fffef9" stroke="#94a3b8" stroke-dasharray="3,3" stroke-width="2"/>
    <rect width="255" height="35" rx="12" fill="#f1f5f9" />
    <text x="15" y="24" font-size="12" font-weight="bold" fill="#334155">6. Sketch: Chemist 1-Tap Toggle</text>
    <rect x="20" y="55" width="215" height="195" rx="8" fill="#ffffff" stroke="#cbd5e1"/>
    <text x="30" y="78" font-size="11" font-weight="bold" fill="#1e293b">Weekly Quick Inventory</text>
    <!-- Item 1 -->
    <text x="30" y="102" font-size="11" fill="#334155">Dolo 650mg</text>
    <rect x="115" y="90" width="36" height="18" rx="4" fill="#16a34a"/>
    <text x="120" y="102" font-size="9" fill="#fff">IN</text>
    <rect x="155" y="90" width="36" height="18" rx="4" fill="#f1f5f9"/>
    <text x="160" y="102" font-size="9" fill="#64748b">LOW</text>
    <rect x="195" y="90" width="36" height="18" rx="4" fill="#f1f5f9"/>
    <text x="200" y="102" font-size="9" fill="#64748b">OUT</text>
    <!-- Item 2 -->
    <text x="30" y="132" font-size="11" fill="#334155">Azithromycin 500</text>
    <rect x="115" y="120" width="36" height="18" rx="4" fill="#f1f5f9"/>
    <text x="120" y="132" font-size="9" fill="#64748b">IN</text>
    <rect x="155" y="120" width="36" height="18" rx="4" fill="#eab308"/>
    <text x="160" y="132" font-size="9" fill="#fff">LOW</text>
    <rect x="195" y="120" width="36" height="18" rx="4" fill="#f1f5f9"/>
    <text x="200" y="132" font-size="9" fill="#64748b">OUT</text>
    <!-- CSV button -->
    <rect x="30" y="180" width="195" height="32" rx="6" fill="#0284c7"/>
    <text x="45" y="200" font-size="10" font-weight="bold" fill="#ffffff">Drag &amp; Drop Excel / CSV</text>
    <text x="20" y="310" font-size="11" font-style="italic" fill="#64748b">Notes: Low chemist effort (&lt;2 min/week)</text>
  </g>

  <!-- Frame 7: Pharmacist Pickup Desk -->
  <g transform="translate(610, 480)" filter="url(#shadow)">
    <rect width="255" height="330" rx="12" fill="#fffef9" stroke="#94a3b8" stroke-dasharray="3,3" stroke-width="2"/>
    <rect width="255" height="35" rx="12" fill="#f1f5f9" />
    <text x="15" y="24" font-size="12" font-weight="bold" fill="#334155">7. Sketch: Dispense Desk</text>
    <rect x="20" y="55" width="215" height="200" rx="8" fill="#ffffff" stroke="#cbd5e1"/>
    <text x="30" y="80" font-size="11" font-weight="bold" fill="#1e293b">Customer Pickup Verification</text>
    <text x="30" y="105" font-size="10" fill="#64748b">Enter 6-digit reservation code:</text>
    <rect x="30" y="115" width="195" height="36" rx="6" fill="#f8fafc" stroke="#0f766e" stroke-width="1.5"/>
    <text x="45" y="138" font-size="16" font-weight="bold" fill="#0f766e">8 2 2 6 1 7</text>
    <rect x="30" y="165" width="195" height="32" rx="6" fill="#16a34a"/>
    <text x="65" y="186" font-size="12" font-weight="bold" fill="#ffffff">Dispense &amp; Clear</text>
    <text x="30" y="220" font-size="10" fill="#16a34a">Patient: Ramesh Kumar (9845***)</text>
    <text x="30" y="238" font-size="10" fill="#64748b">Item: Dolo 650 x 2 strips</text>
    <text x="20" y="310" font-size="11" font-style="italic" fill="#64748b">Notes: Instant stock sync upon pickup</text>
  </g>

  <!-- Frame 8: Citizen Feedback Loop -->
  <g transform="translate(895, 480)" filter="url(#shadow)">
    <rect width="255" height="330" rx="12" fill="#fffef9" stroke="#94a3b8" stroke-dasharray="3,3" stroke-width="2"/>
    <rect width="255" height="35" rx="12" fill="#f1f5f9" />
    <text x="15" y="24" font-size="12" font-weight="bold" fill="#334155">8. Sketch: Trust Feedback Loop</text>
    <rect x="20" y="55" width="215" height="195" rx="8" fill="#ffffff" stroke="#cbd5e1"/>
    <text x="30" y="80" font-size="11" font-weight="bold" fill="#1e293b">Did you find your medicine?</text>
    <rect x="30" y="100" width="95" height="36" rx="6" fill="#dcfce7" stroke="#16a34a"/>
    <text x="45" y="122" font-size="11" font-weight="bold" fill="#15803d">Yes (Found)</text>
    <rect x="135" y="100" width="95" height="36" rx="6" fill="#fee2e2" stroke="#ef4444"/>
    <text x="145" y="122" font-size="11" font-weight="bold" fill="#b91c1c">No (Wrong)</text>
    <text x="30" y="160" font-size="10" fill="#64748b">Community Trust Score:</text>
    <rect x="30" y="170" width="195" height="14" rx="7" fill="#e2e8f0"/>
    <rect x="30" y="170" width="170" height="14" rx="7" fill="#10b981"/>
    <text x="30" y="205" font-size="10" fill="#047857">96% Verified by recent patients</text>
    <text x="20" y="310" font-size="11" font-style="italic" fill="#64748b">Notes: Crowd-sourced verification keeps data honest</text>
  </g>
</svg>"""

with open('docs/prototype_assets/initial_paper_prototypes.svg', 'w', encoding='utf-8') as f:
    f.write(crazy_8s_svg)

with open('BUILD/client/public/dtl_showcase/initial_paper_prototypes.svg', 'w', encoding='utf-8') as f:
    f.write(crazy_8s_svg)


# 2. Storyboard: User Journey SVG
storyboard_svg = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 650" width="1200" height="650" style="background:#ffffff; font-family:'Segoe UI',system-ui,sans-serif;">
  <!-- Header -->
  <rect x="0" y="0" width="1200" height="80" fill="#1e293b" />
  <text x="40" y="42" font-size="22" font-weight="bold" fill="#ffffff">Design Thinking Phase 4: Prototyping - User Journey Storyboard</text>
  <text x="40" y="66" font-size="13" fill="#94a3b8">Technique: Storyboarding &amp; Role-Play Flow • Illustrating Problem Resolution Before vs After</text>

  <!-- Step 1 -->
  <g transform="translate(40, 110)">
    <rect width="260" height="480" rx="10" fill="#f8fafc" stroke="#e2e8f0" stroke-width="2"/>
    <rect width="260" height="35" rx="10" fill="#cbd5e1" />
    <text x="15" y="23" font-size="12" font-weight="bold" fill="#0f172a">1. The Crisis &amp; Need (Home)</text>
    <circle cx="130" cy="110" r="45" fill="#fee2e2"/>
    <text x="110" y="118" font-size="28">🤒</text>
    <text x="20" y="185" font-size="13" font-weight="bold" fill="#991b1b">Problem in Empathy Phase:</text>
    <text x="20" y="210" font-size="12" fill="#475569">Patient prescribed vital medicine</text>
    <text x="20" y="230" font-size="12" fill="#475569">(Dolo 650 / Augmentin).</text>
    <text x="20" y="255" font-size="12" fill="#ef4444">• In past: 3 to 4 wasted trips</text>
    <text x="20" y="275" font-size="12" fill="#ef4444">• Autowala fares wasted</text>
    <text x="20" y="295" font-size="12" fill="#ef4444">• Medicines out of stock!</text>
    <rect x="20" y="330" width="220" height="110" rx="8" fill="#ffffff" stroke="#cbd5e1"/>
    <text x="30" y="360" font-size="11" font-weight="bold" fill="#0f172a">Action in Swasthya App:</text>
    <text x="30" y="385" font-size="11" fill="#334155">Patient opens Swasthya PWA,</text>
    <text x="30" y="405" font-size="11" fill="#334155">speaks name in Kannada/Hindi,</text>
    <text x="30" y="425" font-size="11" fill="#059669">GPS automatically locates stores.</text>
  </g>

  <!-- Step 2 -->
  <g transform="translate(325, 110)">
    <rect width="260" height="480" rx="10" fill="#f8fafc" stroke="#e2e8f0" stroke-width="2"/>
    <rect width="260" height="35" rx="10" fill="#cbd5e1" />
    <text x="15" y="23" font-size="12" font-weight="bold" fill="#0f172a">2. Discovery &amp; Substitution</text>
    <circle cx="130" cy="110" r="45" fill="#eff6ff"/>
    <text x="110" y="118" font-size="28">🔍</text>
    <text x="20" y="185" font-size="13" font-weight="bold" fill="#1e40af">Transparent Discovery:</text>
    <text x="20" y="210" font-size="12" fill="#475569">• 4 store tiers shown clearly</text>
    <text x="20" y="230" font-size="12" fill="#475569">• Live distance (0.8km away)</text>
    <text x="20" y="250" font-size="12" fill="#16a34a">• Verified Fresh (&lt;24h ago)</text>
    <text x="20" y="270" font-size="12" fill="#0284c7">• Jan Aushadhi generic alt:</text>
    <text x="30" y="290" font-size="11" fill="#0369a1">Saves 70% cost on same salt!</text>
    <rect x="20" y="330" width="220" height="110" rx="8" fill="#ffffff" stroke="#cbd5e1"/>
    <text x="30" y="360" font-size="11" font-weight="bold" fill="#0f172a">Prototype Verification:</text>
    <text x="30" y="385" font-size="11" fill="#334155">Real-time Leaflet map pins</text>
    <text x="30" y="405" font-size="11" fill="#334155">exact pharmacy GPS location</text>
    <text x="30" y="425" font-size="11" fill="#059669">with 1-click turn directions.</text>
  </g>

  <!-- Step 3 -->
  <g transform="translate(610, 110)">
    <rect width="260" height="480" rx="10" fill="#f8fafc" stroke="#e2e8f0" stroke-width="2"/>
    <rect width="260" height="35" rx="10" fill="#cbd5e1" />
    <text x="15" y="23" font-size="12" font-weight="bold" fill="#0f172a">3. 4-Hour Digital Lock Pass</text>
    <circle cx="130" cy="110" r="45" fill="#ecfdf5"/>
    <text x="110" y="118" font-size="28">🎟️</text>
    <text x="20" y="185" font-size="13" font-weight="bold" fill="#065f46">Zero-Friction Reservation:</text>
    <text x="20" y="210" font-size="12" fill="#475569">• 1 click generates 6-digit code</text>
    <text x="20" y="230" font-size="12" fill="#475569">• Medicine reserved for 4 hours</text>
    <text x="20" y="250" font-size="12" fill="#475569">• Pharmacy stock locked</text>
    <rect x="30" y="270" width="200" height="40" rx="6" fill="#10b981"/>
    <text x="55" y="297" font-size="20" font-weight="bold" fill="#ffffff">CODE: 822617</text>
    <rect x="20" y="330" width="220" height="110" rx="8" fill="#ffffff" stroke="#cbd5e1"/>
    <text x="30" y="360" font-size="11" font-weight="bold" fill="#0f172a">Active Hold Guarantee:</text>
    <text x="30" y="385" font-size="11" fill="#334155">Patient travels with peace of</text>
    <text x="30" y="405" font-size="11" fill="#334155">mind knowing the stock cannot</text>
    <text x="30" y="425" font-size="11" fill="#059669">be sold to anyone else.</text>
  </g>

  <!-- Step 4 -->
  <g transform="translate(895, 110)">
    <rect width="260" height="480" rx="10" fill="#f8fafc" stroke="#e2e8f0" stroke-width="2"/>
    <rect width="260" height="35" rx="10" fill="#cbd5e1" />
    <text x="15" y="23" font-size="12" font-weight="bold" fill="#0f172a">4. Pickup, Dispense &amp; Trust</text>
    <circle cx="130" cy="110" r="45" fill="#fdf4ff"/>
    <text x="110" y="118" font-size="28">🤝</text>
    <text x="20" y="185" font-size="13" font-weight="bold" fill="#701a75">At Pharmacy Counter:</text>
    <text x="20" y="210" font-size="12" fill="#475569">• Pharmacist enters code 822617</text>
    <text x="20" y="230" font-size="12" fill="#475569">• System verifies &amp; dispenses</text>
    <text x="20" y="250" font-size="12" fill="#475569">• Stock count decrements live</text>
    <text x="20" y="270" font-size="12" fill="#16a34a">• Patient confirms arrival</text>
    <text x="20" y="290" font-size="12" fill="#059669">• Trust Score updates to 98%</text>
    <rect x="20" y="330" width="220" height="110" rx="8" fill="#ffffff" stroke="#cbd5e1"/>
    <text x="30" y="360" font-size="11" font-weight="bold" fill="#0f172a">Outcome:</text>
    <text x="30" y="385" font-size="11" fill="#15803d">Zero wasted trips!</text>
    <text x="30" y="405" font-size="11" fill="#334155">Affordable medicine secured</text>
    <text x="30" y="425" font-size="11" fill="#334155">in under 25 minutes total.</text>
  </g>
</svg>"""

with open('docs/prototype_assets/storyboard_user_journey.svg', 'w', encoding='utf-8') as f:
    f.write(storyboard_svg)

with open('BUILD/client/public/dtl_showcase/storyboard_user_journey.svg', 'w', encoding='utf-8') as f:
    f.write(storyboard_svg)


# 3. System Architecture SVG
arch_svg = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1100 600" width="1100" height="600" style="background:#f8fafc; font-family:'Segoe UI',system-ui,sans-serif;">
  <defs>
    <filter id="cardShadow" x="-2%" y="-2%" width="104%" height="104%">
      <feDropShadow dx="0" dy="3" stdDeviation="4" flood-opacity="0.08" />
    </filter>
  </defs>

  <!-- Title -->
  <rect x="0" y="0" width="1100" height="70" fill="#0f766e" />
  <text x="35" y="43" font-size="22" font-weight="bold" fill="#ffffff">Swasthya - Full-Stack Functional Prototype Architecture</text>
  <text x="750" y="43" font-size="13" fill="#ccfbf1">Design Thinking Lab • RVCE</text>

  <!-- Client Layer -->
  <g transform="translate(50, 90)" filter="url(#cardShadow)">
    <rect width="1000" height="120" rx="10" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
    <rect width="1000" height="28" rx="10" fill="#f1f5f9"/>
    <text x="20" y="19" font-size="12" font-weight="bold" fill="#334155">CLIENT LAYER (React 19 + Vite + Leaflet GIS)</text>
    
    <!-- Box 1 -->
    <rect x="25" y="42" width="290" height="64" rx="6" fill="#f0fdf4" stroke="#16a34a"/>
    <text x="40" y="65" font-size="13" font-weight="bold" fill="#166534">Citizen / Patient Portal</text>
    <text x="40" y="85" font-size="11" fill="#15803d">Multilingual (EN/KN/HI) • Voice Mic • 4h Hold</text>

    <!-- Box 2 -->
    <rect x="350" y="42" width="290" height="64" rx="6" fill="#eff6ff" stroke="#2563eb"/>
    <text x="365" y="65" font-size="13" font-weight="bold" fill="#1e40af">Chemist &amp; PHC Portal</text>
    <text x="365" y="85" font-size="11" fill="#1d4ed8">1-Tap Stock Toggle • Excel Import • 6-Digit Desk</text>

    <!-- Box 3 -->
    <rect x="675" y="42" width="290" height="64" rx="6" fill="#faf5ff" stroke="#9333ea"/>
    <text x="690" y="65" font-size="13" font-weight="bold" fill="#6b21a8">Admin &amp; Trust Analytics</text>
    <text x="690" y="85" font-size="11" fill="#7e22ce">Verification rates • Stale stock monitor</text>
  </g>

  <!-- Connectors -->
  <line x1="550" y1="210" x2="550" y2="245" stroke="#0f766e" stroke-width="3" stroke-dasharray="4,4"/>
  <polygon points="545,245 550,255 555,245" fill="#0f766e" />

  <!-- API Server Layer -->
  <g transform="translate(50, 255)" filter="url(#cardShadow)">
    <rect width="1000" height="150" rx="10" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
    <rect width="1000" height="28" rx="10" fill="#f1f5f9"/>
    <text x="20" y="19" font-size="12" font-weight="bold" fill="#334155">BACKEND REST API LAYER (Node.js + Express.js • Port 5000)</text>

    <!-- Micro Modules -->
    <rect x="25" y="45" width="175" height="85" rx="6" fill="#f8fafc" stroke="#94a3b8"/>
    <text x="35" y="68" font-size="12" font-weight="bold" fill="#0f172a">Search &amp; Ranking</text>
    <text x="35" y="88" font-size="10" fill="#64748b">• 4-factor ranking</text>
    <text x="35" y="104" font-size="10" fill="#64748b">• Haversine Geo distance</text>
    <text x="35" y="118" font-size="10" fill="#64748b">• Salt &amp; alias lookup</text>

    <rect x="220" y="45" width="175" height="85" rx="6" fill="#f8fafc" stroke="#94a3b8"/>
    <text x="230" y="68" font-size="12" font-weight="bold" fill="#0f172a">Reservations Engine</text>
    <text x="230" y="88" font-size="10" fill="#64748b">• 6-digit code generator</text>
    <text x="230" y="104" font-size="10" fill="#64748b">• 4-hour concurrency lock</text>
    <text x="230" y="118" font-size="10" fill="#64748b">• Auto-dispense desk</text>

    <rect x="415" y="45" width="175" height="85" rx="6" fill="#f8fafc" stroke="#94a3b8"/>
    <text x="425" y="68" font-size="12" font-weight="bold" fill="#0f172a">Alternatives Engine</text>
    <text x="425" y="88" font-size="10" fill="#64748b">• Jan Aushadhi generic mapping</text>
    <text x="425" y="104" font-size="10" fill="#64748b">• Salt strength equivalence</text>
    <text x="425" y="118" font-size="10" fill="#64748b">• Price difference calculation</text>

    <rect x="610" y="45" width="175" height="85" rx="6" fill="#f8fafc" stroke="#94a3b8"/>
    <text x="620" y="68" font-size="12" font-weight="bold" fill="#0f172a">Trust &amp; Verification</text>
    <text x="620" y="88" font-size="10" fill="#64748b">• Community feedback loop</text>
    <text x="620" y="104" font-size="10" fill="#64748b">• Weighted reliability scores</text>
    <text x="620" y="118" font-size="10" fill="#64748b">• Freshness degradation</text>

    <rect x="805" y="45" width="170" height="85" rx="6" fill="#f8fafc" stroke="#94a3b8"/>
    <text x="815" y="68" font-size="12" font-weight="bold" fill="#0f172a">Sweeper Daemon</text>
    <text x="815" y="88" font-size="10" fill="#64748b">• 60-second background tick</text>
    <text x="815" y="104" font-size="10" fill="#64748b">• Auto-releases expired holds</text>
    <text x="815" y="118" font-size="10" fill="#64748b">• Stale stock flags</text>
  </g>

  <!-- Connectors -->
  <line x1="550" y1="405" x2="550" y2="435" stroke="#0f766e" stroke-width="3" stroke-dasharray="4,4"/>
  <polygon points="545,435 550,445 555,435" fill="#0f766e" />

  <!-- Data Layer -->
  <g transform="translate(50, 445)" filter="url(#cardShadow)">
    <rect width="1000" height="110" rx="10" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
    <rect width="1000" height="28" rx="10" fill="#065f46"/>
    <text x="20" y="19" font-size="12" font-weight="bold" fill="#ffffff">DATABASE &amp; PERSISTENCE LAYER (MongoDB on Port 27017)</text>

    <rect x="25" y="42" width="145" height="52" rx="6" fill="#ecfdf5" stroke="#059669"/>
    <text x="35" y="65" font-size="11" font-weight="bold" fill="#065f46">Facilities</text>
    <text x="35" y="82" font-size="10" fill="#047857">GPS GeoJSON coords</text>

    <rect x="185" y="42" width="145" height="52" rx="6" fill="#ecfdf5" stroke="#059669"/>
    <text x="195" y="65" font-size="11" font-weight="bold" fill="#065f46">Medicines</text>
    <text x="195" y="82" font-size="10" fill="#047857">Brand, Salt, Kannada</text>

    <rect x="345" y="42" width="145" height="52" rx="6" fill="#ecfdf5" stroke="#059669"/>
    <text x="355" y="65" font-size="11" font-weight="bold" fill="#065f46">Inventories</text>
    <text x="355" y="82" font-size="10" fill="#047857">Stock, LastUpdated</text>

    <rect x="505" y="42" width="145" height="52" rx="6" fill="#ecfdf5" stroke="#059669"/>
    <text x="515" y="65" font-size="11" font-weight="bold" fill="#065f46">Reservations</text>
    <text x="515" y="82" font-size="10" fill="#047857">6-digit pickup code</text>

    <rect x="665" y="42" width="145" height="52" rx="6" fill="#ecfdf5" stroke="#059669"/>
    <text x="675" y="65" font-size="11" font-weight="bold" fill="#065f46">GenericGroups</text>
    <text x="675" y="82" font-size="10" fill="#047857">Jan Aushadhi map</text>

    <rect x="825" y="42" width="145" height="52" rx="6" fill="#ecfdf5" stroke="#059669"/>
    <text x="835" y="65" font-size="11" font-weight="bold" fill="#065f46">Audit &amp; Feedback</text>
    <text x="835" y="82" font-size="10" fill="#047857">Community trust log</text>
  </g>
</svg>"""

with open('docs/prototype_assets/system_architecture_prototype.svg', 'w', encoding='utf-8') as f:
    f.write(arch_svg)

with open('BUILD/client/public/dtl_showcase/system_architecture_prototype.svg', 'w', encoding='utf-8') as f:
    f.write(arch_svg)

print('All 3 SVG prototype diagrams successfully generated!')

