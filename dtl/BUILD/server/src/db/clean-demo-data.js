/**
 * Clean Demo Data Script
 * Purges all fake/demo facilities, inventories, reservations, and demo users.
 * Leaves the database completely clean for real user registration and manual inventory entry.
 */

const { connectDB, User, Facility, Inventory, InventoryHistory, Reservation, Feedback, StockAlert, Service } = require('../db/mongo');

async function cleanDemoData() {
  try {
    await connectDB();
    console.log('[CLEAN] Connected to MongoDB. Purging all demo facilities, inventories, reservations, and demo users...');

    const facResult = await Facility.deleteMany({});
    console.log(`[CLEAN] Removed ${facResult.deletedCount} facilities.`);

    const invResult = await Inventory.deleteMany({});
    console.log(`[CLEAN] Removed ${invResult.deletedCount} inventory records.`);

    const invHistResult = await InventoryHistory.deleteMany({});
    console.log(`[CLEAN] Removed ${invHistResult.deletedCount} inventory history records.`);

    const resResult = await Reservation.deleteMany({});
    console.log(`[CLEAN] Removed ${resResult.deletedCount} reservations.`);

    const feedResult = await Feedback.deleteMany({});
    console.log(`[CLEAN] Removed ${feedResult.deletedCount} feedback records.`);

    const alertResult = await StockAlert.deleteMany({});
    console.log(`[CLEAN] Removed ${alertResult.deletedCount} stock alerts.`);

    const userResult = await User.deleteMany({});
    console.log(`[CLEAN] Removed ${userResult.deletedCount} users.`);

    console.log('[CLEAN] Demo data successfully purged! System is clean and ready for real registration.');
    process.exit(0);
  } catch (err) {
    console.error('[CLEAN] Error cleaning demo data:', err);
    process.exit(1);
  }
}

cleanDemoData();
