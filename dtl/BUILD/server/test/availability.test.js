process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/medicine_platform_test';

const test = require('node:test');
const assert = require('node:assert/strict');

const { evaluateAvailability, calculateFreshness } = require('../src/domain/availability');
const { evaluateOpeningHours, validateOpeningHoursInput } = require('../src/domain/openingHours');

const open24Facility = {
  id: 'fac-24x7',
  status: 'verified',
  opening_hours: { timezone: 'Asia/Kolkata', is_24x7: true }
};

// Fixed reference time: Monday 2026-12-07 14:00:00 IST (08:30:00 UTC)
const monday2pmIST = new Date('2026-12-07T08:30:00.000Z');
// Monday 2026-12-07 20:20:00 IST (40 mins before 21:00 closing)
const mondayClosingSoonIST = new Date('2026-12-07T14:50:00.000Z');
// Monday 2026-12-07 22:00:00 IST (closed)
const mondayClosedIST = new Date('2026-12-07T16:30:00.000Z');

const regularFacility = {
  id: 'fac-reg',
  status: 'verified',
  opening_hours: {
    timezone: 'Asia/Kolkata',
    is_24x7: false,
    mon: { open: '09:00', close: '21:00', closed: false },
    tue: { open: '09:00', close: '21:00', closed: false },
    wed: { open: '09:00', close: '21:00', closed: false },
    thu: { open: '09:00', close: '21:00', closed: false },
    fri: { open: '09:00', close: '21:00', closed: false },
    sat: { open: '09:00', close: '21:00', closed: false },
    sun: { open: '10:00', close: '14:00', closed: false }
  }
};

test('unverified facility always returns unknown', () => {
  const res = evaluateAvailability({
    inventory: { status: 'in_stock', quantity: 20, reserved_quantity: 0, last_verified_at: monday2pmIST },
    facility: { ...open24Facility, status: 'pending' },
    requestedQuantity: 1,
    now: monday2pmIST
  });
  assert.equal(res.state, 'unknown');
  assert.equal(res.reasonCode, 'FACILITY_UNVERIFIED');
});

test('missing inventory row returns unknown, never out_of_stock', () => {
  const res = evaluateAvailability({
    inventory: null,
    facility: open24Facility,
    requestedQuantity: 1,
    now: monday2pmIST
  });
  assert.equal(res.state, 'unknown');
  assert.equal(res.freshness, 'unknown');
  assert.equal(res.reasonCode, 'NO_INVENTORY_RECORD');
});

test('freshness strictly reads last_verified_at and ignores last_updated', () => {
  const invWithoutVerifiedAt = {
    status: 'in_stock',
    quantity: 10,
    reserved_quantity: 0,
    last_updated: monday2pmIST,
    last_verified_at: null
  };
  const res = evaluateAvailability({
    inventory: invWithoutVerifiedAt,
    facility: open24Facility,
    requestedQuantity: 1,
    now: monday2pmIST
  });
  assert.equal(res.freshness, 'unknown');
  assert.equal(res.state, 'needs_confirmation');
  assert.equal(res.reasonCode, 'UNVERIFIED_FRESHNESS');
});

test('inconsistent inventory (reserved > quantity or negative) returns needs_confirmation', () => {
  const resOverReserved = evaluateAvailability({
    inventory: { status: 'in_stock', quantity: 3, reserved_quantity: 5, last_verified_at: monday2pmIST },
    facility: open24Facility,
    requestedQuantity: 1,
    now: monday2pmIST
  });
  assert.equal(resOverReserved.state, 'needs_confirmation');
  assert.equal(resOverReserved.reasonCode, 'INCONSISTENT_STOCK');

  const resNegative = evaluateAvailability({
    inventory: { status: 'in_stock', quantity: -2, reserved_quantity: 0, last_verified_at: monday2pmIST },
    facility: open24Facility,
    requestedQuantity: 1,
    now: monday2pmIST
  });
  assert.equal(resNegative.state, 'needs_confirmation');
  assert.equal(resNegative.reasonCode, 'INCONSISTENT_STOCK');
});

