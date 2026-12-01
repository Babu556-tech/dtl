const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config/constants');
const { User, Facility } = require('../db/mongo');

// Middleware to verify JWT authentication token
async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: { code: 'UNAUTHORIZED', message: 'Missing or malformed Authorization header' }
    });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await User.findOne({ id: decoded.userId }).lean();
    if (!user) {
      return res.status(401).json({
        error: { code: 'USER_NOT_FOUND', message: 'User associated with token no longer exists' }
      });
    }
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({
      error: { code: 'INVALID_TOKEN', message: 'Token is invalid or has expired' }
    });
  }
}

// Optional authentication middleware (populates req.user if valid token provided)
async function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      const user = await User.findOne({ id: decoded.userId }).lean();
      if (user) req.user = user;
    } catch (_) {}
  }
  next();
}

// Middleware to restrict access by role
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

// Middleware to verify facility staff access
async function requireFacilityStaff(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
  }

  // Admin can access all facilities
  if (req.user.role === 'admin') {
    return next();
  }

  const facilityId = req.params.id || req.params.facilityId || req.body.facility_id;
  if (!facilityId) {
    return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Facility ID is required' } });
  }

  const facility = await Facility.findOne({
    id: facilityId,
    'staff_members.user_id': req.user.id
  }).lean();

  if (!facility) {
    return res.status(403).json({
      error: { code: 'FACILITY_ACCESS_DENIED', message: 'You are not authorized to manage this facility' }
    });
  }

  const member = facility.staff_members.find(m => m.user_id === req.user.id);
  req.staffRole = member ? member.staff_role : 'editor';
  next();
}

module.exports = {
  authenticate,
  optionalAuth,
  requireRole,
  requireFacilityStaff
};
