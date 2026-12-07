const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
if (!process.env.JWT_SECRET) {
  dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
}

const DEMO_URI =
  process.env.DEMO_MONGODB_URI ||
  (process.env.MONGODB_DB === 'medicine_platform_demo' && process.env.MONGODB_URI ? process.env.MONGODB_URI : null) ||
  'mongodb://127.0.0.1:27017/medicine_platform_demo';

async function resetDemoDb({ disconnect = true, preserveConnection = false } = {}) {
  let dbPath = '';
  try {
    dbPath = new URL(DEMO_URI.replace(/^mongodb\+srv:/, 'https:').replace(/^mongodb:/, 'http:')).pathname;
  } catch {
    dbPath = DEMO_URI.split('?')[0];
  }
  const isDemoDb =
    dbPath.endsWith('/medicine_platform_demo') ||
    process.env.MONGODB_DB === 'medicine_platform_demo' ||
    (preserveConnection && mongoose.connection.readyState === 1 && mongoose.connection.name === 'medicine_platform_demo');

  if (!isDemoDb) {
    throw new Error(`[SAFETY] Refusing to reset non-demo database: ${DEMO_URI}`);
  }

  if (!(preserveConnection && mongoose.connection.readyState === 1 && mongoose.connection.name === 'medicine_platform_demo')) {
    if (mongoose.connection.readyState === 1) {
      await mongoose.disconnect();
    }
    await mongoose.connect(DEMO_URI, {
      dbName: process.env.MONGODB_DB === 'medicine_platform_demo' ? 'medicine_platform_demo' : undefined,
      serverSelectionTimeoutMS: 5000
    });
  }
  const collections = await mongoose.connection.db.listCollections().toArray();
  for (const col of collections) {
    await mongoose.connection.db.collection(col.name).deleteMany({});
  }
  console.log(`[DEMO RESET] Cleared all ${collections.length} collections in ${mongoose.connection.name || DEMO_URI}`);
  if (disconnect) {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  resetDemoDb({ disconnect: true })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[DEMO RESET] Failed:', err);
      process.exit(1);
    });
}

module.exports = { resetDemoDb, DEMO_URI };

