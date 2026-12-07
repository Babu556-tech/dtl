process.env.MONGODB_URI = process.env.DEMO_MONGODB_URI || 'mongodb://127.0.0.1:27017/medicine_platform_demo';

import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';

const require = createRequire(import.meta.url);
const mongoose = require('mongoose');
const { app } = require('../src/server');
const { connectDB, DiagnosticAppointment } = require('../src/db/mongo');
const { seedDemo } = require('../src/db/demo-seed');

async function main() {
  await seedDemo({ disconnect: false });
  await connectDB();

  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });

  try {
    // 1. Voice Search Audio Tests (Unsupported + Supported/Denied/Empty/Success/Stop)
    const audioCtx = await browser.newContext({ viewport: { width: 375, height: 812 } });
    const page = await audioCtx.newPage();
    page.on('pageerror', (e) => {
      throw new Error(`Page error: ${e.message}`);
    });

    // 1a. Unsupported browser: no fake mic button, fallback note visible, text search works
    await page.addInitScript(() => {
      delete window.SpeechRecognition;
      delete window.webkitSpeechRecognition;
    });
    await page.goto(origin, { waitUntil: 'networkidle' });
    assert.equal(await page.locator('[data-testid="voice-search-btn"]').count(), 0, 'Mic button must stay hidden when SpeechRecognition is unsupported');
    await page.waitForSelector('[data-testid="voice-unsupported-note"]');
    await page.fill('#patient-medicine-search', 'paracetamol');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await page.waitForSelector('[data-testid="medicine-search-card"]');

    // 1b. Supported browser: permission denied, empty speech, valid speech, start/stop toggle
    const audioCtx2 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const p2 = await audioCtx2.newPage();
    await p2.addInitScript(() => {
      window.__speechMode = 'deny';
      window.SpeechRecognition = class MockRec {
        start() {
          this.onstart?.();
          if (window.__speechMode === 'deny') {
            this.onerror?.({ error: 'not-allowed' });
          } else if (window.__speechMode === 'empty') {
            this.onresult?.({ results: [[{ transcript: '   ' }]] });
          } else if (window.__speechMode === 'ok') {
            this.onresult?.({ results: [[{ transcript: 'Dolo 650' }]] });
          }
          // 'hang' stays listening until stop() is called
        }
        stop() {
          this.onend?.();
        }
        abort() {
          this.onend?.();
        }
      };
    });
    await p2.goto(origin, { waitUntil: 'networkidle' });
    await p2.click('[data-testid="voice-search-btn"]');
    await p2.waitForSelector('[data-testid="voice-error-banner"]');

    await p2.evaluate(() => { window.__speechMode = 'empty'; });
    await p2.click('[data-testid="voice-search-btn"]');
    await p2.waitForSelector('[data-testid="voice-error-banner"]');

    await p2.evaluate(() => { window.__speechMode = 'hang'; });
    await p2.click('[data-testid="voice-search-btn"]');
    await p2.waitForSelector('[data-testid="voice-listening-status"]');
    await p2.click('[data-testid="voice-search-btn"]'); // stop cleanly
    assert.equal(await p2.locator('[data-testid="voice-listening-status"]').count(), 0);

    await p2.evaluate(() => { window.__speechMode = 'ok'; });
    await p2.click('[data-testid="voice-search-btn"]');
    await p2.waitForSelector('[data-testid="voice-confirm-banner"]');
    assert.equal(await p2.inputValue('#patient-medicine-search'), 'Dolo 650');

    // 2. Diagnostic Services Patient Flow + Axe WCAG Check at 360x800
    await p2.setViewportSize({ width: 360, height: 800 });
    await p2.goto(`${origin}/services`, { waitUntil: 'networkidle' });
    const cardsAll = await p2.locator('[data-testid="diagnostic-service-card"]').count();
    assert.equal(cardsAll, 14, 'All 14 curated diagnostic services must render');

    const axeServices = await new AxeBuilder({ page: p2 }).analyze();
    assert.equal(axeServices.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious').length, 0);

    await p2.fill('#diagnostic-service-search', 'CBC');
    await p2.waitForTimeout(250);
    await p2.click('[data-testid="view-service-srv-cbc"]');
    await p2.waitForSelector('text=Information provided here is for general understanding');
    await p2.locator('details summary').first().click();
    await p2.waitForSelector('text=What does it measure?');

    const axeCbc = await new AxeBuilder({ page: p2 }).analyze();
    assert.equal(axeCbc.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious').length, 0);

    // Search MRI -> Compare -> Request Appointment -> Cancel
    await p2.goto(`${origin}/services`, { waitUntil: 'networkidle' });
    await p2.getByRole('button', { name: 'Imaging' }).click();
    await p2.click('[data-testid="view-service-srv-mri-scan"]');
    await p2.waitForSelector('[data-testid="service-facility-card"]');

    await p2.getByRole('button', { name: /^Compare$/ }).first().click();
    await p2.getByRole('button', { name: /^Compare$/ }).first().click();
    await p2.getByRole('button', { name: /Compare Facilities/i }).click();
    await p2.waitForSelector('[data-testid="service-compare-panel"]');

    await p2.click('[data-testid="request-appt-F4"]');
    await p2.fill('input[placeholder="Patient name"]', 'Kavya');
    await p2.fill('input[placeholder="Phone number"]', '+91-9880011223');
    await p2.getByRole('button', { name: 'Submit Request' }).click();
    await p2.waitForSelector('[data-testid="diagnostic-appointment-confirmation"]');
    await p2.getByRole('button', { name: 'Cancel request' }).click();
    await p2.waitForSelector('text=CANCELLED');

    // 3. Hospital Login (/hospital) -> Remove service -> Re-add service
    await p2.setViewportSize({ width: 1280, height: 800 });
    await p2.goto(`${origin}/hospital`, { waitUntil: 'networkidle' });
    await p2.click('[data-testid="portal-mode-hospital"]');
    await p2.getByRole('button', { name: /Victoria Hospital/i }).click();
    await p2.fill('#staff-login-pass', process.env.DEMO_PASSWORD || 'Swasthya@Demo26');
    await p2.click('button:has-text("Sign In to Facility Portal")');
    await p2.waitForSelector('[data-testid="staff-diagnostics-panel"]');
    await p2.waitForSelector('[data-testid="remove-service-srv-xray"]');
    await p2.click('[data-testid="remove-service-srv-xray"]');
    await p2.waitForSelector('text=Removed X-Ray from facility services');
    await p2.selectOption('[data-testid="staff-diagnostics-panel"] form select >> nth=0', 'srv-xray');
    await p2.getByRole('button', { name: 'Add Service' }).click();
    await p2.waitForSelector('[data-testid="remove-service-srv-xray"]');

    console.log('✅ E2E Diagnostic Services, Hospital Add/Remove, Audio/Voice Search & Axe checks PASSED!');
  } finally {
    await DiagnosticAppointment.deleteMany({ patient_name: 'Kavya' });
    await browser.close();
    await new Promise((r) => server.close(r));
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error('❌ E2E Services & Audio failed:', err);
  process.exit(1);
});

