/**
 * Clean Demo Data Script
 * Purges all fake/demo facilities, inventories, reservations, services mappings,
 * feedback, reports, audit logs, notifications, and demo users.
 * Leaves the database completely clean for real user registration and manual data entry.
 */

const {
  connectDB,
  User,
  Facility,
  Inventory,
  InventoryHistory,
  FacilityService,
  Reservation,
  Feedback,
  Report,
  StockAlert,
  AuditLog,
  Notification
} = require('../db/mongo');

async function cleanDemoData() {
  try {
    await connectDB();
    console.log('[CLEAN] Connected to MongoDB. Purging all demo/fake records...');

    const counts = {
      facilities: (await Facility.deleteMany({})).deletedCount,
      inventories: (await Inventory.deleteMany({})).deletedCount,
      inventoryHistory: (await InventoryHistory.deleteMany({})).deletedCount,
      facilityServices: (await FacilityService.deleteMany({})).deletedCount,
      reservations: (await Reservation.deleteMany({})).deletedCount,
      feedback: (await Feedback.deleteMany({})).deletedCount,
      reports: (await Report.deleteMany({})).deletedCount,
      alerts: (await StockAlert.deleteMany({})).deletedCount,
      auditLogs: (await AuditLog.deleteMany({})).deletedCount,
      notifications: (await Notification.deleteMany({})).deletedCount,
      users: (await User.deleteMany({})).deletedCount
    };

    console.log('[CLEAN] Purged counts:', counts);
    console.log('[CLEAN] Database is completely clean of fake/demo data.');
    process.exit(0);
  } catch (err) {
    console.error('[CLEAN] Error cleaning demo data:', err);
    process.exit(1);
  }
}

cleanDemoData();
