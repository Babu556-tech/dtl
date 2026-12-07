process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/medicine_platform_test';

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const { app } = require('../src/server');
const { connectDB, Facility, Medicine, Inventory, SearchEvent } = require('../src/db/mongo');
const { searchIndexService } = require('../src/services/searchIndexService');
const { isExactGenericEquivalent, computePricePerUnit } = require('../src/domain/compositionMatcher');

let server;
let baseUrl;
const suffix = Date.now().toString(36);

const facFreshId = `fac-s2-fresh-${suffix}`;
const facGenericId = `fac-s2-gen-${suffix}`;
const facStaleId = `fac-s2-stale-${suffix}`;

const medDolo650Id = `med-s2-dolo650-${suffix}`;
const medPara650Id = `med-s2-para650-${suffix}`;
const medPara500Id = `med-s2-para500-${suffix}`;
const medParaSyrupId = `med-s2-parasyrup-${suffix}`;
const medAugmentinId = `med-s2-aug-${suffix}`;
const medFdcGenId = `med-s2-fdcgen-${suffix}`;
const medAmoxOnlyId = `med-s2-amox500-${suffix}`;

test.before(async () => {
  await connectDB();
  server = app.listen(0);
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;

  const now = new Date();
  await Facility.create([
    {
      id: facFreshId,
      name: 'Fresh Care Pharmacy',
      type: 'private_pharmacy',
      address: 'Jayanagar, Bengaluru',
      latitude: 12.93,
      longitude: 77.58,
      location: { type: 'Point', coordinates: [77.58, 12.93] },
      phone: '+919800011111',
      opening_hours: { timezone: 'Asia/Kolkata', is_24x7: true },
      status: 'verified',
      reliability_score: 94
    },
    {
      id: facGenericId,
      name: 'Jan Aushadhi Search Hub',
      type: 'jan_aushadhi',
      address: 'BTM, Bengaluru',
      latitude: 12.91,
      longitude: 77.61,
      location: { type: 'Point', coordinates: [77.61, 12.91] },
      phone: '+919800022222',
      opening_hours: { timezone: 'Asia/Kolkata', is_24x7: true },
      status: 'verified',
      reliability_score: 96
    },
    {
      id: facStaleId,
      name: 'Closer Stale Chemist',
      type: 'private_pharmacy',
      address: 'Near User, Bengaluru',
      latitude: 12.9301,
      longitude: 77.5801,
      location: { type: 'Point', coordinates: [77.5801, 12.9301] },
      phone: '+919800033333',
      opening_hours: { timezone: 'Asia/Kolkata', is_24x7: true },
      status: 'verified',
      reliability_score: 99
    }
  ]);

  await Medicine.create([
    {
      id: medDolo650Id,
      brand_name: `Dolo 650 ${suffix}`,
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
      id: medPara650Id,
      brand_name: `Jan Aushadhi Paracetamol 650 ${suffix}`,
      generic_name: 'Paracetamol',
      composition: 'Paracetamol 650mg',
      strength: '650mg',
      form: 'tablet',
      is_generic: true,
      pack_size: '10 tablets',
      price: 10
    },
    {
      id: medPara500Id,
      brand_name: `Calpol 500 ${suffix}`,
      generic_name: 'Paracetamol',
      composition: 'Paracetamol 500mg',
      strength: '500mg',
      form: 'tablet',
      is_generic: false,
      pack_size: '15 tablets',
      price: 18
    },
    {
      id: medParaSyrupId,
      brand_name: `Paracetamol Oral Suspension ${suffix}`,
      generic_name: 'Paracetamol',
      composition: 'Paracetamol 125mg/5ml',
      strength: '125mg/5ml',
      form: 'syrup',
      is_generic: false,
      pack_size: '60 ml',
      price: 38
    },
    {
      id: medAugmentinId,
      brand_name: `Augmentin 625 Duo ${suffix}`,
      generic_name: 'Amoxicillin + Clavulanic Acid',
      composition: 'Amoxicillin 500mg + Clavulanic Acid 125mg',
      strength: '500mg+125mg',
      form: 'tablet',
      is_generic: false,
      requires_prescription: true,
      pack_size: '10 tablets',
      price: 200
    },
    {
      id: medFdcGenId,
      brand_name: `Jan Aushadhi Co-Amoxiclav 625 ${suffix}`,
      generic_name: 'Amoxicillin + Clavulanic Acid',
      composition: 'Clavulanic Acid 125mg + Amoxicillin 500mg',
      strength: '500mg+125mg',
      form: 'tablet',
      is_generic: true,
      requires_prescription: true,
      pack_size: '10 tablets',
      price: 55
    },
    {
      id: medAmoxOnlyId,
      brand_name: `Mox 500 ${suffix}`,
      generic_name: 'Amoxicillin',
      composition: 'Amoxicillin 500mg',
      strength: '500mg',
      form: 'tablet',
      is_generic: false,
      requires_prescription: true,
      pack_size: '10 tablets',
      price: 90
    }
  ]);

  const staleAt = new Date(now.getTime() - 72 * 3600000);
  await Inventory.create([
    {
      id: `inv-s2-1-${suffix}`,
      facility_id: facFreshId,
      medicine_id: medDolo650Id,
      status: 'in_stock',
      quantity: 40,
      reserved_quantity: 0,
      unit_price: 30,
      last_updated: now,
      last_verified_at: new Date(now.getTime() - 3600000)
    },
    {
      id: `inv-s2-2-${suffix}`,
      facility_id: facGenericId,
      medicine_id: medPara650Id,
      status: 'in_stock',
      quantity: 100,
      reserved_quantity: 0,
      unit_price: 10,
      last_updated: now,
      last_verified_at: now
    },
    {
      id: `inv-s2-3-${suffix}`,
      facility_id: facStaleId,
      medicine_id: medDolo650Id,
      status: 'in_stock',
      quantity: 50,
      reserved_quantity: 0,
      unit_price: 28,
      last_updated: staleAt,
      last_verified_at: staleAt
    },
    {
      id: `inv-s2-4-${suffix}`,
      facility_id: facFreshId,
      medicine_id: medAugmentinId,
      status: 'out_of_stock',
      quantity: 0,
      reserved_quantity: 0,
      unit_price: 200,
      last_updated: now,
      last_verified_at: now
    },
    {
      id: `inv-s2-5-${suffix}`,
      facility_id: facGenericId,
      medicine_id: medFdcGenId,
      status: 'in_stock',
      quantity: 35,
      reserved_quantity: 0,
      unit_price: 55,
      last_updated: now,
      last_verified_at: now
    },
    {
      id: `inv-s2-6-${suffix}`,
      facility_id: facGenericId,
      medicine_id: medAmoxOnlyId,
      status: 'in_stock',
      quantity: 60,
      reserved_quantity: 0,
      unit_price: 90,
      last_updated: now,
      last_verified_at: now
    }
  ]);

  await searchIndexService.buildIndex();
});

