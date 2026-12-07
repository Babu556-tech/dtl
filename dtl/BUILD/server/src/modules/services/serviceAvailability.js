const { FRESHNESS } = require('../../config/constants');

function evaluateServiceAvailability(facilityService, facility, now = new Date()) {
  if (!facility || facility.status !== 'verified') {
    return {
      effectiveStatus: 'UNVERIFIED',
      rawStatus: facilityService?.availability_status || 'UNVERIFIED',
      freshness: 'unknown',
      freshnessLabel: 'Unknown',
      isStale: false,
      ageHours: null,
      lastVerifiedAt: null,
      canRequestAppointment: false,
      reasonCode: 'FACILITY_NOT_VERIFIED'
    };
  }

  if (!facilityService) {
    return {
      effectiveStatus: 'NOT_OFFERED',
      rawStatus: 'NOT_OFFERED',
      freshness: 'unknown',
      freshnessLabel: 'Not listed',
      isStale: false,
      ageHours: null,
      lastVerifiedAt: null,
      canRequestAppointment: false,
      reasonCode: 'NOT_LISTED_BY_FACILITY'
    };
  }

  const rawStatus = facilityService.availability_status || (facilityService.available ? 'AVAILABLE' : 'NOT_OFFERED');

  if (facilityService.verification_status === 'suspended') {
    return {
      effectiveStatus: 'UNVERIFIED',
      rawStatus,
      freshness: 'unknown',
      freshnessLabel: 'Suspended',
      isStale: false,
      ageHours: null,
      lastVerifiedAt: facilityService.last_verified_at || null,
      canRequestAppointment: false,
      reasonCode: 'RECORD_SUSPENDED'
    };
  }

  const lastVerifiedAt = facilityService.last_verified_at ? new Date(facilityService.last_verified_at) : null;
  let freshness = 'unknown';
  let freshnessLabel = 'Unverified';
  let ageHours = null;

  if (lastVerifiedAt && !Number.isNaN(lastVerifiedAt.getTime())) {
    const ageMs = Math.max(0, now.getTime() - lastVerifiedAt.getTime());
    ageHours = Math.round(ageMs / 3600000);
    if (ageMs < FRESHNESS.FRESH_MS) {
      freshness = 'fresh';
      freshnessLabel = ageHours < 1 ? 'Verified <1h ago' : `Verified ${ageHours}h ago`;
    } else if (ageMs <= FRESHNESS.AGING_MS) {
      freshness = 'aging';
      freshnessLabel = `Aging (${ageHours}h ago)`;
    } else {
      freshness = 'stale';
      freshnessLabel = `Stale (${Math.floor(ageHours / 24)}d ago)`;
    }
  }

  if (facilityService.verification_status !== 'verified' || !lastVerifiedAt) {
    return {
      effectiveStatus: 'UNVERIFIED',
      rawStatus,
      freshness: 'unknown',
      freshnessLabel: 'Unverified',
      isStale: false,
      ageHours: null,
      lastVerifiedAt: null,
      canRequestAppointment: false,
      reasonCode: 'UNVERIFIED_SERVICE_RECORD'
    };
  }

  if (freshness === 'stale') {
    return {
      effectiveStatus: 'STALE',
      rawStatus,
      freshness,
      freshnessLabel,
      isStale: true,
      ageHours,
      lastVerifiedAt,
      canRequestAppointment: false,
      reasonCode: 'STALE_AVAILABILITY'
    };
  }

  const requestableStatuses = new Set(['AVAILABLE', 'LIMITED_AVAILABILITY', 'APPOINTMENT_REQUIRED']);
  const canRequest =
    requestableStatuses.has(rawStatus) &&
    facilityService.supports_appointment_request !== false;

  return {
    effectiveStatus: rawStatus,
    rawStatus,
    freshness,
    freshnessLabel,
    isStale: false,
    ageHours,
    lastVerifiedAt,
    canRequestAppointment: canRequest,
    reasonCode: canRequest ? 'ELIGIBLE' : rawStatus
  };
}

module.exports = { evaluateServiceAvailability };

