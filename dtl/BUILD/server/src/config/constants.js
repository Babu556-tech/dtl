const path = require('path');
const dotenv = require('dotenv');

// Load .env from server/ or BUILD/ root if env vars are not already injected
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
if (!process.env.JWT_SECRET) {
  dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
}

const IS_SERVERLESS = process.env.VERCEL === '1' || process.env.SERVERLESS === 'true';

if (!process.env.JWT_SECRET || !process.env.JWT_SECRET.trim()) {
  if (IS_SERVERLESS) {
    console.error('[CONFIG WARNING] JWT_SECRET environment variable is missing; authenticated endpoints will return 503 until configured.');
  } else {
    throw new Error('[FATAL] JWT_SECRET environment variable is required. Refusing to start without JWT_SECRET.');
  }
}

function getJwtSecret() {
  const secret = (process.env.JWT_SECRET || '').trim();
  if (!secret) {
    const err = new Error('Server authentication configuration is incomplete');
    err.code = 'AUTH_CONFIG_ERROR';
    err.status = 503;
    throw err;
  }
  return secret;
}

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/medicine_platform';
const MONGODB_DB = (process.env.MONGODB_DB || '').trim() || undefined;
const IS_DEMO_MODE =
  process.env.DEMO_MODE === 'true' ||
  MONGODB_URI.endsWith('/medicine_platform_demo') ||
  MONGODB_DB === 'medicine_platform_demo';

module.exports = {
  PORT: process.env.PORT || 5000,
  MONGODB_URI,
  MONGODB_DB,
  IS_DEMO_MODE,
  IS_SERVERLESS,
  JWT_SECRET: (process.env.JWT_SECRET || '').trim(),
  getJwtSecret,
  CRON_SECRET: process.env.CRON_SECRET || '',
  DEMO_PASSWORD: process.env.DEMO_PASSWORD || 'Swasthya@Demo26',
  VAPID_PUBLIC_KEY: process.env.VAPID_PUBLIC_KEY || '',
  VAPID_PRIVATE_KEY: process.env.VAPID_PRIVATE_KEY || '',
  VAPID_SUBJECT: process.env.VAPID_SUBJECT || 'mailto:privacy@swasthya.local',
  JWT_EXPIRY: '24h',
  REFRESH_TOKEN_EXPIRY: '7d',
  SESSION_COOKIE_NAME: 'swasthya_session',

  // Feature & reservation flags
  ENABLE_DIAGNOSTICS: process.env.ENABLE_DIAGNOSTICS !== 'false',
  AUTO_CONFIRM_FRESH: process.env.AUTO_CONFIRM_FRESH !== 'false', // default true

  // Freshness thresholds in milliseconds (<24h Fresh, 24-48h Aging, >48h Stale)
  FRESHNESS: {
    FRESH_MS: Number(process.env.FRESH_THRESHOLD_MS) || 24 * 60 * 60 * 1000,
    AGING_MS: Number(process.env.AGING_THRESHOLD_MS) || 48 * 60 * 60 * 1000,
  },

  // Opening hours & retention constants
  DEFAULT_TIMEZONE: 'Asia/Kolkata',
  RETENTION_DAYS: Number(process.env.RETENTION_DAYS) || 90,

  // Reservation rules
  RESERVATION: {
    HOLD_HOURS: 4,
    MAX_ACTIVE_PER_PATIENT: 20,
    DEFAULT_EXPIRY_MINUTES: 240,
    CLOSING_SOON_MINUTES: 60,
    PENDING_TIMEOUT_MINUTES: 30,
  },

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
  },

  ERROR_CODES: {
    INSUFFICIENT_STOCK: 'INSUFFICIENT_STOCK',
    INVENTORY_NOT_FOUND: 'INVENTORY_NOT_FOUND',
    CLOSING_SOON: 'CLOSING_SOON',
    PHARMACY_CLOSED: 'PHARMACY_CLOSED',
    INVALID_STATE_TRANSITION: 'INVALID_STATE_TRANSITION',
    FORBIDDEN_FACILITY: 'FORBIDDEN_FACILITY',
    FACILITY_NOT_VERIFIED: 'FACILITY_NOT_VERIFIED',
    IDEMPOTENCY_KEY_REQUIRED: 'IDEMPOTENCY_KEY_REQUIRED',
    RATE_LIMITED: 'RATE_LIMITED',
    STOCK_NOT_FRESH: 'STOCK_NOT_FRESH'
  }
};
