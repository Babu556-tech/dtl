const path = require('path');
const dotenv = require('dotenv');

// Load .env from server/ or BUILD/ root if env vars are not already injected
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
if (!process.env.JWT_SECRET) {
  dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
}

if (!process.env.JWT_SECRET || !process.env.JWT_SECRET.trim()) {
  throw new Error('[FATAL] JWT_SECRET environment variable is required. Refusing to start without JWT_SECRET.');
}

module.exports = {
  PORT: process.env.PORT || 5000,
  JWT_SECRET: process.env.JWT_SECRET,
  JWT_EXPIRY: '24h',
  REFRESH_TOKEN_EXPIRY: '7d',

  // Freshness thresholds in milliseconds (<24h Fresh, 24-48h Aging, >48h Stale)
  FRESHNESS: {
    FRESH_MS: 24 * 60 * 60 * 1000, // under 24 hours
    AGING_MS: 48 * 60 * 60 * 1000, // 24 to 48 hours
    // Over 48 hours is considered STALE
  },

  // Feature flags
  ENABLE_DIAGNOSTICS: process.env.ENABLE_DIAGNOSTICS === 'true',

  // Reservation rules
  RESERVATION: {
    HOLD_HOURS: 4,
    MAX_ACTIVE_PER_PATIENT: 20,
    DEFAULT_EXPIRY_MINUTES: 240, // 4 hours
    PENDING_TIMEOUT_MINUTES: 30, // Expire if facility does not confirm within 30m
  },

  // Search ranking weights (from System Design 8.2)
  RANKING_WEIGHTS: {
    DISTANCE: 0.40,
    AVAILABILITY: 0.30,
    FRESHNESS: 0.20,
    RELIABILITY: 0.10,
  },

  FACILITY_TYPES: {
    GOVT_HOSPITAL: 'govt_hospital',
    PHC: 'phc',
    CHC: 'chc',
    JAN_AUSHADHI: 'jan_aushadhi',
    PRIVATE_PHARMACY: 'private_pharmacy',
    DIAGNOSTIC_CENTER: 'diagnostic_center'
  },

  STOCK_STATUS: {
    IN_STOCK: 'in_stock',
    LOW: 'low',
    OUT_OF_STOCK: 'out_of_stock'
  },

  RESERVATION_STATUS: {
    PENDING: 'pending',
    CONFIRMED: 'confirmed',
    REJECTED: 'rejected',
    CANCELLED: 'cancelled',
    EXPIRED: 'expired',
    COLLECTED: 'collected'
  }
};