test('zero available or out_of_stock returns out_of_stock', () => {
  const resZero = evaluateAvailability({
    inventory: { status: 'in_stock', quantity: 2, reserved_quantity: 2, last_verified_at: monday2pmIST },
    facility: open24Facility,
    requestedQuantity: 1,
    now: monday2pmIST
  });
  assert.equal(resZero.state, 'out_of_stock');
  assert.equal(resZero.availableQuantity, 0);
});

test('aging (24-48h) and stale (>48h) stock return needs_confirmation and are not reservable', () => {
  const agingTime = new Date(monday2pmIST.getTime() - 30 * 3600000);
  const agingRes = evaluateAvailability({
    inventory: { status: 'in_stock', quantity: 20, reserved_quantity: 0, last_verified_at: agingTime },
    facility: open24Facility,
    requestedQuantity: 1,
    now: monday2pmIST
  });
  assert.equal(agingRes.freshness, 'aging');
  assert.equal(agingRes.state, 'needs_confirmation');
  assert.equal(agingRes.reasonCode, 'AGING_STOCK');

  const staleTime = new Date(monday2pmIST.getTime() - 60 * 3600000);
  const staleRes = evaluateAvailability({
    inventory: { status: 'in_stock', quantity: 20, reserved_quantity: 0, last_verified_at: staleTime },
    facility: open24Facility,
    requestedQuantity: 1,
    now: monday2pmIST
  });
  assert.equal(staleRes.freshness, 'stale');
  assert.equal(staleRes.state, 'needs_confirmation');
  assert.equal(staleRes.reasonCode, 'STALE_STOCK');
});

test('opening_hours enforces PHARMACY_CLOSED and CLOSING_SOON (<60m) in Asia/Kolkata', () => {
  const closedEval = evaluateAvailability({
    inventory: { status: 'in_stock', quantity: 20, reserved_quantity: 0, last_verified_at: mondayClosedIST },
    facility: regularFacility,
    requestedQuantity: 1,
    now: mondayClosedIST
  });
  assert.equal(closedEval.isOpen, false);
  assert.equal(closedEval.state, 'needs_confirmation');
  assert.equal(closedEval.reasonCode, 'PHARMACY_CLOSED');

  const closingSoonEval = evaluateAvailability({
    inventory: { status: 'in_stock', quantity: 20, reserved_quantity: 0, last_verified_at: mondayClosingSoonIST },
    facility: regularFacility,
    requestedQuantity: 1,
    now: mondayClosingSoonIST
  });
  assert.equal(closingSoonEval.isOpen, true);
  assert.equal(closingSoonEval.state, 'needs_confirmation');
  assert.equal(closingSoonEval.reasonCode, 'CLOSING_SOON');
});

test('fresh open stock with sufficient units is reservable and opening_hours validates cleanly', () => {
  const ok = evaluateAvailability({
    inventory: { status: 'in_stock', quantity: 10, reserved_quantity: 3, last_verified_at: new Date(monday2pmIST.getTime() - 2 * 3600000) },
    facility: regularFacility,
    requestedQuantity: 2,
    now: monday2pmIST
  });
  assert.equal(ok.state, 'reservable');
  assert.equal(ok.freshness, 'fresh');
  assert.equal(ok.availableQuantity, 7);
  assert.equal(ok.isOpen, true);

  const hoursCheck = evaluateOpeningHours(regularFacility, monday2pmIST);
  assert.equal(hoursCheck.minutesToClose, 420); // 14:00 to 21:00 = 7h
  assert.equal(validateOpeningHoursInput(regularFacility.opening_hours).valid, true);
  assert.equal(calculateFreshness(null, monday2pmIST).state, 'unknown');
});

