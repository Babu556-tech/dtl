const express = require('express');
const crypto = require('crypto');
const router = express.Router();

const authController = require('../modules/auth/authController');
const searchController = require('../modules/search/searchController');
const alternativesController = require('../modules/alternatives/alternativesController');
const inventoryController = require('../modules/inventory/inventoryController');
const reservationsController = require('../modules/reservations/reservationsController');
const trustController = require('../modules/trust/trustController');
const adminController = require('../modules/admin/adminController');
const pushController = require('../modules/notifications/pushController');
const servicesController = require('../modules/services/servicesController');

const { authenticate, optionalAuth, requireRole, requireFacilityStaff, requireVerifiedFacility } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');
const { ENABLE_DIAGNOSTICS, IS_DEMO_MODE, CRON_SECRET } = require('../config/constants');
const { expireOverdueReservations } = require('../services/reservationService');
const { runReconciliation } = require('../jobs/reconciler');
const { runRetentionSweep } = require('../jobs/retention');
const { seedDemo } = require('../db/demo-seed');
const { searchIndexService } = require('../services/searchIndexService');

const lookupRateLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 15, namespace: 'lookup' });
const createHoldRateLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 30, namespace: 'reserve' });
const createAppointmentRateLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 20, namespace: 'diag_appt' });

function requireDiagnosticsEnabled(req, res, next) {
  if (!ENABLE_DIAGNOSTICS) {
    return res.status(404).json({
      error: { code: 'FEATURE_DISABLED', message: 'Diagnostic services are disabled in this MVP' }
    });
  }
  next();
}

// --- Health & Root Check ---
router.get('/', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Medicine Availability Platform API',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Medicine Availability Platform API',
    version: '1.0.0',
    demo_mode: IS_DEMO_MODE,
    timestamp: new Date().toISOString()
  });
});

router.get('/meta', (req, res) => {
  res.json({
    demo_mode: IS_DEMO_MODE,
    diagnostics_enabled: ENABLE_DIAGNOSTICS
  });
});

// --- Address & Coordinates Geocoding ---
router.get('/geocode', async (req, res) => {
  try {
    const q = (req.query.q || req.query.address || '').trim();
    if (!q) {
      return res.json({
        latitude: 12.9493,
        longitude: 77.5064,
        display_name: 'Gnana Bharathi, Bengaluru, Karnataka, India'
      });
    }

    const query = encodeURIComponent(q.toLowerCase().includes('bengaluru') || q.toLowerCase().includes('bangalore') ? q : `${q}, Bengaluru, Karnataka`);
    const geoRes = await fetch(`https://nominatim.openstreetmap.org/search?q=${query}&format=json&limit=1`, {
      headers: { 'User-Agent': 'MedicinePlatform/1.0' },
      signal: AbortSignal.timeout(4000)
    });
    const data = await geoRes.json();
    if (data && data.length > 0) {
      return res.json({
        latitude: parseFloat(data[0].lat),
        longitude: parseFloat(data[0].lon),
        display_name: data[0].display_name
      });
    }

    return res.json({
      latitude: 12.9493,
      longitude: 77.5064,
      display_name: `${q}, Bengaluru`,
      fallback: true
    });
  } catch (err) {
    return res.json({
      latitude: 12.9493,
      longitude: 77.5064,
      display_name: 'Bengaluru, Karnataka',
      fallback: true
    });
  }
});

// --- Auth Routes ---
router.post('/auth/login', authController.login);
router.post('/auth/logout', authController.logout);
router.post('/auth/register', authController.register);
router.post('/auth/otp/request', authController.requestOtp);
router.post('/auth/otp/verify', authController.verifyOtp);
router.post('/auth/refresh', authController.refreshToken);
router.get('/me', authenticate, authController.getProfile);
router.get('/me/reservations', authenticate, reservationsController.getMyReservations);
router.get('/me/notifications', authenticate, trustController.getNotifications);

// --- Public Search & Discovery ---
router.get('/medicines', inventoryController.getAllMedicines);
router.get('/search/medicines', searchController.searchMedicines);
router.post('/search/events', searchController.logSearchSelection);
router.get('/medicines/suggest', searchController.suggestMedicines);
router.get('/medicines/:id/alternatives', alternativesController.getAlternatives);
router.get('/medicines/:id', searchController.getMedicineById);
router.get('/search/services', requireDiagnosticsEnabled, searchController.searchServices);
router.get('/services/categories', requireDiagnosticsEnabled, servicesController.listCategories);
router.get('/services/search', requireDiagnosticsEnabled, servicesController.searchServices);
router.get('/services/:id/facilities', requireDiagnosticsEnabled, servicesController.getServiceFacilities);
router.get('/services/:id', requireDiagnosticsEnabled, servicesController.getServiceById);
router.get('/services', requireDiagnosticsEnabled, servicesController.listServices);
router.get('/facilities/nearby', searchController.getNearbyFacilities);
router.get('/facilities/:id/services', requireDiagnosticsEnabled, servicesController.getPublicFacilityServices);
router.get('/facilities/:id', searchController.getFacilityById);

