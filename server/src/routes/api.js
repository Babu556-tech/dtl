const express = require('express');
const router = express.Router();

const authController = require('../modules/auth/authController');
const searchController = require('../modules/search/searchController');
const alternativesController = require('../modules/alternatives/alternativesController');
const inventoryController = require('../modules/inventory/inventoryController');
const reservationsController = require('../modules/reservations/reservationsController');
const trustController = require('../modules/trust/trustController');
const adminController = require('../modules/admin/adminController');

const { authenticate, optionalAuth, requireRole, requireFacilityStaff } = require('../middleware/auth');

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
    timestamp: new Date().toISOString()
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
router.post('/auth/register', authController.register);
router.post('/auth/otp/request', authController.requestOtp);
router.post('/auth/otp/verify', authController.verifyOtp);
router.post('/auth/clerk/sync', authController.syncClerkUser);
router.post('/auth/refresh', authController.refreshToken);
router.get('/me', authenticate, authController.getProfile);
router.get('/me/reservations', authenticate, reservationsController.getMyReservations);
router.get('/me/notifications', authenticate, trustController.getNotifications);

// --- Public Search & Discovery ---
router.get('/medicines', inventoryController.getAllMedicines);
router.get('/search/medicines', searchController.searchMedicines);
router.get('/medicines/suggest', searchController.suggestMedicines);
router.get('/medicines/:id/alternatives', alternativesController.getAlternatives);
router.get('/search/services', searchController.searchServices);
router.get('/facilities/nearby', searchController.getNearbyFacilities);
router.get('/facilities/:id', searchController.getFacilityById);

// --- Facility Inventory & Management (Staff) ---
router.get('/facilities/:id/inventory', authenticate, requireFacilityStaff, inventoryController.getFacilityInventory);
router.post('/facilities/:id/inventory', authenticate, requireFacilityStaff, inventoryController.addItem);
router.put('/facilities/:id/inventory/:medicineId', authenticate, requireFacilityStaff, inventoryController.updateStock);
router.delete('/facilities/:id/inventory/:medicineId', authenticate, requireFacilityStaff, inventoryController.deleteItem);
router.post('/facilities/:id/inventory/bulk', authenticate, requireFacilityStaff, inventoryController.bulkUpdate);
router.post('/facilities/:id/inventory/import', authenticate, requireFacilityStaff, inventoryController.importStock);
router.get('/facilities/:id/services', authenticate, requireFacilityStaff, inventoryController.getFacilityServices);
router.post('/facilities/:id/services', authenticate, requireFacilityStaff, inventoryController.addFacilityService);
router.put('/facilities/:id/services/:serviceId', authenticate, requireFacilityStaff, inventoryController.updateService);
router.delete('/facilities/:id/services/:serviceId', authenticate, requireFacilityStaff, inventoryController.deleteFacilityService);
router.put('/facilities/:id/hours', authenticate, requireFacilityStaff, inventoryController.updateHours);
router.get('/facilities/:id/history', authenticate, requireFacilityStaff, inventoryController.getUploadHistory);

// --- Reservations Lifecycle ---
router.post('/reservations', optionalAuth, reservationsController.createReservation);
router.get('/reservations/:id', optionalAuth, reservationsController.getReservationById);
router.post('/reservations/:id/cancel', authenticate, reservationsController.cancelReservation);

// Facility-side reservations (Strictly Staff or Admin)
router.get('/facilities/:id/reservations', authenticate, requireFacilityStaff, reservationsController.getFacilityReservations);
router.post('/reservations/:id/confirm', authenticate, requireRole('staff', 'admin'), reservationsController.confirmReservation);
router.post('/reservations/:id/reject', authenticate, requireRole('staff', 'admin'), reservationsController.rejectReservation);
router.post('/reservations/collect-by-code', authenticate, requireRole('staff', 'admin'), reservationsController.collectReservationByCode);
router.post('/reservations/:id/collect', authenticate, requireRole('staff', 'admin'), reservationsController.collectReservation);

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
router.post('/admin/sweep-stale', authenticate, requireRole('admin'), adminController.triggerSweep);
router.get('/admin/metrics', authenticate, requireRole('admin'), adminController.getMetrics);
router.post('/admin/medicines', authenticate, requireRole('admin'), adminController.addMedicine);
router.get('/admin/audit-logs', authenticate, requireRole('admin'), adminController.getAuditLogs);

module.exports = router;
