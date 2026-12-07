process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/medicine_platform_test';

import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';

const require = createRequire(import.meta.url);
const crypto = require('crypto');
const mongoose = require('mongoose');
const { app } = require('../src/server');
const { connectDB, User, Facility, Medicine, Inventory, AuditLog, SearchEvent } = require('../src/db/mongo');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const screenshotsDir = path.resolve(__dirname, '../../../docs/validation/screenshots/after');

const suffix = Date.now().toString(36);
const adminUser = `pw_admin_${suffix}`;
const adminPass = 'AdminPass!99';
const adminId = `usr-pw5-admin-${suffix}`;
const pendingFacId = `fac-pw5-pend-${suffix}`;
const staleFacId = `fac-pw5-stale-${suffix}`;
const medId = `med-pw5-${suffix}`;

function hashPassword(pwd) {
  const salt = crypto.randomBytes(16).toString('hex');
  return `${salt}:${crypto.scryptSync(pwd, salt, 64).toString('hex')}`;
}

async function main() {
  await connectDB();
  await Facility.deleteMany({ id: { $regex: '^fac-pw5-' } });
  await Inventory.deleteMany({ facility_id: { $regex: '^fac-pw5-' } });
  await Medicine.deleteMany({ id: { $regex: '^med-pw5-' } });

  const server = app.listen(0);
  const origin = `http://127.0.0.1:${server.address().port}`;

  await User.create({
    id: adminId,
    username: adminUser,
    email: `${adminUser}@swasthya.test`,
    password_hash: hashPassword(adminPass),
    name: 'Phase 5 Admin',
    role: 'admin',
    language: 'en'
  });

  await Medicine.create({
    id: medId,
    brand_name: `AdminDrillMed-${suffix}`,
    generic_name: 'AdminSalt',
    composition: 'AdminSalt 500mg',
    strength: '500mg',
    form: 'tablet',
    price: 35
  });

  const staleDate = new Date(Date.now() - 80 * 3600000);
  await Facility.create([
    {
      id: pendingFacId,
      name: `Pending Clinic ${suffix}`,
      type: 'private_pharmacy',
      address: 'Jayanagar, Bengaluru',
      latitude: 12.93,
      longitude: 77.58,
      location: { type: 'Point', coordinates: [77.58, 12.93] },
      phone: '+919845088811',
      opening_hours: { timezone: 'Asia/Kolkata', is_24x7: true },
      status: 'pending'
    },
    {
      id: staleFacId,
      name: `Stale Pharmacy ${suffix}`,
      type: 'private_pharmacy',
      address: 'RVCE Rd, Bengaluru',
      latitude: 12.94,
      longitude: 77.51,
      location: { type: 'Point', coordinates: [77.51, 12.94] },
      phone: '+919845088822',
      opening_hours: { timezone: 'Asia/Kolkata', is_24x7: true },
      status: 'verified'
    }
  ]);

  await Inventory.create({
    id: `inv-pw5-${suffix}`,
    facility_id: staleFacId,
    medicine_id: medId,
    status: 'in_stock',
    quantity: 12,
    reserved_quantity: 0,
    last_updated: staleDate,
    last_verified_at: staleDate,
    verification_method: 'manual'
  });

  await SearchEvent.create({
    id: `se-pw5-${suffix}`,
    normalized_query: 'dolo 650',
    result_count: 2,
    is_symptom_intent: false,
    language: 'en',
    timestamp: new Date()
  });

  const browser = await chromium.launch({ channel: 'msedge', headless: true });

  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);

    await page.goto(`${origin}/admin`, { waitUntil: 'domcontentloaded' });
    await page.fill('#admin-username', adminUser);
    await page.fill('#admin-password', adminPass);
    await page.click('button:has-text("Sign In as Admin")');

    await page.waitForSelector('[data-testid="live-analytics-view"]');
    await page.screenshot({ path: path.join(screenshotsDir, 'phase5-admin-analytics-desktop.png'), fullPage: false });

    // Approve pending facility, then suspend it
    await page.click('button:has-text("Facilities (")');
    const row = page.locator(`[data-testid="admin-facility-row-${pendingFacId}"]`);
    await row.locator('button:has-text("Approve")').click();
    await page.waitForSelector('div[role="status"]:has-text("approved & verified")');

    await row.locator('button:has-text("Suspend")').click();
    await page.waitForSelector('div[role="status"]:has-text("suspended")');

    // Verify Staff Access tab renders cleanly
    await page.click('button:has-text("Staff Access")');
    await page.waitForSelector('[data-testid="admin-staff-tab"]');

    // Verify audit logs contain VERIFY_FACILITY and SUSPEND_FACILITY
    await page.click('button:has-text("Audit Logs")');
    await page.waitForSelector('[data-testid="admin-audit-tab"]');
    const auditText = await page.textContent('[data-testid="admin-audit-tab"]');
    assert.ok(auditText.includes('VERIFY_FACILITY'));
    assert.ok(auditText.includes('SUSPEND_FACILITY'));

    // Drill down from Stale Facility -> Stale Medicine
    await page.click('button:has-text("Inventory Drill-Down")');
    await page.locator(`[data-testid="stale-fac-${staleFacId}"] button`).click();
    await page.waitForSelector(`[data-testid="stale-drilldown-${staleFacId}"]`);
    const drillText = await page.textContent(`[data-testid="stale-drilldown-${staleFacId}"]`);
    assert.ok(drillText.includes(`AdminDrillMed-${suffix}`));
    await page.screenshot({ path: path.join(screenshotsDir, 'phase5-admin-drilldown-desktop.png'), fullPage: false });

    await page.setViewportSize({ width: 360, height: 800 });
    const adminOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(adminOverflow, false, 'Admin view should not horizontally overflow at 360px');
    await page.screenshot({ path: path.join(screenshotsDir, 'phase5-admin-mobile.png'), fullPage: false });

    await ctx.close();
    console.log('✅ Phase 5 Admin Playwright verification passed (metrics, approve+suspend+audit, facility->stale drilldown)!');
  } finally {
    await browser.close();
    await AuditLog.deleteMany({ entity_id: pendingFacId });
    await SearchEvent.deleteMany({ id: `se-pw5-${suffix}` });
    await Inventory.deleteMany({ facility_id: { $in: [pendingFacId, staleFacId] } });
    await Facility.deleteMany({ id: { $in: [pendingFacId, staleFacId] } });
    await Medicine.deleteMany({ id: medId });
    await User.deleteMany({ id: adminId });
    server.close();
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error('Phase 5 Playwright failed:', err);
  process.exit(1);
});

