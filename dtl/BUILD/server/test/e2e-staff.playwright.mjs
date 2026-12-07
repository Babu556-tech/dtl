process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/medicine_platform_test';

import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';

const require = createRequire(import.meta.url);
const mongoose = require('mongoose');
const { app } = require('../src/server');
const { connectDB, User, Facility, Medicine, Inventory, Reservation } = require('../src/db/mongo');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const screenshotsDir = path.resolve(__dirname, '../../../docs/validation/screenshots/after');

const suffix = Date.now().toString(36);
const username = `pw_staff_${suffix}`;
const password = 'StaffPassword123';
let facId, userId;
const medIds = Array.from({ length: 10 }, (_, i) => `med-pw4-${i}-${suffix}`);

async function main() {
  await connectDB();
  await Facility.deleteMany({ id: { $regex: '^fac-pw4-' } });
  await Inventory.deleteMany({ medicine_id: { $regex: '^med-pw4-' } });
  await Medicine.deleteMany({ id: { $regex: '^med-pw4-' } });

  const server = app.listen(0);
  const origin = `http://127.0.0.1:${server.address().port}`;
  const baseUrl = `${origin}/api/v1`;

  // Register staff facility
  const regRes = await (await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username,
      password,
      role: 'staff',
      facilityName: 'Phase 4 Staff Test Pharmacy',
      facilityAddress: 'Jayanagar, Bengaluru',
      facilityPhone: '+919845077777',
      opening_hours: { timezone: 'Asia/Kolkata', is_24x7: true },
      facilityLat: 12.93,
      facilityLng: 77.58
    })
  })).json();

  userId = regRes.user.id;
  facId = regRes.facilities[0].id;
  await Facility.updateOne({ id: facId }, { $set: { status: 'verified', verified_at: new Date() } });

  // Create 10 medicines & inventories with mix of stale, aging, low, fresh
  await Medicine.insertMany(medIds.map((id, i) => ({
    id,
    brand_name: `WorkspaceMed-${i}-${suffix}`,
    generic_name: `Generic-${i}`,
    composition: `Salt-${i} 500mg`,
    strength: '500mg',
    form: 'tablet',
    price: 20 + i
  })));

  const now = new Date();
  await Inventory.insertMany(medIds.map((mid, i) => {
    const ageHours = i < 4 ? 72 : i < 7 ? 30 : 2;
    const verifiedAt = new Date(now.getTime() - ageHours * 3600000);
    return {
      id: `inv-pw4-${i}-${suffix}`,
      facility_id: facId,
      medicine_id: mid,
      status: i === 8 ? 'low' : 'in_stock',
      quantity: i === 8 ? 10 : 40 + i,
      reserved_quantity: 0,
      unit_price: 20 + i,
      last_updated: verifiedAt,
      last_verified_at: verifiedAt,
      verification_method: 'manual'
    };
  }));

  // Create 1 active reservation for pickup lookup & dispense check
  const holdRes = await (await fetch(`${baseUrl}/reservations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      facility_id: facId,
      medicine_id: medIds[9],
      quantity: 2,
      nickname: 'PickupTester',
      idempotency_key: `pw4-hold-${suffix}`
    })
  })).json();
  const pickupCode = holdRes.reservation.code;

  const browser = await chromium.launch({ channel: 'msedge', headless: true });

  // Temporary CSVs for cross-facility rejection + physical verification import
  const badCsvPath = path.join(__dirname, `tmp-bad-${suffix}.csv`);
  const goodCsvPath = path.join(__dirname, `tmp-good-${suffix}.csv`);
  await fs.writeFile(badCsvPath, `Medicine Name,Quantity,Facility ID\nInvalidCross,10,other-fac-999\n`);
  await fs.writeFile(goodCsvPath, `Medicine Name,Quantity,Unit Price,Status\nWorkspaceMed-0-${suffix},55,22,in_stock\n`);

  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);

    await page.goto(`${origin}/staff`, { waitUntil: 'domcontentloaded' });
    await page.fill('#staff-login-user', username);
    await page.fill('#staff-login-pass', password);
    await page.click('button:has-text("Sign In to Facility Portal")');

    await page.waitForSelector('[data-testid="staff-priority-cards"]');
    await page.screenshot({ path: path.join(screenshotsDir, 'phase4-staff-dashboard-desktop.png'), fullPage: false });

    // Switch to Stock tab & update 10 records (5 "Verify unchanged", 5 edited) with Review confirmation
    await page.click('[data-testid="staff-tab-stock"]');
    for (let i = 0; i < 5; i++) {
      const row = page.locator(`[data-testid="workspace-row-${medIds[i]}"]`);
      await row.locator('button:has-text("Verify unchanged")').click();
    }
    for (let i = 5; i < 10; i++) {
      const row = page.locator(`[data-testid="workspace-row-${medIds[i]}"]`);
      await row.locator(`input[aria-label^="Quantity for"]`).fill(String(60 + i));
    }
    await page.click('[data-testid="submit-workspace-btn"]');
    await page.click('[data-testid="review-confirm-submit-btn"]');
    await page.waitForSelector('div[role="status"]:has-text("Verified and updated 10")');

    // Confirm all 10 rows now fresh in MongoDB
    const freshDocs = await Inventory.find({ facility_id: facId }).lean();
    assert.equal(freshDocs.length, 10);
    for (const d of freshDocs) {
      assert.ok(Date.now() - new Date(d.last_verified_at).getTime() < 60000);
    }

    // 2. Collect tab: Pickup Code Lookup & Dispense
    await page.click('[data-testid="staff-tab-collect"]');
    await page.fill('input[aria-label="6-digit pickup code"]', pickupCode);
    await page.click('button:has-text("Find Reservation")');
    await page.waitForSelector('[data-testid="lookup-hold-preview"]');
    await page.click('[data-testid="lookup-hold-preview"] button:has-text("Collect & Dispense")');
    await page.waitForSelector('div[role="status"]:has-text("Medicine collected successfully")');

    // 3. Import Validation: reject cross-facility row, then commit valid CSV with verification tick
    await page.click('button:has-text("Excel / CSV Import")');
    await page.setInputFiles('[data-testid="excel-file-input"]', badCsvPath);
    await page.waitForSelector('div[role="alert"]:has-text("Fix 1 invalid")');

    await page.setInputFiles('[data-testid="excel-file-input"]', goodCsvPath);
    await page.waitForSelector('[data-testid="physical-verify-checkbox"]');
    await page.check('[data-testid="physical-verify-checkbox"]');
    await page.click('button:has-text("Commit Import (1 Rows)")');
    await page.waitForSelector('h3:has-text("Spreadsheet Synchronized")');
    await page.click('button:has-text("Done")');

    // Mobile 360x800 screenshot + zero overflow
    await page.setViewportSize({ width: 360, height: 800 });
    const staffOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(staffOverflow, false, 'Staff portal should not horizontally overflow at 360px');
    await page.screenshot({ path: path.join(screenshotsDir, 'phase4-staff-dashboard-mobile.png'), fullPage: false });

    await ctx.close();
    console.log('✅ Phase 4 Staff Playwright verification passed (10-row batch, pickup lookup/dispense, cross-facility import reject + verified commit)!');
  } finally {
    await browser.close();
    await fs.unlink(badCsvPath).catch(() => {});
    await fs.unlink(goodCsvPath).catch(() => {});
    await Reservation.deleteMany({ facility_id: facId });
    await Inventory.deleteMany({ facility_id: facId });
    await Facility.deleteMany({ id: facId });
    await User.deleteMany({ id: userId });
    await Medicine.deleteMany({ id: { $in: medIds } });
    server.close();
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error('Phase 4 Playwright failed:', err);
  process.exit(1);
});

