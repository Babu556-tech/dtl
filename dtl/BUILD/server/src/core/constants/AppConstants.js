// Core Domain Constants
const FRESHNESS = {
  FRESH_MS: 24 * 60 * 60 * 1000,      // < 24 hours: Verified fresh
  AGING_MS: 48 * 60 * 60 * 1000       // 24 - 48 hours: Aging / caution
  // > 48 hours: Stale / unverified
};

const RANKING_WEIGHTS = {
  DISTANCE: 0.40,
  AVAILABILITY: 0.30,
  FRESHNESS: 0.20,
  RELIABILITY: 0.10
};

const RESERVATION = {
  HOLD_HOURS: 3,
  MAX_ACTIVE_PER_PATIENT: 2
};

const JWT_CONFIG = {
  JWT_SECRET: process.env.JWT_SECRET || 'swasthya-jwt-secret-key-production-grade',
  JWT_EXPIRY: '24h',
  REFRESH_TOKEN_EXPIRY: '30d'
};

const PORT = parseInt(process.env.PORT, 10) || 5000;

module.exports = {
  FRESHNESS,
  RANKING_WEIGHTS,
  RESERVATION,
  JWT_CONFIG,
  PORT
};