test.after(async () => {
  await Inventory.deleteMany({ facility_id: { $in: [facFreshId, facGenericId, facStaleId] } });
  await Facility.deleteMany({ id: { $in: [facFreshId, facGenericId, facStaleId] } });
  await Medicine.deleteMany({
    id: { $in: [medDolo650Id, medPara650Id, medPara500Id, medParaSyrupId, medAugmentinId, medFdcGenId, medAmoxOnlyId] }
  });
  await SearchEvent.deleteMany({ normalized_query: { $in: ['xyzqwerty999', 'fever', 'ಜ್ವರ', 'dolo 650', 'paraceta', 'dolo650'] } });
  if (server) server.close();
  await mongoose.disconnect();
});

test('dolo 650, paraceta, and dolo650 return matched medicines, match_reason, and strength_options without merging strengths', async () => {
  for (const q of ['dolo 650', 'paraceta', 'dolo650']) {
    const res = await fetch(`${baseUrl}/search/medicines?q=${encodeURIComponent(q)}&lat=12.93&lng=77.58`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok(body.results.length > 0, `Expected results for query "${q}"`);
    assert.ok(body.meta.strength_options.length >= 1);
    assert.ok(body.results[0].match_reason);
    assert.equal(body.results[0].composite_score, undefined);
  }

  // Paracetamol query returns distinct 650mg tablet, 500mg tablet, and 125mg/5ml syrup
  const paraRes = await (await fetch(`${baseUrl}/search/medicines?q=paraceta`)).json();
  const strengths = new Set(paraRes.meta.strength_options.map(o => `${o.strength}|${o.form}`));
  assert.ok(strengths.has('650mg|tablet'));
  assert.ok(strengths.has('500mg|tablet'));
  assert.ok(strengths.has('125mg/5ml|syrup'));
});

test('symptom query opens Ask your pharmacist category screen without product mapping and logs unmet intent', async () => {
  for (const sym of ['fever', 'ಜ್ವರ']) {
    const res = await fetch(`${baseUrl}/search/medicines?q=${encodeURIComponent(sym)}&lang=${sym === 'fever' ? 'en' : 'kn'}`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.results.length, 0);
    assert.equal(body.meta.is_symptom_intent, true);
    assert.equal(body.symptom_category.heading, 'Ask your pharmacist');
  }
  await new Promise(r => setTimeout(r, 30));
  const logged = await SearchEvent.findOne({ normalized_query: 'fever', is_symptom_intent: true }).lean();
  assert.ok(logged);
});

test('nonsense query shows strict no-results payload with no fabricated items', async () => {
  const res = await fetch(`${baseUrl}/search/medicines?q=xyzqwerty999`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.results.length, 0);
  assert.equal(body.no_results.not_in_catalog, true);
  assert.ok(Array.isArray(body.no_results.categories));
});

test('generic alternatives match strictly on composition set + strength + form (FDC requires all ingredients)', async () => {
  // Composition unit check: 650mg matches 650mg, NOT 500mg, NOT syrup
  assert.equal(
    isExactGenericEquivalent(
      { composition: 'Paracetamol 650mg', strength: '650mg', form: 'tablet' },
      { composition: 'Paracetamol 650mg', strength: '650mg', form: 'tablet' }
    ),
    true
  );
  assert.equal(
    isExactGenericEquivalent(
      { composition: 'Paracetamol 650mg', strength: '650mg', form: 'tablet' },
      { composition: 'Paracetamol 500mg', strength: '500mg', form: 'tablet' }
    ),
    false
  );
  assert.equal(
    isExactGenericEquivalent(
      { composition: 'Paracetamol 650mg', strength: '650mg', form: 'tablet' },
      { composition: 'Paracetamol 650mg', strength: '650mg', form: 'syrup' }
    ),
    false
  );
  assert.equal(computePricePerUnit(30, '15 tablets'), 2);

  // API check for FDC Augmentin 625
  const altRes = await fetch(`${baseUrl}/medicines/${medAugmentinId}/alternatives?lat=12.93&lng=77.58`);
  assert.equal(altRes.status, 200);
  const altBody = await altRes.json();
  assert.equal(altBody.pharmacist_note, 'Same composition, strength and form. Confirm any substitution with your pharmacist or prescriber.');
  const subIds = altBody.generic_substitutes.map(s => s.medicine_id);
  assert.ok(subIds.includes(medFdcGenId), 'Co-Amoxiclav FDC generic should appear');
  assert.equal(subIds.includes(medAmoxOnlyId), false, 'Single-ingredient Amoxicillin must NOT match FDC');
  assert.ok(altBody.generic_substitutes.every(s => typeof s.price_per_unit === 'number'));
});

test('two-stage sort supports freshest/nearest/cheapest while enforcing stale-data guardrail', async () => {
  const nearestRes = await (await fetch(`${baseUrl}/search/medicines?medicine_id=${medDolo650Id}&sort=nearest&lat=12.93&lng=77.58`)).json();
  const staleIdx = nearestRes.results.findIndex(r => r.facility?.id === facStaleId);
  const freshIdx = nearestRes.results.findIndex(r => r.facility?.id === facFreshId);
  assert.ok(freshIdx !== -1 && staleIdx !== -1);
  assert.ok(freshIdx < staleIdx, 'Even when stale store is closer, fresh stock must rank above stale stock');

  const cheapestRes = await (await fetch(`${baseUrl}/search/medicines?q=dolo%20650&sort=cheapest&lat=12.93&lng=77.58`)).json();
  const janIdx = cheapestRes.results.findIndex(r => r.facility?.id === facGenericId);
  const retailFreshIdx = cheapestRes.results.findIndex(r => r.facility?.id === facFreshId);
  assert.ok(janIdx < retailFreshIdx, 'Cheapest Jan Aushadhi ₹10 must sort before retail ₹30');
});

test('facilities/nearby falls back to all verified facilities sorted by distance when outside radius', async () => {
  const farRes = await fetch(`${baseUrl}/facilities/nearby?lat=13.6&lng=78.4&radius=25`);
  assert.equal(farRes.status, 200);
  const farBody = await farRes.json();
  assert.ok(farBody.facilities.length > 0, 'Verified facilities list must never disappear outside 25km radius');
  assert.equal(farBody.outside_radius, true);
});

