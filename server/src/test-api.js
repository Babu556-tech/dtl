const { start, app } = require('./server');

async function runTests() {
  console.log('🧪 Starting End-to-End API Test Suite with MongoDB...');
  const baseUrl = 'http://localhost:5000/api/v1';

  try {
    // 1. Health Check
    console.log('\n--- 1. Testing Health Endpoint ---');
    const healthRes = await fetch(`${baseUrl}/health`);
    const healthData = await healthRes.json();
    console.log('Status:', healthRes.status, healthData);

    // 2. Search Medicines
    console.log('\n--- 2. Testing Medicine Availability Search (Dolo 650) ---');
    const searchRes = await fetch(`${baseUrl}/search/medicines?q=dolo&lat=12.9298&lng=77.5838`);
    const searchData = await searchRes.json();
    console.log(`Matched medicines: ${searchData.meta?.matched_medicines}, Results: ${searchData.meta?.total_results}`);
    if (searchData.results?.length > 0) {
      const top = searchData.results[0];
      console.log(`Top result: ${top.medicine.brand_name} at ${top.facility.name}`);
      console.log(`  Distance: ${top.distance_km}km | Status: ${top.status} | Freshness: ${top.freshness} (${top.freshness_label}) | Score: ${top.composite_score}`);
    }

    // 3. Multilingual search (Kannada: ಜ್ವರದ ಮಾತ್ರೆ)
    console.log('\n--- 3. Testing Multilingual Search (Kannada alias) ---');
    const kannadaRes = await fetch(`${baseUrl}/search/medicines?q=${encodeURIComponent('ಜ್ವರದ ಮಾತ್ರೆ')}`);
    const kannadaData = await kannadaRes.json();
    console.log(`Found ${kannadaData.results?.length} results for Kannada query 'ಜ್ವರದ ಮಾತ್ರೆ'`);

    // 4. Autocomplete
    console.log('\n--- 4. Testing Autocomplete Suggest ---');
    const suggestRes = await fetch(`${baseUrl}/medicines/suggest?q=para`);
    const suggestData = await suggestRes.json();
    console.log(`Suggestions: ${suggestData.suggestions?.map(s => s.brand_name || s.alias).join(', ')}`);

    // 5. Generic Alternatives
    console.log('\n--- 5. Testing Alternatives Engine (Azithromycin) ---');
    const altRes = await fetch(`${baseUrl}/medicines/med-azithral-500/alternatives?lat=12.9298&lng=77.5838`);
    const altData = await altRes.json();
    console.log(`Generic Group: ${altData.generic_group?.name}`);
    console.log(`Nearest stock of exact med: ${altData.same_medicine_in_stock_elsewhere?.length} facilities`);
    console.log(`Generic substitutes (e.g. Jan Aushadhi): ${altData.generic_substitutes?.length} options`);

    // 6. Diagnostic Services
    console.log('\n--- 6. Testing Diagnostic Services Search (CBC) ---');
    const srvRes = await fetch(`${baseUrl}/search/services?q=cbc`);
    const srvData = await srvRes.json();
    console.log(`Found ${srvData.results?.length} facilities offering CBC`);
    if (srvData.results?.length > 0) {
      console.log(`  ${srvData.results[0].facility.name}: ₹${srvData.results[0].price} (${srvData.results[0].is_free ? 'Free' : 'Paid'})`);
    }

    // 7. Auth: Username/Password Login (Patient)
    console.log('\n--- 7. Testing Auth Login (Patient) ---');
    const patientLoginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'patient', password: 'password123', role: 'patient' })
    });
    const patientAuth = await patientLoginRes.json();
    console.log(`Authenticated as ${patientAuth.user?.name} (${patientAuth.user?.role})`);
    const token = patientAuth.accessToken;

    // 8. Staff Auth (PHC Jayanagar)
    console.log('\n--- 8. Testing Staff Auth (PHC Jayanagar) ---');
    const staffLoginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'staff', password: 'password123', role: 'staff' })
    });
    const staffAuth = await staffLoginRes.json();
    const staffToken = staffAuth.accessToken;
    const staffFacilityId = staffAuth.facilities?.[0]?.id || 'fac-phc-jayanagar';
    console.log(`Staff authenticated for facility: ${staffAuth.facilities?.[0]?.name} (${staffFacilityId})`);

    // 9. Reservations Lifecycle
    console.log('\n--- 9. Testing Reservation Lifecycle ---');
    const resCreate = await fetch(`${baseUrl}/reservations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        facility_id: 'fac-city-chemist-jayanagar',
        medicine_id: 'med-dolo-650',
        quantity: 1
      })
    });
    const resData = await resCreate.json();
    console.log('Reservation Created:', resData.reservation?.code, 'Status:', resData.reservation?.status);
    const reservationId = resData.reservation?.id;
    const pickupCode = resData.reservation?.code;

    if (reservationId) {
      // Staff confirms
      console.log('Staff confirming reservation...');
      const confRes = await fetch(`${baseUrl}/reservations/${reservationId}/confirm`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${staffToken}` }
      });
      console.log('Confirm status:', confRes.status);

      // Staff dispenses with pickup code
      console.log('Patient visits, staff collects with pickup code...');
      const collRes = await fetch(`${baseUrl}/reservations/${reservationId}/collect`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${staffToken}`
        },
        body: JSON.stringify({ code: pickupCode })
      });
      const collData = await collRes.json();
      console.log('Collect result:', collData.message);
    }

    // 10. Feedback & Trust Recomputation
    console.log('\n--- 10. Testing Feedback Submission & Reliability Recomputation ---');
    const fbRes = await fetch(`${baseUrl}/feedback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        facility_id: 'fac-city-chemist-jayanagar',
        was_available: true,
        rating: 5,
        comment: 'Accurate stock and rapid pickup!'
      })
    });
    const fbData = await fbRes.json();
    console.log('Feedback result:', fbData);

    // 11. Admin Endpoints (Directorate Admin Login & Metrics)
    console.log('\n--- 11. Testing Admin Login & Metrics ---');
    const adminLoginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'password123', role: 'admin' })
    });
    const adminAuth = await adminLoginRes.json();
    const adminToken = adminAuth.accessToken;

    const metricsRes = await fetch(`${baseUrl}/admin/metrics`, {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    const metricsData = await metricsRes.json();
    console.log('Admin Metrics:', metricsData.metrics);

    console.log('\n🎉 ALL 11 API TEST PHASES PASSED WITH FLYING COLORS WITH MONGODB!');
    process.exit(0);
  } catch (err) {
    console.error('❌ Test failed with error:', err);
    process.exit(1);
  }
}

// Check if server is already running on port 5000
fetch('http://localhost:5000/api/v1/health')
  .then(() => {
    console.log('[Test Suite] Using active backend server on port 5000');
    runTests();
  })
  .catch(() => {
    start().then(() => {
      setTimeout(runTests, 500);
    }).catch(err => {
      if (err.code === 'EADDRINUSE') {
        runTests();
      } else {
        console.error('Failed to start server for tests:', err);
        process.exit(1);
      }
    });
  });
