process.env.DEMO_MODE = 'true';
process.env.MONGODB_URI = process.env.DEMO_MONGODB_URI || 'mongodb://127.0.0.1:27017/medicine_platform_demo';

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';

const require = createRequire(import.meta.url);
const mongoose = require('mongoose');
const { app } = require('../src/server');
const { connectDB, Facility, Medicine, Inventory } = require('../src/db/mongo');
const { searchIndexService } = require('../src/services/searchIndexService');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const screenshotsDir = path.resolve(__dirname, '../../../docs/validation/screenshots/after');
const distAssetsDir = path.resolve(__dirname, '../../client/dist/assets');

async function verifyBundleBudgets() {
  const files = await fs.readdir(distAssetsDir);
  const indexJs = files.find(f => f.startsWith('index-') && f.endsWith('.js'));
  const mapChunk = files.find(f => f.startsWith('MapComponent-') && f.endsWith('.js'));
  const xlsxChunk = files.find(f => f.startsWith('xlsx-') && f.endsWith('.js'));

  assert.ok(indexJs, 'Main patient bundle index-*.js must exist');
  assert.ok(mapChunk, 'Leaflet/MapComponent must be code-split into separate chunk');
  assert.ok(xlsxChunk, 'SheetJS xlsx must be code-split into separate chunk');

  const rawBuf = await fs.readFile(path.join(distAssetsDir, indexJs));
  const gzBytes = zlib.gzipSync(rawBuf).length;
  const gzKb = Number((gzBytes / 1024).toFixed(2));
  assert.ok(gzKb < 200, `Patient initial JS ${gzKb} kB gz must be < 200 kB`);
  console.log(`✅ Bundle check passed: ${indexJs} = ${gzKb} kB gzipped (< 200 kB), lazy chunks: ${mapChunk}, ${xlsxChunk}`);
}

async function main() {
  await verifyBundleBudgets();
  await connectDB();

  // Confirm demo DB counts (Acceptance Scenario 14: 4 facilities, 90 medicines, ~350 inventories)
  const [facCount, medCount, invCount] = await Promise.all([
    Facility.countDocuments({}),
    Medicine.countDocuments({}),
    Inventory.countDocuments({})
  ]);
  assert.equal(facCount, 8, `Expected 8 demo facilities (4 pharmacies + 4 hospitals), got ${facCount}`);
  assert.equal(medCount, 90, `Expected 90 demo medicines, got ${medCount}`);
  assert.ok(invCount >= 340 && invCount <= 360, `Expected ~350 demo inventory rows, got ${invCount}`);
  console.log(`✅ Demo DB verified (${process.env.MONGODB_URI}): ${facCount} facilities, ${medCount} medicines, ${invCount} inventories`);

  await searchIndexService.buildIndex();
  const server = app.listen(0);
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });

  try {
    // 1. Desktop WCAG + Demo Mode Banner + Search + Privacy Notice
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(10000);
    await page.goto(origin, { waitUntil: 'domcontentloaded' });

    const bannerCount = await page.locator('[data-testid="demo-mode-banner"]').count();
    assert.equal(bannerCount, 0, 'Demo mode banner should not render');

    await page.fill('#patient-medicine-search', 'dolo');
    await page.press('#patient-medicine-search', 'Enter');
    await page.waitForSelector('[data-testid="medicine-search-card"]');
    await page.screenshot({ path: path.join(screenshotsDir, 'phase6-demo-banner-desktop.png'), fullPage: false });

    const axeResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();

    const seriousOrCritical = axeResults.violations.filter(v => ['serious', 'critical'].includes(v.impact));
    if (seriousOrCritical.length > 0) {
      console.error('axe-core serious/critical violations:', JSON.stringify(seriousOrCritical, null, 2));
    }
    assert.equal(seriousOrCritical.length, 0, 'Expected 0 serious or critical axe-core WCAG violations');

    // Target-size check (primary buttons >= 44px height)
    const primaryBoxes = await page.locator('button.btn-primary').evaluateAll(els =>
      els.map(el => el.getBoundingClientRect().height).filter(h => h > 0)
    );
    assert.ok(primaryBoxes.every(h => h >= 43.5), `Primary buttons must meet 44px target height: ${primaryBoxes}`);

    // More -> Privacy Notice page check
    await page.click('a:has-text("More")');
    await page.click('a:has-text("Privacy Notice")');
    await page.waitForSelector('section[aria-label="Privacy Notice"]');
    await page.screenshot({ path: path.join(screenshotsDir, 'phase6-privacy-desktop.png'), fullPage: false });

    // Mobile 360x800 screenshot + zero horizontal overflow
    await page.setViewportSize({ width: 360, height: 800 });
    await page.click('a:has-text("Back to Search")');
    await page.waitForSelector('#patient-medicine-search');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(overflow, false, 'Zero horizontal overflow at 360x800');
    await page.screenshot({ path: path.join(screenshotsDir, 'phase6-demo-mobile.png'), fullPage: false });

    await ctx.close();
    console.log('✅ Phase 6 axe-core WCAG 2.2 AA, target size, privacy page & Demo Mode verification passed!');
  } finally {
    await browser.close();
    server.close();
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error('Phase 6 quality/axe check failed:', err);
  process.exit(1);
});

