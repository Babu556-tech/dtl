process.env.MONGODB_URI = process.env.DEMO_MONGODB_URI || 'mongodb://127.0.0.1:27017/medicine_platform_demo';
process.env.DEMO_MODE = 'true';

import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';

const require = createRequire(import.meta.url);
const mongoose = require('mongoose');
const { seedDemo } = require('../src/db/demo-seed');
const { app } = require('../src/server');
const { Inventory, Reservation, Facility, AuditLog, User } = require('../src/db/mongo');
const { searchIndexService } = require('../src/services/searchIndexService');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const screenshotsDir = path.resolve(__dirname, '../../../docs/validation/screenshots/after');
const demoPassword = process.env.DEMO_PASSWORD || 'Swasthya@Demo26';

async function checkNoOverflow(page, label) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  assert.equal(overflow, false, `Horizontal overflow detected at ${label}`);
}

async function main() {
  const seedInfo = await seedDemo({ disconnect: false });
  await searchIndexService.buildIndex();

  const server = app.listen(0);
  const origin = `http://127.0.0.1:${server.address().port}`;
  const baseUrl = `${origin}/api/v1`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });

  const suffix = Date.now().toString(36);

  try {
    // --- SCENARIO 1 & 2: Discovery, F1-F4 comparison, Reserve without account (Desktop + Responsive breakpoints) ---
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(10000);

    await page.goto(origin, { waitUntil: 'domcontentloaded' });
    await page.fill('#patient-medicine-search', 'dolo650');
    await page.press('#patient-medicine-search', 'Enter');
    await page.waitForSelector('[data-testid="medicine-search-card"]');

    // Search paraceta too cleanly
    await page.fill('#patient-medicine-search', 'paraceta');
    await page.press('#patient-medicine-search', 'Enter');
    await page.waitForSelector('[data-testid="medicine-search-card"]');

    // Open Dolo 650 details
    await page.goto(`${origin}/medicine/med-dolo-650`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-facility-id="F3"]');

    const f3Text = await page.textContent('[data-facility-id="F3"]');
    const f4Text = await page.textContent('[data-facility-id="F4"]');
    const f2Text = await page.textContent('[data-facility-id="F2"]');
    const f1Text = await page.textContent('[data-facility-id="F1"]');
    assert.ok(f3Text.includes('In stock'), 'F3 must be In stock');
    assert.ok(f4Text.includes('Check by phone'), 'F4 must require phone confirmation');
    assert.ok(f2Text.includes('Out of stock'), 'F2 must be Out of stock');
    assert.ok(f1Text.includes('No information'), 'F1 must have No information');

    const noteText = await page.textContent('[data-testid="pharmacist-substitution-note"]');
    assert.ok(noteText.includes('Same composition, strength and form. Confirm any substitution with your pharmacist or prescriber.'));

    // Responsive overflow audit across all required breakpoints + PWA manifest check
    const manifestHref = await page.getAttribute('link[rel="manifest"]', 'href');
    assert.equal(manifestHref, '/manifest.webmanifest');

    for (const vp of [[360, 800], [375, 812], [390, 844], [768, 1024], [1280, 800]]) {
      await page.setViewportSize({ width: vp[0], height: vp[1] });
      await checkNoOverflow(page, `${vp[0]}x${vp[1]} Dolo detail`);
    }

    // Scenario 2: Reserve 1 pack at F3 without account
    await page.click('[data-testid="reserve-btn-F3"]');
    await page.fill('#res-nickname-input', 'DemoPatient');
    await page.click('[role="dialog"] button[type="submit"]');
    await page.waitForSelector('[data-testid="pickup-code-display"]');
    const f3PickupCode = (await page.textContent('[data-testid="pickup-code-display"]')).trim();
    assert.match(f3PickupCode, /^\d{6}$/);
    const f3SecretHref = await page.getAttribute('[data-testid="secret-pass-link"]', 'href');
    assert.ok(f3SecretHref && f3SecretHref.startsWith('/r/'));
    await page.screenshot({ path: path.join(screenshotsDir, 'demo-scenario2-reservation.png'), fullPage: false });

    const f3InvAfterReserve = await Inventory.findOne({ facility_id: 'F3', medicine_id: 'med-dolo-650' }).lean();
    assert.equal(f3InvAfterReserve.reserved_quantity, 1);
    await ctx.close();

    // --- SCENARIO 3: F3 Staff Signs In & Collects Reservation ---
    const staffF3Ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const f3Page = await staffF3Ctx.newPage();
    f3Page.setDefaultTimeout(10000);
    await f3Page.goto(`${origin}/staff`, { waitUntil: 'domcontentloaded' });
    await f3Page.fill('#staff-login-user', 'nirmaya.indiranagar@swasthya.demo');
    await f3Page.fill('#staff-login-pass', demoPassword);
    await f3Page.click('button:has-text("Sign In to Facility Portal")');
    await f3Page.click('[data-testid="staff-tab-collect"]');
    await f3Page.fill('input[aria-label="6-digit pickup code"]', f3PickupCode);
    await f3Page.click('button:has-text("Find Reservation")');
    await f3Page.waitForSelector('[data-testid="lookup-hold-preview"]');
    await f3Page.click('[data-testid="lookup-hold-preview"] button:has-text("Collect & Dispense")');
    await f3Page.waitForSelector('div[role="status"]:has-text("collected")');
    await staffF3Ctx.close();

    const f3InvAfterCollect = await Inventory.findOne({ facility_id: 'F3', medicine_id: 'med-dolo-650' }).lean();
    assert.equal(f3InvAfterCollect.quantity, 119);
    assert.equal(f3InvAfterCollect.reserved_quantity, 0);

    // --- SCENARIO 4: F4 Rejects Eligible Reservation + Patient Opens Recovery ---
    const staffF4Ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const f4Page = await staffF4Ctx.newPage();
    f4Page.setDefaultTimeout(10000);
    await f4Page.goto(`${origin}/staff`, { waitUntil: 'domcontentloaded' });
    await f4Page.fill('#staff-login-user', 'cgh.pharmacy@swasthya.demo');
    await f4Page.fill('#staff-login-pass', demoPassword);
    await f4Page.click('button:has-text("Sign In to Facility Portal")');
    await f4Page.click('[data-testid="staff-tab-collect"]');
    await f4Page.fill('input[aria-label="6-digit pickup code"]', seedInfo.f4DemoPickupCode);
    await f4Page.click('button:has-text("Find Reservation")');
    await f4Page.waitForSelector('[data-testid="lookup-hold-preview"]');

    f4Page.once('dialog', async (d) => d.accept('Shelf physical count short'));
    await f4Page.click('[data-testid="lookup-hold-preview"] button:has-text("Reject")');
    await f4Page.waitForSelector('div[role="status"]:has-text("released")');
    await staffF4Ctx.close();

    const patRecoverCtx = await browser.newContext({ viewport: { width: 375, height: 812 } });
    const patRecoverPage = await patRecoverCtx.newPage();
    await patRecoverPage.goto(`${origin}${seedInfo.f4DemoSecretLink}`, { waitUntil: 'domcontentloaded' });
    await patRecoverPage.waitForSelector('[data-testid="find-another-pharmacy-btn"]');
    const recoverText = await patRecoverPage.textContent('main');
    assert.ok(recoverText.includes('Shelf physical count short'));
    await patRecoverCtx.close();

    // --- SCENARIO 5: Concurrent Last-Unit Reservation at F2 (Azithral 500 = 1 unit) ---
    await Facility.updateOne({ id: 'F2' }, { $set: { 'opening_hours.is_24x7': true } });
    const [r1, r2] = await Promise.all([
      fetch(`${baseUrl}/reservations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ facility_id: 'F2', medicine_id: 'med-azithral-500', quantity: 1, idempotency_key: `conc-1-${suffix}` })
      }),
      fetch(`${baseUrl}/reservations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ facility_id: 'F2', medicine_id: 'med-azithral-500', quantity: 1, idempotency_key: `conc-2-${suffix}` })
      })
    ]);
    const statuses = [r1.status, r2.status].sort();
    assert.deepEqual(statuses, [201, 409], `Expected [201, 409] on last-unit race, got ${statuses}`);

    // --- SCENARIO 6: F1 Staff Verifies 10 Unchanged + Modifies 2 Quantities -> Audit Log Created ---
    const staffF1Ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const f1Page = await staffF1Ctx.newPage();
    f1Page.setDefaultTimeout(10000);
    await f1Page.goto(`${origin}/staff`, { waitUntil: 'domcontentloaded' });
    await f1Page.fill('#staff-login-user', 'kendra.jayanagar@swasthya.demo');
    await f1Page.fill('#staff-login-pass', demoPassword);
    await f1Page.click('button:has-text("Sign In to Facility Portal")');
    await f1Page.click('[data-testid="staff-tab-stock"]');

    const rowsLocator = f1Page.locator('tr[data-testid^="workspace-row-"]');
    const rowCount = await rowsLocator.count();
    assert.ok(rowCount >= 12);
    for (let i = 0; i < 10; i++) {
      await rowsLocator.nth(i).locator('button:has-text("Verify unchanged")').click();
    }
    await rowsLocator.nth(10).locator('input[aria-label^="Quantity for"]').fill('55');
    await rowsLocator.nth(11).locator('input[aria-label^="Quantity for"]').fill('66');
    await f1Page.click('[data-testid="submit-workspace-btn"]');
    await f1Page.click('[data-testid="review-confirm-submit-btn"]');
    await f1Page.waitForSelector('div[role="status"]:has-text("Verified and updated 12")');
    await staffF1Ctx.close();

    const bulkAudit = await AuditLog.findOne({ action: 'BULK_VERIFY_INVENTORY', entity_id: 'F1' }).lean();
    assert.ok(bulkAudit, 'Scenario 6 must create an AuditLog record');

    // --- SCENARIO 7 & 8: Admin Observatory + Pending Facility Onboarding Gate ---
    const onboardRes = await (await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: `onboard_${suffix}`,
        email: `onboard_${suffix}@swasthya.demo`,
        password: 'NewStore!123',
        role: 'staff',
        facilityName: `Onboard Test Clinic ${suffix}`,
        facilityAddress: 'Basavanagudi, Bengaluru',
        facilityPhone: '+91-80-0000-0999',
        opening_hours: { timezone: 'Asia/Kolkata', is_24x7: true }
      })
    })).json();
    const newFacId = onboardRes.facilities[0].id;
    assert.equal(onboardRes.facilities[0].status, 'pending');

    const blockedPublish = await fetch(`${baseUrl}/facilities/${newFacId}/inventory`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${onboardRes.accessToken}` },
      body: JSON.stringify({ medicine_id: 'med-dolo-650', status: 'in_stock', quantity: 10 })
    });
    assert.equal(blockedPublish.status, 403);

    const adminCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const adminPage = await adminCtx.newPage();
    adminPage.setDefaultTimeout(10000);
    await adminPage.goto(`${origin}/admin`, { waitUntil: 'domcontentloaded' });
    await adminPage.fill('#admin-username', 'admin@swasthya.demo');
    await adminPage.fill('#admin-password', demoPassword);
    await adminPage.click('button:has-text("Sign In as Admin")');
    await adminPage.waitForSelector('[data-testid="live-analytics-view"]');

    // Check F2 stale facility visibility + F4 report
    await adminPage.click('button:has-text("Inventory Drill-Down")');
    await adminPage.waitForSelector('[data-testid="stale-fac-F2"]');

    await adminPage.click('button:has-text("Reports & Feedback")');
    const reportsText = await adminPage.textContent('body');
    assert.ok(reportsText.includes('City General Hospital Pharmacy'));

    // Approve newly registered pending facility -> publish now succeeds
    await adminPage.click('button:has-text("Facilities (")');
    await adminPage.locator(`[data-testid="admin-facility-row-${newFacId}"] button:has-text("Approve")`).click();
    await adminPage.waitForSelector('div[role="status"]:has-text("approved & verified")');
    await adminCtx.close();

    const approvedPublish = await fetch(`${baseUrl}/facilities/${newFacId}/inventory`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${onboardRes.accessToken}` },
      body: JSON.stringify({ medicine_id: 'med-dolo-650', status: 'in_stock', quantity: 10 })
    });
    assert.equal(approvedPublish.status, 201);

    // --- KEYBOARD-ONLY PATIENT JOURNEY TEST ---
    const kbCtx = await browser.newContext({ viewport: { width: 360, height: 800 } });
    const kbPage = await kbCtx.newPage();
    await kbPage.goto(origin, { waitUntil: 'domcontentloaded' });
    await kbPage.focus('#patient-medicine-search');
    await kbPage.keyboard.type('dolo');
    await kbPage.keyboard.press('Enter');
    await kbPage.waitForSelector('[data-testid="medicine-search-card"]');
    await kbPage.locator('[data-testid="medicine-search-card"]').first().focus();
    await kbPage.keyboard.press('Enter');
    await kbPage.waitForSelector('[data-testid="pharmacy-availability-card"]');
    await kbCtx.close();

    console.log('✅ All 8 Master Demo Scenarios + Keyboard-only Journey + 360/375/390/768/1280 Responsive Checks PASSED!');
  } finally {
    await browser.close();
    // Cleanly restore deterministic demo snapshot after test mutations
    await seedDemo({ disconnect: false });
    server.close();
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error('❌ Demo Scenarios Playwright suite failed:', err);
  process.exit(1);
});

