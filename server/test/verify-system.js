const http = require('http');

function request(options, data = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, headers: res.headers, data: JSON.parse(body) });
        } catch (e) {
          resolve({ status: res.statusCode, headers: res.headers, data: body });
        }
      });
    });
    req.on('error', reject);
    if (data) {
      req.write(typeof data === 'string' ? data : JSON.stringify(data));
    }
    req.end();
  });
}

async function runTests() {
  console.log('--- SWASTHYA (AUSHADHISETU) INTEGRATION SUITE ---');
  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`✓ PASS: ${message}`);
      passed++;
    } else {
      console.error(`✗ FAIL: ${message}`);
      failed++;
    }
  }

  try {
    // 1. Health check
    const health = await request({
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/health',
      method: 'GET'
    });
    assert(health.status === 200 && health.data.status === 'ok', 'System health check is 200 OK (status=ok)');

    // 2. Public medicine search without login
    const medSearch = await request({
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/search/medicines?q=Paracetamol&lat=12.9298&lng=77.5838',
      method: 'GET'
    });
    assert(medSearch.status === 200 && Array.isArray(medSearch.data.results), 'Public anonymous medicine search works');
    assert(medSearch.data.results.length > 0, `Returned ${medSearch.data.results.length} medicine results`);

    // 3. Public diagnostic service search without login
    const diagSearch = await request({
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/search/services?q=CBC&lat=12.9298&lng=77.5838',
      method: 'GET'
    });
    assert(diagSearch.status === 200 && Array.isArray(diagSearch.data.results), 'Public anonymous diagnostic search works');

    // 4. Public patient registration with username/password
    const testUsername = 'testpat_' + Math.floor(Math.random() * 100000);
    const regRes = await request({
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/auth/register',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, {
      username: testUsername,
      password: 'SecurePassword123!',
      name: 'Test Patient',
      email: `${testUsername}@example.com`
    });
    assert(regRes.status === 201 && regRes.data.user.role === 'patient', 'Patient self-registration assigns strictly role=patient');

    // 5. Role escalation prevention: attempt self-registration as admin
    const escalateRes = await request({
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/auth/register',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, {
      username: 'hacker_' + Math.floor(Math.random() * 100000),
      password: 'Password123!',
      name: 'Hacker',
      role: 'admin'
    });
    assert(escalateRes.status === 403, 'Attempted role escalation to admin is strictly blocked with 403 Forbidden');

    // 6. Username/Password login for patient
    const loginRes = await request({
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/auth/login',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, {
      username: testUsername,
      password: 'SecurePassword123!',
      role: 'patient'
    });
    assert(loginRes.status === 200 && loginRes.data.accessToken, 'Patient login with username + password returns valid accessToken');
    const patientToken = loginRes.data?.accessToken;

    // 7. Invalid password rejection
    const badLogin = await request({
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/auth/login',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, {
      username: testUsername,
      password: 'WrongPassword!',
      role: 'patient'
    });
    assert(badLogin.status === 401, 'Invalid password is rejected with 401 Unauthorized');

    // 8. Staff login with seeded credentials
    const staffLogin = await request({
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/auth/login',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, {
      username: 'staff',
      password: 'password123',
      role: 'staff'
    });
    assert(staffLogin.status === 200 && staffLogin.data.user.role === 'staff', 'Staff authentication works with scrypt password hash');
    const staffToken = staffLogin.data?.accessToken;

    // 9. Admin overview access control:
    // a. Unauthorized request
    const noAuthAdmin = await request({
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/admin/metrics',
      method: 'GET'
    });
    assert(noAuthAdmin.status === 401, 'Admin endpoint rejects unauthenticated request with 401');

    // b. Patient token accessing admin endpoint
    const patAuthAdmin = await request({
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/admin/metrics',
      method: 'GET',
      headers: { 'Authorization': `Bearer ${patientToken}` }
    });
    assert(patAuthAdmin.status === 403, 'Admin endpoint rejects patient account with 403 Forbidden');

    // c. Admin login and access
    const adminLogin = await request({
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/auth/login',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, {
      username: 'admin',
      password: 'password123',
      role: 'admin'
    });
    assert(adminLogin.status === 200 && adminLogin.data.user.role === 'admin', 'Admin login succeeds with hashed password');
    const adminToken = adminLogin.data?.accessToken;

    const adminMetrics = await request({
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/admin/metrics',
      method: 'GET',
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    assert(adminMetrics.status === 200 && adminMetrics.data.metrics && adminMetrics.data.metrics.total_facilities !== undefined, 'Admin endpoint serves metrics to authorized admin');

    console.log(`\n=======================================================`);
    console.log(`INTEGRATION TEST SUMMARY: ${passed} Passed, ${failed} Failed`);
    console.log(`=======================================================`);
    process.exit(failed > 0 ? 1 : 0);
  } catch (err) {
    console.error('Test execution failed with error:', err);
    process.exit(1);
  }
}

runTests();
