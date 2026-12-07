const mongoose = require('mongoose');
const { DEMO_URI } = require('./demo-reset');

process.env.MONGODB_URI = DEMO_URI;
require('../config/constants');
const { Inventory, Reservation, Facility } = require('./mongo');
const { searchIndexService } = require('../services/searchIndexService');

async function ageInventory(hours) {
  if (!Number.isFinite(hours) || hours === 0) {
    throw new Error('Provide non-zero hours for demo:age (e.g. npm run demo:age -- 24)');
  }
  await mongoose.connect(DEMO_URI, { serverSelectionTimeoutMS: 5000 });
  const deltaMs = hours * 3600000;
  const rows = await Inventory.find({ last_verified_at: { $ne: null } }).lean();
  let updated = 0;
  for (const row of rows) {
    await Inventory.updateOne(
      { _id: row._id },
      {
        $set: {
          last_verified_at: new Date(new Date(row.last_verified_at).getTime() - deltaMs),
          last_updated: new Date(new Date(row.last_updated || row.last_verified_at).getTime() - deltaMs)
        }
      }
    );
    updated++;
  }
  console.log(`[DEMO AGE] Shifted ${updated} verified inventory records back by ${hours}h in ${DEMO_URI}`);
  await mongoose.disconnect();
  return updated;
}

async function applyScenario(name) {
  await mongoose.connect(DEMO_URI, { serverSelectionTimeoutMS: 5000 });
  const now = new Date();
  if (name === 'closing-soon') {
    // Temporarily configure F3 closing within 35 mins for CLOSING_SOON demonstration
    const future = new Date(now.getTime() + 35 * 60000);
    const istStr = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(future);
    const days = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    const istDay = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', weekday: 'short' }).format(now).toLowerCase().slice(0, 3);
    const dayKey = days.includes(istDay) ? istDay : 'mon';
    await Facility.updateOne(
      { id: 'F3' },
      { $set: { 'opening_hours.is_24x7': false, [`opening_hours.${dayKey}`]: { open: '08:00', close: istStr, closed: false } } }
    );
    console.log(`[DEMO SCENARIO] 'closing-soon' applied: F3 now closes today at ${istStr} IST (~35m from now).`);
  } else if (name === 'last-unit') {
    await Inventory.updateOne(
      { facility_id: 'F2', medicine_id: 'med-azithral-500' },
      { $set: { quantity: 1, reserved_quantity: 0, status: 'low', last_verified_at: now } }
    );
    await Reservation.deleteMany({ facility_id: 'F2', medicine_id: 'med-azithral-500' });
    console.log(`[DEMO SCENARIO] 'last-unit' applied: F2 Azithral 500 reset to 1 fresh available unit.`);
  } else if (name === 'stale-outbreak') {
    await Inventory.updateMany(
      { facility_id: 'F4' },
      { $set: { last_verified_at: new Date(now.getTime() - 72 * 3600000) } }
    );
    console.log(`[DEMO SCENARIO] 'stale-outbreak' applied: all F4 inventory marked 72h stale.`);
  } else {
    throw new Error(`Unknown scenario '${name}'. Available: closing-soon, last-unit, stale-outbreak`);
  }
  await mongoose.disconnect();
}

async function warmDemo() {
  await mongoose.connect(DEMO_URI, { serverSelectionTimeoutMS: 5000 });
  await searchIndexService.buildIndex();
  const [facs, resCount] = await Promise.all([
    Facility.countDocuments({}),
    Reservation.countDocuments({ status: { $in: ['pending', 'confirmed'] } })
  ]);
  console.log(`🔥 [DEMO WARM] Search index built (${searchIndexService.entries.length} medicines, ${facs} facilities, ${resCount} active reservations)`);
  await mongoose.disconnect();
}

if (require.main === module) {
  const [, , cmd, arg] = process.argv;
  (async () => {
    if (cmd === 'age') await ageInventory(Number(arg));
    else if (cmd === 'scenario') await applyScenario(arg);
    else if (cmd === 'warm') await warmDemo();
    else throw new Error('Usage: node demo-tools.js <age <hours>|scenario <name>|warm>');
  })()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[DEMO TOOLS ERROR]', err.message);
      process.exit(1);
    });
}

module.exports = { ageInventory, applyScenario, warmDemo };

