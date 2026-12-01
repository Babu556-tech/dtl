const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { User, Facility } = require('../../db/mongo');
const { JWT_SECRET, JWT_EXPIRY, REFRESH_TOKEN_EXPIRY } = require('../../config/constants');
const Notifier = require('../notifications/notifier');

const ADMIN_EMAILS = ['bgouri556@gmail.com', 'admin@swasthya.gov.in', 'admin@karnataka.gov.in'];

function isAdminIdentifier(identifier) {
  if (!identifier) return false;
  const lower = String(identifier).toLowerCase().trim();
  return ADMIN_EMAILS.includes(lower) || lower === 'bgouri556' || lower === 'admin' || lower.startsWith('bgouri556@');
}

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
        return res.status(401).json({ error: { code: 'NO_PASSWORD', message: 'No password set for this account. Please sign in via Google or register a new password.' } });
      }

      const isValid = verifyPassword(password, user.password_hash);
      if (!isValid) {
        return res.status(401).json({ error: { code: 'INVALID_PASSWORD', message: 'Incorrect password. Please try again.' } });
      }

      // Automatically upgrade bgouri556@gmail.com to admin role
      if (isAdminIdentifier(user.email) || isAdminIdentifier(user.username)) {
        if (user.role !== 'admin') {
          await User.updateOne({ id: user.id }, { $set: { role: 'admin' } });
          user.role = 'admin';
        }
      }

      // Strict Role Separation: Admin accounts can access portals, but patient vs staff cannot cross-login
      if (role && role !== user.role && user.role !== 'admin') {
        const msg = role === 'staff'
          ? 'This is a Public Citizen account. Please use Public Sign In, or register a separate Pharmacy/Hospital Staff account.'
          : 'This is a Pharmacy/Hospital Staff account. Please sign in through the Pharmacy & Hospital Portal.';
        return res.status(403).json({
          error: {
            code: 'ROLE_MISMATCH',
            message: msg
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
      const accessToken = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: JWT_EXPIRY });
      const refreshToken = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: REFRESH_TOKEN_EXPIRY });

      return res.json({
        success: true,
        accessToken,
        refreshToken,
        user: {
          id: user.id,
          username: user.username,
          name: user.name,
          phone: user.phone || '',
          role: user.role,
          email: user.email,
          language: user.language
        },
        facilities
      });
    } catch (err) {
      console.error('[AUTH] Login error:', err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Registration with Username/Email & Password
  async register(req, res) {
    try {
      const {
        username,
        password,
        name,
        phone,
        role = 'patient',
        facilityId,
        facilityName,
        facilityType,
        facilityAddress,
        facilityPhone,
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

      // If registering as facility staff, require facility info when not linking existing facility
      if (assignedRole === 'staff') {
        if (!targetFacilityId) {
          if (!facilityName || !facilityName.trim() || !facilityAddress || !facilityAddress.trim()) {
            return res.status(400).json({
              error: {
                code: 'FACILITY_DETAILS_REQUIRED',
                message: 'Facility name and address are required to create a Pharmacy or Hospital account.'
              }
            });
          }
          targetFacilityId = 'fac-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
          const fName = facilityName.trim();
          const allowedTypes = ['private_pharmacy', 'jan_aushadhi', 'phc', 'govt_hospital', 'diagnostic_center'];
          const fType = allowedTypes.includes(facilityType) ? facilityType : 'private_pharmacy';
          const fAddress = facilityAddress && facilityAddress.trim() ? facilityAddress.trim() : '';
          const fPhone = facilityPhone && facilityPhone.trim() ? facilityPhone.trim() : '';
          
          let fLat = facilityLat !== undefined && facilityLat !== null && facilityLat !== '' ? parseFloat(facilityLat) : NaN;
          let fLng = facilityLng !== undefined && facilityLng !== null && facilityLng !== '' ? parseFloat(facilityLng) : NaN;

          // If GPS coordinates weren't supplied or invalid, geocode the address
          if (!Number.isFinite(fLat) || !Number.isFinite(fLng)) {
            try {
              const geoQuery = encodeURIComponent(fAddress);
              const geoRes = await fetch(`https://nominatim.openstreetmap.org/search?q=${geoQuery}&format=json&limit=1`, {
                headers: { 'User-Agent': 'SwasthyaPlatform/1.0' },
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

          if (!Number.isFinite(fLat) || !Number.isFinite(fLng)) {
            fLat = 12.9716;
            fLng = 77.5946;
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
            hours: { monday_friday: '09:00 - 21:00', saturday: '09:00 - 21:00', sunday: '10:00 - 14:00' },
            status: 'verified',
            reliability_score: 95.0,
            verified_at: new Date(),
            staff_members: [{ user_id: newUserId, staff_role: 'owner' }]
          });
        } else {
          // Link staff member to existing facility
          await Facility.updateOne(
            { id: targetFacilityId },
            { $addToSet: { staff_members: { user_id: newUserId, staff_role: 'owner' } } }
          );
        }
      }

      const newUser = await User.create({
        id: newUserId,
        username: cleanUser,
        password_hash: pwdHash,
        name: displayName,
        phone: phone ? String(phone).trim() : '',
        role: assignedRole,
        email: email ? email.trim().toLowerCase() : undefined,
        language: 'en'
      });

      let facilities = [];
      if (assignedRole === 'staff') {
        facilities = await Facility.find({ 'staff_members.user_id': newUserId }).lean();
      }

      const tokenPayload = { userId: newUser.id, username: newUser.username, role: newUser.role, email: newUser.email };
      const accessToken = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: JWT_EXPIRY });
      const refreshToken = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: REFRESH_TOKEN_EXPIRY });

      return res.status(201).json({
        success: true,
        accessToken,
        refreshToken,
        user: {
          id: newUser.id,
          username: newUser.username,
          name: newUser.name,
          phone: newUser.phone || '',
          role: newUser.role,
          email: newUser.email,
          language: newUser.language
        },
        facilities
      });
    } catch (err) {
      console.error('[AUTH] Registration error:', err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Real Clerk Session Synchronization (Google SSO & Clerk Auth)
  async syncClerkUser(req, res) {
    try {
      const { clerkId, email, phone, name, role = 'patient', facilityId } = req.body;
      if (!clerkId) {
        return res.status(400).json({ error: { code: 'CLERK_ID_REQUIRED', message: 'Clerk User ID is required' } });
      }

      const cleanEmail = email ? email.trim().toLowerCase() : null;

      // Find user by clerk_id or email
      let user = await User.findOne({
        $or: [
          { clerk_id: clerkId },
          ...(cleanEmail ? [{ email: cleanEmail }] : [])
        ]
      });

      const generatedUsername = cleanEmail
        ? cleanEmail.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '')
        : ('user_' + clerkId.slice(-6));

      const isTargetAdmin = isAdminIdentifier(cleanEmail) || isAdminIdentifier(generatedUsername);

      if (user) {
        if (role && role !== user.role && user.role !== 'admin' && !isTargetAdmin) {
          return res.status(403).json({
            error: {
              code: 'ROLE_MISMATCH',
              message: `This Google account is registered as '${user.role}'. Please use the matching portal.`
            }
          });
        }
        user.clerk_id = clerkId;
        if (cleanEmail && !user.email) user.email = cleanEmail;
        if (name && (!user.name || user.name === 'User')) user.name = name;
        if (isTargetAdmin) {
          user.role = 'admin';
        }
        await user.save();
      } else {
        const newUserId = 'usr-' + clerkId.slice(-8);
        user = await User.create({
          id: newUserId,
          username: generatedUsername,
          clerk_id: clerkId,
          email: cleanEmail,
          phone: phone || '',
          name: name || 'User',
          role: isTargetAdmin ? 'admin' : (role === 'admin' ? 'patient' : role),
          language: 'en'
        });
      }

      // If staff and facilityId provided, attach staff member
      if (user.role === 'staff' && facilityId) {
        await Facility.updateOne(
          { id: facilityId },
          { $addToSet: { staff_members: { user_id: user.id, staff_role: 'editor' } } }
        );
      }

      let facilities = [];
      if (user.role === 'staff') {
        facilities = await Facility.find({ 'staff_members.user_id': user.id }).lean();
      } else if (user.role === 'admin') {
        facilities = await Facility.find({}).lean();
      }

      const tokenPayload = { userId: user.id, username: user.username, clerkId, role: user.role, email: user.email };
      const accessToken = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: JWT_EXPIRY });

      return res.json({
        success: true,
        accessToken,
        token: accessToken,
        user: {
          id: user.id,
          username: user.username,
          clerk_id: user.clerk_id,
          email: user.email,
          phone: user.phone,
          name: user.name,
          role: user.role
        },
        facilities
      });
    } catch (err) {
      console.error('[AUTH] Clerk sync error:', err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Refresh token
  async refreshToken(req, res) {
    try {
      const { refreshToken } = req.body;
      if (!refreshToken) {
        return res.status(400).json({ error: { code: 'TOKEN_REQUIRED', message: 'Refresh token is required' } });
      }

      const decoded = jwt.verify(refreshToken, JWT_SECRET);
      const user = await User.findOne({ id: decoded.userId }).lean();
      if (!user) {
        return res.status(401).json({ error: { code: 'USER_NOT_FOUND', message: 'User does not exist' } });
      }

      const tokenPayload = { userId: user.id, role: user.role, username: user.username, email: user.email };
      const newAccessToken = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: JWT_EXPIRY });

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
        message: 'Phone OTP has been replaced with modern Clerk authentication and Email/Username + Password sign-in.'
      }
    });
  },

  async verifyOtp(req, res) {
    return res.status(400).json({
      error: {
        code: 'OTP_DEPRECATED',
        message: 'Phone OTP has been replaced with modern Clerk authentication and Email/Username + Password sign-in.'
      }
    });
  }
};

module.exports = authController;
