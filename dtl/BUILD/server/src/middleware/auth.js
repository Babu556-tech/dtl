const jwt = require('jsonwebtoken');
const { getJwtSecret, SESSION_COOKIE_NAME } = require('../config/constants');
const { User, Facility } = require('../db/mongo');

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.split(' ')[1];
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    return cookies[SESSION_COOKIE_NAME];
  }
  return null;
}

function setSessionCookie(res, token) {
  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    'Max-Age=86400'
  ];
  if (isProd) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(res) {
  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    'Max-Age=0'
  ];
  if (isProd) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

// Verify JWT session from Authorization header or HttpOnly cookie
async function authenticate(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({
      error: { code: 'UNAUTHORIZED', message: 'Missing or malformed session credentials' }
    });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    const user = await User.findOne({ id: decoded.userId }).lean();
    if (!user) {
      return res.status(401).json({
        error: { code: 'USER_NOT_FOUND', message: 'User associated with token no longer exists' }
      });
    }
    if (user.status && user.status !== 'active') {
      return res.status(403).json({
        error: {
          code: user.status === 'pending_approval' ? 'ACCOUNT_PENDING_APPROVAL' : 'ACCOUNT_SUSPENDED',
          message: 'This account is not active. Please contact your administrator.'
        }
      });
    }
    req.user = user;
    next();
  } catch (err) {
    if (err?.code === 'AUTH_CONFIG_ERROR') {
      return res.status(503).json({
        error: { code: 'AUTH_CONFIG_ERROR', message: 'Authentication service is not configured on this deployment' }
      });
    }
    return res.status(401).json({
      error: { code: 'INVALID_TOKEN', message: 'Token is invalid or has expired' }
    });
  }
}

async function optionalAuth(req, res, next) {
  const token = extractToken(req);
  if (token) {
    try {
      const decoded = jwt.verify(token, getJwtSecret());
      const user = await User.findOne({ id: decoded.userId }).lean();
      if (user && (!user.status || user.status === 'active')) {
        req.user = user;
      }
    } catch (_) {}
  }
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        error: { code: 'FORBIDDEN', message: `Access denied. Requires one of roles: ${roles.join(', ')}` }
      });
    }
    next();
  };
}

async function requireFacilityStaff(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
  }

  const facilityId = req.params.id || req.params.facilityId || req.body?.facility_id;
  if (!facilityId) {
    return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Facility ID is required' } });
  }

  const facility = await Facility.findOne({ id: facilityId }).lean();
  if (!facility) {
    return res.status(404).json({ error: { code: 'FACILITY_NOT_FOUND', message: 'Facility not found' } });
  }

  req.facility = facility;

  if (req.user.role === 'admin') {
    req.staffRole = 'admin';
    return next();
  }

  const member = (facility.staff_members || []).find(m => m.user_id === req.user.id);
  if (!member) {
    return res.status(403).json({
      error: { code: 'FORBIDDEN_FACILITY', message: 'You are not authorized to manage this facility' }
    });
  }

  req.staffRole = member.staff_role || 'editor';
  next();
}

function requireVerifiedFacility(req, res, next) {
  if (req.user?.role === 'admin') return next();
  if (!req.facility || req.facility.status !== 'verified') {
    return res.status(403).json({
      error: {
        code: 'FACILITY_NOT_VERIFIED',
        message: 'This pharmacy is pending administrator verification and cannot publish or edit stock yet.'
      }
    });
  }
  next();
}

module.exports = {
  parseCookies,
  extractToken,
  setSessionCookie,
  clearSessionCookie,
  authenticate,
  optionalAuth,
  requireRole,
  requireFacilityStaff,
  requireVerifiedFacility
};