// --- Diagnostic Appointment Requests (separate from 4h medicine holds) ---
router.post('/diagnostic-appointments', requireDiagnosticsEnabled, createAppointmentRateLimiter, servicesController.createAppointment);
router.get('/diagnostic-appointments/:id', requireDiagnosticsEnabled, optionalAuth, servicesController.getAppointmentById);
router.post('/diagnostic-appointments/:id/cancel', requireDiagnosticsEnabled, optionalAuth, servicesController.cancelAppointment);

// --- Staff Diagnostic Services & Appointment Management ---
router.get('/staff/services', requireDiagnosticsEnabled, authenticate, requireRole('staff', 'admin'), servicesController.getStaffServices);
router.post('/staff/services', requireDiagnosticsEnabled, authenticate, requireRole('staff', 'admin'), servicesController.upsertStaffService);
router.patch('/staff/services/:id', requireDiagnosticsEnabled, authenticate, requireRole('staff', 'admin'), servicesController.updateStaffService);
router.post('/staff/services/:id/verify', requireDiagnosticsEnabled, authenticate, requireRole('staff', 'admin'), servicesController.verifyStaffService);
router.delete('/staff/services/:id', requireDiagnosticsEnabled, authenticate, requireRole('staff', 'admin'), servicesController.deleteStaffService);
router.get('/staff/diagnostic-appointments', requireDiagnosticsEnabled, authenticate, requireRole('staff', 'admin'), servicesController.getStaffAppointments);
router.patch('/staff/diagnostic-appointments/:id', requireDiagnosticsEnabled, authenticate, requireRole('staff', 'admin'), servicesController.updateStaffAppointment);

// --- Facility Inventory & Management (Staff; writes blocked until admin verifies facility) ---
router.get('/facilities/:id/inventory', authenticate, requireFacilityStaff, inventoryController.getFacilityInventory);
router.post('/facilities/:id/inventory', authenticate, requireFacilityStaff, requireVerifiedFacility, inventoryController.addItem);
router.put('/facilities/:id/inventory/:medicineId', authenticate, requireFacilityStaff, requireVerifiedFacility, inventoryController.updateStock);
router.delete('/facilities/:id/inventory/:medicineId', authenticate, requireFacilityStaff, requireVerifiedFacility, inventoryController.deleteItem);
router.post('/facilities/:id/inventory/bulk', authenticate, requireFacilityStaff, requireVerifiedFacility, inventoryController.bulkUpdate);
router.post('/facilities/:id/inventory/import', authenticate, requireFacilityStaff, requireVerifiedFacility, inventoryController.importStock);
router.post('/facilities/:id/services', requireDiagnosticsEnabled, authenticate, requireFacilityStaff, requireVerifiedFacility, inventoryController.addFacilityService);
router.put('/facilities/:id/services/:serviceId', requireDiagnosticsEnabled, authenticate, requireFacilityStaff, requireVerifiedFacility, inventoryController.updateService);
router.put('/facilities/:id/hours', authenticate, requireFacilityStaff, requireVerifiedFacility, inventoryController.updateHours);
router.get('/facilities/:id/history', authenticate, requireFacilityStaff, inventoryController.getUploadHistory);

// --- Reservations Lifecycle ---
router.post('/reservations', optionalAuth, createHoldRateLimiter, reservationsController.createReservation);
router.get('/reservations/:id/ics', optionalAuth, reservationsController.downloadReservationIcs);
router.get('/reservations/:id', optionalAuth, reservationsController.getReservationById);
router.post('/reservations/:id/cancel', optionalAuth, reservationsController.cancelReservation);

// --- Web Push Subscriptions ---
router.get('/push/vapid-public-key', pushController.getPublicKey);
router.post('/push/subscribe', optionalAuth, pushController.subscribe);
router.delete('/push/unsubscribe', optionalAuth, pushController.unsubscribe);

