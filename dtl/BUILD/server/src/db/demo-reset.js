const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
if (!process.env.JWT_SECRET) {
  dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
}

const DEMO_URI = process.env.DEMO_MONGODB_URI || 'mongodb://127.0.0.1:27017/medicine_platform_demo';

async function resetDemoDb({ disconnect = true } = {}) {
  let dbPath = '';
  try {
    dbPath = new URL(DEMO_URI.replace(/^mongodb\+srv:/, 'https:').replace(/^mongodb:/, 'http:')).pathname;
  } catch {
    dbPath = DEMO_URI.split('?')[0];
  }
  if (!dbPath.endsWith('/medicine_platform_demo')) {
    throw new Error(`[SAFETY] Refusing to reset non-demo database: ${DEMO_URI}`);
  }
  if (mongoose.connection.readyState === 1) {
    await mongoose.disconnect();
  }
  await mongoose.connect(DEMO_URI, { serverSelectionTimeoutMS: 5000 });
  const collections = await mongoose.connection.db.listCollections().toArray();
  for (const col of collections) {
    await mongoose.connection.db.collection(col.name).deleteMany({});
  }
  console.log(`[DEMO RESET] Cleared all ${collections.length} collections in ${DEMO_URI}`);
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

