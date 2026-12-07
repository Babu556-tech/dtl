const { FRESHNESS, RESERVATION } = require('../config/constants');
const { evaluateOpeningHours } = require('./openingHours');

/**
 * Pure freshness calculator: strictly reads `last_verified_at`.
 */
function calculateFreshness(lastVerifiedAt, now = new Date()) {
  if (!lastVerifiedAt) {
    return { state: 'unknown', label: 'Verification unknown', ageHours: null };
  }
  const verifiedMs = new Date(lastVerifiedAt).getTime();
  if (!Number.isFinite(verifiedMs)) {
    return { state: 'unknown', label: 'Verification unknown', ageHours: null };
  }
  const diffMs = Math.max(0, now.getTime() - verifiedMs);
  const ageHours = Math.round(diffMs / 3600000);

  if (diffMs < FRESHNESS.FRESH_MS) {
    return {
      state: 'fresh',
      label: ageHours === 0 ? 'Verified <1h ago' : `Verified ${ageHours}h ago`,
      ageHours
    };
  }
  if (diffMs <= FRESHNESS.AGING_MS) {
    return {
      state: 'aging',
      label: `Verified ${ageHours}h ago (24–48h aging)`,
      ageHours
    };
  }
  const days = Math.max(2, Math.floor(ageHours / 24));
  return {
    state: 'stale',
    label: `Stale (${days}d ago — verify before visit)`,
    ageHours
  };
}

/**
 * Pure availability evaluator shared by search, comparison, and reservation creation.
 * No database calls or side effects.
 */
