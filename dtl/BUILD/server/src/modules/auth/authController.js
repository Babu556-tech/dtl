const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { User, Facility, StaffJoinRequest, AuditLog } = require('../../db/mongo');
const { getJwtSecret, JWT_EXPIRY, REFRESH_TOKEN_EXPIRY } = require('../../config/constants');
const { validateOpeningHoursInput } = require('../../domain/openingHours');
const { setSessionCookie, clearSessionCookie } = require('../../middleware/auth');
const Notifier = require('../notifications/notifier');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash) return false;
  const [salt, originalHash] = storedHash.split(':');
  if (!salt || !originalHash) return false;
  try {
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(originalHash, 'hex'));
  } catch {
    return false;
  }
}

const authController = {
  // Username & Password Login (supports username or email)
  async login(req, res) {
    try {
      const { username, password, role } = req.body;
      if (!username || !password) {
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Username and password are required' } });
      }

      const cleanUser = username.trim().toLowerCase();
      // Look up user by username or email
      let user = await User.findOne({
        $or: [{ username: cleanUser }, { email: cleanUser }]
      }).lean();

      if (!user) {
        return res.status(401).json({ error: { code: 'USER_NOT_FOUND', message: 'Account not found. Please check your username or register.' } });
      }

      if (!user.password_hash) {
        return res.status(401).json({ error: { code: 'NO_PASSWORD', message: 'No password set for this account. Please contact support or reset credentials.' } });
      }

      const isValid = verifyPassword(password, user.password_hash);
      if (!isValid) {
        return res.status(401).json({ error: { code: 'INVALID_PASSWORD', message: 'Incorrect password. Please try again.' } });
      }

      if (user.status && user.status !== 'active') {
        return res.status(403).json({
          error: {
            code: user.status === 'pending_approval' ? 'ACCOUNT_PENDING_APPROVAL' : 'ACCOUNT_SUSPENDED',
            message: user.status === 'pending_approval'
              ? 'Your staff request is pending administrator approval.'
              : 'This account has been suspended. Please contact an administrator.'
          }
        });
      }

      // Role check: Admin accounts can log in across all views
      if (role && role !== user.role && user.role !== 'admin') {
        return res.status(403).json({
          error: {
            code: 'ROLE_MISMATCH',
            message: `Account role mismatch: This account has the role '${user.role}'. You cannot access '${role}' with these credentials.`
          }
        });
      }

      // Fetch facilities for staff / admin
      let facilities = [];
      if (user.role === 'staff') {
        facilities = await Facility.find({ 'staff_members.user_id': user.id }).lean();
      } else if (user.role === 'admin') {
        facilities = await Facility.find({}).lean();
      }

      const tokenPayload = { userId: user.id, username: user.username, role: user.role, email: user.email };
      const jwtSecret = getJwtSecret();
      const accessToken = jwt.sign(tokenPayload, jwtSecret, { expiresIn: JWT_EXPIRY });
      const refreshToken = jwt.sign(tokenPayload, jwtSecret, { expiresIn: REFRESH_TOKEN_EXPIRY });
      setSessionCookie(res, accessToken);

      return res.json({
        success: true,
        accessToken,
        refreshToken,
        user: {
          id: user.id,
          username: user.username,
          name: user.name,
          role: user.role,
          email: user.email,
          language: user.language
        },
        facilities
      });
    } catch (err) {
      console.error('[AUTH] Login error:', err);
      return res.status(err.status || 500).json({ error: { code: err.code || 'SERVER_ERROR', message: err.message } });
    }
  },

  // Registration with Username/Email & Password
  async register(req, res) {
    try {
      const {
        username,
        password,
        name,
        role = 'patient',
        facilityId,
        facilityName,
        facilityType,
        facilityAddress,
        facilityPhone,
        opening_hours,
        facilityLat,
        facilityLng,
        email
      } = req.body;

      if (!username || !password) {
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Username and password are required' } });
      }

      const cleanUser = username.trim().toLowerCase();
      if (cleanUser.length < 3) {
        return res.status(400).json({ error: { code: 'INVALID_USERNAME', message: 'Username must be at least 3 characters long' } });
      }
      if (password.length < 6) {
        return res.status(400).json({ error: { code: 'WEAK_PASSWORD', message: 'Password must be at least 6 characters long' } });
      }

      // Admin accounts cannot be self-registered
      if (role === 'admin') {
        return res.status(403).json({
          error: {
            code: 'FORBIDDEN_ROLE',
            message: 'Directorate Administrator accounts cannot be self-registered.'
          }
        });
      }

      const assignedRole = role === 'staff' ? 'staff' : 'patient';

      // Check if username or email already exists
      const existing = await User.findOne({
        $or: [
          { username: cleanUser },
          ...(email ? [{ email: email.trim().toLowerCase() }] : [])
        ]
      }).lean();

      if (existing) {
        return res.status(409).json({ error: { code: 'USER_EXISTS', message: 'Username or email is already registered. Please choose another or sign in.' } });
      }

      const newUserId = 'usr-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
      const pwdHash = hashPassword(password);
      const displayName = name && name.trim() ? name.trim() : (cleanUser.charAt(0).toUpperCase() + cleanUser.slice(1));

      let targetFacilityId = facilityId;

      // If registering as facility staff, link or create facility
      if (assignedRole === 'staff') {
        if (!targetFacilityId) {
          const cleanPhone = String(facilityPhone || '').trim();
          if (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 6) {
            return res.status(400).json({
              error: { code: 'INVALID_INPUT', message: 'A valid facility phone number is required at registration' }
            });
          }

          const hoursValidation = validateOpeningHoursInput(opening_hours);
          if (!hoursValidation.valid) {
            return res.status(400).json({
              error: { code: 'INVALID_INPUT', message: `Valid structured opening_hours are required: ${hoursValidation.message}` }
            });
          }

          targetFacilityId = 'fac-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
          const fName = facilityName && facilityName.trim() ? facilityName.trim() : `${displayName}'s Medical Shop`;
          const allowedTypes = ['private_pharmacy', 'jan_aushadhi', 'phc', 'govt_hospital', 'chc'];
          const fType = allowedTypes.includes(facilityType) ? facilityType : 'private_pharmacy';
          const fAddress = facilityAddress && facilityAddress.trim() ? facilityAddress.trim() : 'Bengaluru Urban District';
          const fPhone = cleanPhone;
          
          let fLat = facilityLat ? parseFloat(facilityLat) : null;
          let fLng = facilityLng ? parseFloat(facilityLng) : null;

          // If GPS coordinates weren't supplied, geocode the address
          if (!fLat || !fLng || (fLat === 12.9298 && fLng === 77.5838)) {
            try {
              const geoQuery = encodeURIComponent(fAddress);
              const geoRes = await fetch(`https://nominatim.openstreetmap.org/search?q=${geoQuery}&format=json&limit=1`, {
                headers: { 'User-Agent': 'MedicinePlatform/1.0' },
                signal: AbortSignal.timeout(3000)
              });
              const geoData = await geoRes.json();
              if (geoData && geoData.length > 0) {
                fLat = parseFloat(geoData[0].lat);
                fLng = parseFloat(geoData[0].lon);
              }
            } catch (e) {
              console.warn('[GEOCODE] Address geocoding error:', e.message);
            }
          }

          if (!fLat || !fLng) {
            fLat = 12.9298;
            fLng = 77.5838;
          }

          await Facility.create({
            id: targetFacilityId,
            name: fName,
            type: fType,
            address: fAddress,
            latitude: fLat,
            longitude: fLng,
            location: { type: 'Point', coordinates: [fLng, fLat] },
            phone: fPhone,
            opening_hours: hoursValidation.normalized,
            hours: hoursValidation.normalized.is_24x7
              ? { mon_sun: '24 Hours (Round-the-Clock)' }
              : { mon_fri: `${hoursValidation.normalized.mon.open} - ${hoursValidation.normalized.mon.close}` },
            status: 'pending',
            reliability_score: 90.0,
            verified_at: null,
            staff_members: [{ user_id: newUserId, staff_role: 'owner' }]
          });
        } else {
          // Security: never allow self-binding as owner to an existing facility.
          // Create a pending_approval staff join request for administrator review.
          const targetFac = await Facility.findOne({ id: targetFacilityId }).lean();
          if (!targetFac) {
            return res.status(404).json({ error: { code: 'FACILITY_NOT_FOUND', message: 'Requested pharmacy facility not found' } });
          }

          await User.create({
            id: newUserId,
            username: cleanUser,
            password_hash: pwdHash,
            name: displayName,
            role: 'staff',
            status: 'pending_approval',
            email: email ? email.trim().toLowerCase() : undefined,
            language: 'en'
          });

          const joinReqId = 'sjr-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex');
          await StaffJoinRequest.create({
            id: joinReqId,
            user_id: newUserId,
            facility_id: targetFac.id,
            username: cleanUser,
            email: email ? email.trim().toLowerCase() : '',
            name: displayName,
            status: 'pending'
          });

          await AuditLog.create({
            actor_id: newUserId,
            action: 'STAFF_JOIN_REQUESTED',
            entity: 'staff_join_request',
            entity_id: joinReqId,
            details: { facility_id: targetFac.id, facility_name: targetFac.name, username: cleanUser }
          });

          return res.status(202).json({
            success: true,
            pending_approval: true,
            request_id: joinReqId,
            message: 'Request to join pharmacy submitted for administrator approval.'
          });
        }
      }

      const newUser = await User.create({
        id: newUserId,
        username: cleanUser,
        password_hash: pwdHash,
        name: displayName,
        role: assignedRole,
        email: email ? email.trim().toLowerCase() : undefined,
        language: 'en'
      });

      let facilities = [];
      if (assignedRole === 'staff') {
        facilities = await Facility.find({ 'staff_members.user_id': newUserId }).lean();
      }

      const tokenPayload = { userId: newUser.id, username: newUser.username, role: newUser.role, email: newUser.email };
      const jwtSecret = getJwtSecret();
      const accessToken = jwt.sign(tokenPayload, jwtSecret, { expiresIn: JWT_EXPIRY });
      const refreshToken = jwt.sign(tokenPayload, jwtSecret, { expiresIn: REFRESH_TOKEN_EXPIRY });
      setSessionCookie(res, accessToken);

      return res.status(201).json({
        success: true,
        accessToken,
        refreshToken,
        user: {
          id: newUser.id,
          username: newUser.username,
          name: newUser.name,
          role: newUser.role,
          email: newUser.email,
          language: newUser.language
        },
        facilities
      });
    } catch (err) {
      console.error('[AUTH] Registration error:', err);
      return res.status(err.status || 500).json({ error: { code: err.code || 'SERVER_ERROR', message: err.message } });
    }
  },

  // Refresh token
  async refreshToken(req, res) {
    try {
      const { refreshToken } = req.body;
      if (!refreshToken) {
        return res.status(400).json({ error: { code: 'TOKEN_REQUIRED', message: 'Refresh token is required' } });
      }

      const jwtSecret = getJwtSecret();
      const decoded = jwt.verify(refreshToken, jwtSecret);
      const user = await User.findOne({ id: decoded.userId }).lean();
      if (!user) {
        return res.status(401).json({ error: { code: 'USER_NOT_FOUND', message: 'User does not exist' } });
      }

      const tokenPayload = { userId: user.id, role: user.role, username: user.username, email: user.email };
      const newAccessToken = jwt.sign(tokenPayload, jwtSecret, { expiresIn: JWT_EXPIRY });

      return res.json({ accessToken: newAccessToken });
    } catch (err) {
      return res.status(401).json({ error: { code: 'INVALID_TOKEN', message: 'Invalid or expired refresh token' } });
    }
  },

  // Current user profile
  async getProfile(req, res) {
    try {
      const user = req.user;
      let facilities = [];
      if (user.role === 'staff') {
        facilities = await Facility.find({ 'staff_members.user_id': user.id }).lean();
      } else if (user.role === 'admin') {
        facilities = await Facility.find({}).lean();
      }

      return res.json({
        user: {
          id: user.id,
          username: user.username,
          phone: user.phone,
          email: user.email,
          name: user.name,
          role: user.role,
          language: user.language
        },
        facilities
      });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Legacy OTP compatibility placeholder (graceful)
  async requestOtp(req, res) {
    return res.status(400).json({
      error: {
        code: 'OTP_DEPRECATED',
        message: 'Phone OTP has been replaced with Email/Username + Password sign-in.'
      }
    });
  },

  async verifyOtp(req, res) {
    return res.status(400).json({
      error: {
        code: 'OTP_DEPRECATED',
        message: 'Phone OTP has been replaced with Email/Username + Password sign-in.'
      }
    });
  },

  logout(req, res) {
    clearSessionCookie(res);
    return res.json({ success: true, message: 'Signed out successfully' });
  }
};

module.exports = authController;
