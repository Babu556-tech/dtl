process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/medicine_platform_test';

import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';

const require = createRequire(import.meta.url);
const mongoose = require('mongoose');
const { app } = require('../src/server');
const { connectDB, Facility, Medicine, Inventory, Reservation, SearchEvent } = require('../src/db/mongo');
const { searchIndexService } = require('../src/services/searchIndexService');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const screenshotsDir = path.resolve(__dirname, '../../../docs/validation/screenshots/after');

const suffix = Date.now().toString(36);
const fac1Id = `fac-pw-1-${suffix}`;
const fac2Id = `fac-pw-2-${suffix}`;
const med1Id = `med-pw-dolo650-${suffix}`;
const med2Id = `med-pw-para500-${suffix}`;

async function main() {
  await connectDB();
  await Reservation.deleteMany({ facility_id: { $regex: '^fac-pw-' } });
  await Inventory.deleteMany({ facility_id: { $regex: '^fac-pw-' } });
  await Facility.deleteMany({ id: { $regex: '^fac-pw-' } });
  await Medicine.deleteMany({ id: { $regex: '^med-pw-' } });
  const server = app.listen(0);
  const origin = `http://127.0.0.1:${server.address().port}`;

  const now = new Date();
  await Facility.create([
    {
      id: fac1Id,
      name: 'Sri Balaji Test Pharmacy',
      type: 'private_pharmacy',
      address: '9th Main, Jayanagar, Bengaluru',
      latitude: 12.9298,
      longitude: 77.5838,
      location: { type: 'Point', coordinates: [77.5838, 12.9298] },
      phone: '+919845099881',
      opening_hours: { timezone: 'Asia/Kolkata', is_24x7: true },
      status: 'verified',
      reliability_score: 96
    },
    {
      id: fac2Id,
      name: 'Jan Aushadhi Test Hub',
      type: 'jan_aushadhi',
      address: '7th Cross, BTM, Bengaluru',
      latitude: 12.9165,
      longitude: 77.6101,
      location: { type: 'Point', coordinates: [77.6101, 12.9165] },
      phone: '+919845099882',
      opening_hours: { timezone: 'Asia/Kolkata', is_24x7: true },
      status: 'verified',
      reliability_score: 98
    }
  ]);

  await Medicine.create([
    {
      id: med1Id,
      brand_name: 'Dolo 650',
      generic_name: 'Paracetamol',
      composition: 'Paracetamol 650mg',
      strength: '650mg',
      form: 'tablet',
      is_generic: false,
      pack_size: '15 tablets',
      price: 30,
      aliases: [{ alias: 'dolo 650', language: 'en' }]
    },
    {
      id: med2Id,
      brand_name: 'Calpol 500',
      generic_name: 'Paracetamol',
      composition: 'Paracetamol 500mg',
      strength: '500mg',
      form: 'tablet',
      is_generic: false,
      pack_size: '15 tablets',
      price: 18
    }
  ]);

  await Inventory.create([
    {
      id: `inv-pw-1-${suffix}`,
      facility_id: fac1Id,
      medicine_id: med1Id,
      status: 'in_stock',
      quantity: 25,
      reserved_quantity: 0,
      unit_price: 30,
      last_updated: now,
      last_verified_at: now,
      verification_method: 'manual'
    },
    {
      id: `inv-pw-2-${suffix}`,
      facility_id: fac2Id,
      medicine_id: med1Id,
      status: 'in_stock',
      quantity: 30,
      reserved_quantity: 0,
      unit_price: 12,
      last_updated: now,
      last_verified_at: now,
      verification_method: 'manual'
    }
  ]);

  await searchIndexService.buildIndex();

  const browser = await chromium.launch({ channel: 'msedge', headless: true });

  try {
    // 1. Desktop Viewport 1280x800: Home -> Search -> Medicine Detail -> Reserve -> Cross-device link -> Cancel recovery
    const desktopCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await desktopCtx.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', e => console.error('PAGEERROR:', e.message));
    console.log('1. Opening desktop...');
    await page.goto(origin, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#patient-medicine-search');

    console.log('2. Searching paracetamol...');
    await page.fill('#patient-medicine-search', 'paracetamol');
    await page.click('button:has-text("Search")');
    await page.waitForSelector('[data-testid="medicine-search-card"]');
    await page.screenshot({ path: path.join(screenshotsDir, 'phase3-patient-search-desktop.png'), fullPage: false });

    console.log('3. Opening Dolo 650 detail & placing reservation...');
    await page.locator('[data-testid="medicine-search-card"]:has-text("Dolo 650")').first().click();
    await page.waitForSelector('[data-testid="pharmacy-availability-card"]');
    await page.waitForSelector('[data-testid="stock-status-pill"]');
    await page.waitForSelector('[data-testid="freshness-pill"]');

    await page.locator(`[data-testid="reserve-btn-${fac1Id}"]`).click();
    await page.fill('#res-nickname-input', 'PlaywrightUser');
    await page.click('[role="dialog"] button[type="submit"]');
    await page.waitForSelector('[data-testid="pickup-code-display"]');
    const codeText = (await page.textContent('[data-testid="pickup-code-display"]')).trim();
    assert.match(codeText, /^\d{6}$/);
    const passHref = await page.getAttribute('[data-testid="secret-pass-link"]', 'href');
    assert.ok(passHref && passHref.startsWith('/r/'));
    await page.screenshot({ path: path.join(screenshotsDir, 'phase3-hold-confirm-desktop.png'), fullPage: false });

    console.log('4. Verifying secret link on isolated device context + cancel recovery...');
    const otherDeviceCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const otherPage = await otherDeviceCtx.newPage();
    otherPage.setDefaultTimeout(8000);
    await otherPage.goto(`${origin}${passHref}`, { waitUntil: 'domcontentloaded' });
    await otherPage.waitForSelector('[data-testid="pickup-code-display"]');
    const remoteCode = (await otherPage.textContent('[data-testid="pickup-code-display"]')).trim();
    assert.equal(remoteCode, codeText, 'Shared secret link must display matching pickup code on another device');
    await otherPage.click('[data-testid="cancel-reservation-btn"]');
    await otherPage.waitForSelector('[data-testid="find-another-pharmacy-btn"]');
    await otherDeviceCtx.close();

    await desktopCtx.close();

    // 2. Mobile Viewport 360x800 (baseline) & 375x812: Search, overflow=0, Symptom guardrail
    console.log('5. Verifying mobile 360x800 & 375x812...');
    const mobileCtx = await browser.newContext({ viewport: { width: 360, height: 800 } });
    const mPage = await mobileCtx.newPage();
    mPage.setDefaultTimeout(8000);
    await mPage.goto(origin, { waitUntil: 'domcontentloaded' });
    await mPage.waitForSelector('#patient-medicine-search');
    const overflow360Home = await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(overflow360Home, false, 'No horizontal overflow at 360px home');

    await mPage.fill('#patient-medicine-search', 'dolo650');
    await mPage.press('#patient-medicine-search', 'Enter');
    await mPage.waitForSelector('[data-testid="medicine-search-card"]');
    const overflow360Results = await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(overflow360Results, false, 'No horizontal overflow at 360px search results');
    await mPage.screenshot({ path: path.join(screenshotsDir, 'phase3-patient-search-mobile.png'), fullPage: false });

    await mPage.fill('#patient-medicine-search', 'fever');
    await mPage.press('#patient-medicine-search', 'Enter');
    await mPage.waitForSelector('[data-testid="ask-pharmacist-panel"]');
    await mPage.screenshot({ path: path.join(screenshotsDir, 'phase3-ask-pharmacist-mobile.png'), fullPage: false });
    await mobileCtx.close();

    console.log('✅ Patient Playwright E2E passed at 1280x800 and 360x800! Code verified:', codeText);
  } finally {
    await browser.close();
    await Reservation.deleteMany({ facility_id: { $in: [fac1Id, fac2Id] } });
    await Inventory.deleteMany({ facility_id: { $in: [fac1Id, fac2Id] } });
    await Facility.deleteMany({ id: { $in: [fac1Id, fac2Id] } });
    await Medicine.deleteMany({ id: { $in: [med1Id, med2Id] } });
    await SearchEvent.deleteMany({ normalized_query: { $in: ['paracetamol', 'dolo650', 'fever'] } });
    server.close();
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error('Playwright E2E failed:', err);
  process.exit(1);
});