function evaluateAvailability({ inventory = null, facility = null, requestedQuantity = 1, now = new Date() }) {
  const reqQty = Number(requestedQuantity);
  const hoursInfo = facility ? evaluateOpeningHours(facility, now) : { isOpen: false, is24x7: false, closingAt: null, minutesToClose: 0, todayHoursLabel: 'Hours unavailable' };

  if (!facility || facility.status !== 'verified') {
    return {
      state: 'unknown',
      freshness: 'unknown',
      freshnessLabel: 'Verification unknown',
      ageHours: null,
      availableQuantity: 0,
      reasonCode: 'FACILITY_UNVERIFIED',
      lastVerifiedAt: null,
      isOpen: hoursInfo.isOpen,
      closingAt: hoursInfo.closingAt,
      minutesToClose: hoursInfo.minutesToClose,
      todayHoursLabel: hoursInfo.todayHoursLabel
    };
  }

  if (!inventory) {
    return {
      state: 'unknown',
      freshness: 'unknown',
      freshnessLabel: 'Not reported',
      ageHours: null,
      availableQuantity: 0,
      reasonCode: 'NO_INVENTORY_RECORD',
      lastVerifiedAt: null,
      isOpen: hoursInfo.isOpen,
      closingAt: hoursInfo.closingAt,
      minutesToClose: hoursInfo.minutesToClose,
      todayHoursLabel: hoursInfo.todayHoursLabel
    };
  }

  // Strictly read `last_verified_at` for freshness — NEVER fall back to `last_updated`
  const lastVerifiedAt = inventory.last_verified_at || null;
  const fresh = calculateFreshness(lastVerifiedAt, now);

  const rawQty = inventory.quantity;
  const rawReserved = inventory.reserved_quantity ?? 0;

  // Detect inconsistent inventory data
  if (
    (rawQty !== null && rawQty !== undefined && (!Number.isFinite(Number(rawQty)) || Number(rawQty) < 0)) ||
    !Number.isFinite(Number(rawReserved)) ||
    Number(rawReserved) < 0 ||
    (rawQty !== null && rawQty !== undefined && Number(rawReserved) > Number(rawQty))
  ) {
    return {
      state: 'needs_confirmation',
      freshness: fresh.state,
      freshnessLabel: fresh.label,
      ageHours: fresh.ageHours,
      availableQuantity: 0,
      reasonCode: 'INCONSISTENT_STOCK',
      lastVerifiedAt,
      isOpen: hoursInfo.isOpen,
      closingAt: hoursInfo.closingAt,
      minutesToClose: hoursInfo.minutesToClose,
      todayHoursLabel: hoursInfo.todayHoursLabel
    };
  }

  const numericQty = rawQty === null || rawQty === undefined ? null : Number(rawQty);
  const numericReserved = Number(rawReserved);
  const availableQuantity = numericQty === null ? 0 : Math.max(0, numericQty - numericReserved);

  if (inventory.status === 'out_of_stock' || (numericQty !== null && availableQuantity <= 0)) {
    return {
      state: 'out_of_stock',
      freshness: fresh.state,
      freshnessLabel: fresh.label,
      ageHours: fresh.ageHours,
      availableQuantity: 0,
      reasonCode: 'OUT_OF_STOCK',
      lastVerifiedAt,
      isOpen: hoursInfo.isOpen,
      closingAt: hoursInfo.closingAt,
      minutesToClose: hoursInfo.minutesToClose,
      todayHoursLabel: hoursInfo.todayHoursLabel
    };
  }

  if (numericQty === null) {
    return {
      state: 'needs_confirmation',
      freshness: fresh.state,
      freshnessLabel: fresh.label,
      ageHours: fresh.ageHours,
      availableQuantity: 0,
      reasonCode: 'QUANTITY_UNTRACKED',
      lastVerifiedAt,
      isOpen: hoursInfo.isOpen,
      closingAt: hoursInfo.closingAt,
      minutesToClose: hoursInfo.minutesToClose,
      todayHoursLabel: hoursInfo.todayHoursLabel
    };
  }

  if (!Number.isInteger(reqQty) || reqQty < 1 || availableQuantity < reqQty) {
    return {
      state: 'needs_confirmation',
      freshness: fresh.state,
      freshnessLabel: fresh.label,
      ageHours: fresh.ageHours,
      availableQuantity,
      reasonCode: 'INSUFFICIENT_STOCK',
      lastVerifiedAt,
      isOpen: hoursInfo.isOpen,
      closingAt: hoursInfo.closingAt,
      minutesToClose: hoursInfo.minutesToClose,
      todayHoursLabel: hoursInfo.todayHoursLabel
    };
  }

  if (fresh.state !== 'fresh') {
    return {
      state: 'needs_confirmation',
      freshness: fresh.state,
      freshnessLabel: fresh.label,
      ageHours: fresh.ageHours,
      availableQuantity,
      reasonCode: fresh.state === 'aging' ? 'AGING_STOCK' : fresh.state === 'stale' ? 'STALE_STOCK' : 'UNVERIFIED_FRESHNESS',
      lastVerifiedAt,
      isOpen: hoursInfo.isOpen,
      closingAt: hoursInfo.closingAt,
      minutesToClose: hoursInfo.minutesToClose,
      todayHoursLabel: hoursInfo.todayHoursLabel
    };
  }

  if (!hoursInfo.isOpen) {
    return {
      state: 'needs_confirmation',
      freshness: fresh.state,
      freshnessLabel: fresh.label,
      ageHours: fresh.ageHours,
      availableQuantity,
      reasonCode: 'PHARMACY_CLOSED',
      lastVerifiedAt,
      isOpen: false,
      closingAt: null,
      minutesToClose: 0,
      todayHoursLabel: hoursInfo.todayHoursLabel
    };
  }

  if (!hoursInfo.is24x7 && hoursInfo.minutesToClose !== null && hoursInfo.minutesToClose <= RESERVATION.CLOSING_SOON_MINUTES) {
    return {
      state: 'needs_confirmation',
      freshness: fresh.state,
      freshnessLabel: fresh.label,
      ageHours: fresh.ageHours,
      availableQuantity,
      reasonCode: 'CLOSING_SOON',
      lastVerifiedAt,
      isOpen: true,
      closingAt: hoursInfo.closingAt,
      minutesToClose: hoursInfo.minutesToClose,
      todayHoursLabel: hoursInfo.todayHoursLabel
    };
  }

  return {
    state: 'reservable',
    freshness: 'fresh',
    freshnessLabel: fresh.label,
    ageHours: fresh.ageHours,
    availableQuantity,
    reasonCode: 'RESERVABLE_FRESH',
    lastVerifiedAt,
    isOpen: true,
    closingAt: hoursInfo.closingAt,
    minutesToClose: hoursInfo.minutesToClose,
    todayHoursLabel: hoursInfo.todayHoursLabel
  };
}

module.exports = {
  calculateFreshness,
  evaluateAvailability
};

