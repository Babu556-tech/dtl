const crypto = require('crypto');
require('../config/constants');
const { User, connectDB } = require('./mongo');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

async function seedAdmin() {
  const username = (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
  const email = (process.env.ADMIN_EMAIL || 'admin@swasthya.gov.in').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!password || password.length < 6) {
    console.error('[SEED_ADMIN] Error: ADMIN_PASSWORD env var (min 6 chars) is required.');
    process.exit(1);
  }

  await connectDB();

  const existing = await User.findOne({ $or: [{ username }, { email }] });
  const password_hash = hashPassword(password);

  if (existing) {
    existing.username = username;
    existing.email = email;
    existing.password_hash = password_hash;
    existing.role = 'admin';
    await existing.save();
    console.log(`[SEED_ADMIN] Updated admin account: ${username} (${email})`);
  } else {
    await User.create({
      id: 'usr-admin-' + Date.now().toString(36),
      username,
      email,
      password_hash,
      name: 'Platform Administrator',
      role: 'admin',
      language: 'en'
    });
    console.log(`[SEED_ADMIN] Created admin account: ${username} (${email})`);
  }

  process.exit(0);
}

seedAdmin().catch((err) => {
  console.error('[SEED_ADMIN] Failed:', err);
  process.exit(1);
});