// Facility-side reservations
router.get('/facilities/:id/reservations', authenticate, requireFacilityStaff, reservationsController.getFacilityReservations);
router.get('/facilities/:id/reservations/lookup', authenticate, requireFacilityStaff, lookupRateLimiter, reservationsController.lookupByCode);
router.post('/reservations/lookup', authenticate, lookupRateLimiter, reservationsController.lookupByCode);
router.post('/reservations/code/collect', authenticate, lookupRateLimiter, reservationsController.collectReservation);
router.post('/reservations/:id/confirm', authenticate, reservationsController.confirmReservation);
router.post('/reservations/:id/reject', authenticate, reservationsController.rejectReservation);
router.post('/reservations/:id/collect', authenticate, reservationsController.collectReservation);

// --- Trust Loop: Feedback, Reports, Alerts ---
router.post('/feedback', optionalAuth, trustController.submitFeedback);
router.post('/reports', optionalAuth, trustController.submitReport);
router.post('/alerts', authenticate, trustController.createStockAlert);
router.delete('/alerts/:id', authenticate, trustController.deleteStockAlert);

// --- Admin Endpoints ---
router.get('/admin/facilities', authenticate, requireRole('admin'), adminController.listFacilities);
router.post('/admin/facilities/:id/verify', authenticate, requireRole('admin'), adminController.verifyFacility);
router.post('/admin/facilities/:id/suspend', authenticate, requireRole('admin'), adminController.suspendFacility);
router.get('/admin/reports', authenticate, requireRole('admin'), adminController.listReports);
router.post('/admin/reports/:id/resolve', authenticate, requireRole('admin'), adminController.resolveReport);
router.get('/admin/stale-facilities', authenticate, requireRole('admin'), adminController.getStaleFacilities);
router.get('/admin/facilities/:id/stale-inventory', authenticate, requireRole('admin'), adminController.getFacilityStaleInventory);
router.post('/admin/sweep-stale', authenticate, requireRole('admin'), adminController.triggerSweep);
router.get('/admin/metrics', authenticate, requireRole('admin'), adminController.getMetrics);
router.post('/admin/medicines', authenticate, requireRole('admin'), adminController.addMedicine);
router.get('/admin/audit-logs', authenticate, requireRole('admin'), adminController.getAuditLogs);
router.get('/admin/staff-requests', authenticate, requireRole('admin'), adminController.listStaffRequests);
router.put('/admin/staff-requests/:id', authenticate, requireRole('admin'), adminController.reviewStaffRequest);
router.get('/admin/users', authenticate, requireRole('admin'), adminController.listStaffUsers);
router.post('/admin/users/:id/reset-password', authenticate, requireRole('admin'), adminController.resetUserPassword);
router.get('/admin/feedback', authenticate, requireRole('admin'), adminController.listFeedback);
router.get('/admin/services', authenticate, requireRole('admin'), servicesController.getAdminServices);
router.post('/admin/services', authenticate, requireRole('admin'), servicesController.createAdminService);
router.patch('/admin/services/:id', authenticate, requireRole('admin'), servicesController.updateAdminService);
router.patch('/admin/facility-services/:id/moderate', authenticate, requireRole('admin'), servicesController.moderateFacilityService);
router.get('/admin/service-reports', authenticate, requireRole('admin'), servicesController.getAdminServiceReports);

// --- Serverless Maintenance Backstop (protected by CRON_SECRET) ---
router.post('/maintenance', async (req, res) => {
  const configuredSecret = process.env.CRON_SECRET || CRON_SECRET || '';
  if (!configuredSecret) {
    return res.status(503).json({ error: { code: 'CRON_NOT_CONFIGURED', message: 'CRON_SECRET is not configured' } });
  }
  const auth = req.headers.authorization || '';
  const provided = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(configuredSecret, 'utf8');
  if (!provided || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid maintenance authorization' } });
  }

  try {
    const action = req.query.action || req.body?.action;
    if (action === 'demo_seed') {
      if (!IS_DEMO_MODE) {
        return res.status(403).json({ error: { code: 'DEMO_ONLY', message: 'demo_seed maintenance action is only allowed when DEMO_MODE=true' } });
      }
      const seeded = await seedDemo({ disconnect: false, preserveConnection: true });
      await searchIndexService.buildIndex();
      return res.json({ success: true, seeded, executed_at: new Date().toISOString() });
    }
    const expired = await expireOverdueReservations();
    const reconciled = await runReconciliation();
    const retention = await runRetentionSweep();
    return res.json({ success: true, expired, reconciled, retention, executed_at: new Date().toISOString() });
  } catch (err) {
    return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
  }
});

module.exports = router;
