/**
 * SqliteUserRepository - Data access adapter for users and OTP authentications
 */
class SqliteUserRepository {
  constructor(db) {
    this.db = db;
  }

  getById(id) {
    return this.db.get('SELECT * FROM users WHERE id = ?', [id]);
  }

  getByPhone(phone) {
    return this.db.get('SELECT * FROM users WHERE phone = ?', [phone]);
  }

  findByClerkOrEmailOrPhone(clerkId, email, phone) {
    return this.db.get(
      'SELECT * FROM users WHERE clerk_id = ? OR email = ? OR phone = ?',
      [clerkId, email || '__none__', phone]
    );
  }

  createUser({ id, phone, name, email = null, clerk_id = null, role = 'patient', language = 'en', created_at }) {
    this.db.run(
      'INSERT INTO users (id, clerk_id, email, phone, name, role, language, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [id, clerk_id, email, phone, name, role, language, created_at]
    );
    return this.getById(id);
  }

  updateUser(id, { clerk_id, email, name, role }) {
    this.db.run(
      'UPDATE users SET clerk_id = COALESCE(?, clerk_id), email = COALESCE(?, email), name = COALESCE(?, name), role = CASE WHEN role = "admin" THEN "admin" ELSE COALESCE(?, role) END WHERE id = ?',
      [clerk_id || null, email || null, name || null, role || null, id]
    );
    return this.getById(id);
  }

  saveOtpAttempt(phone, otp, expiresAt, nowIso) {
    return this.db.run(
      `INSERT INTO otp_attempts (phone, otp, expires_at, attempts, created_at)
       VALUES (?, ?, ?, 0, ?)
       ON CONFLICT(phone) DO UPDATE SET otp = ?, expires_at = ?, attempts = 0, created_at = ?`,
      [phone, otp, expiresAt, nowIso, otp, expiresAt, nowIso]
    );
  }

  getOtpAttempt(phone) {
    return this.db.get('SELECT * FROM otp_attempts WHERE phone = ?', [phone]);
  }

  incrementOtpAttempts(phone) {
    return this.db.run('UPDATE otp_attempts SET attempts = attempts + 1 WHERE phone = ?', [phone]);
  }

  deleteOtpAttempt(phone) {
    return this.db.run('DELETE FROM otp_attempts WHERE phone = ?', [phone]);
  }
}

module.exports = SqliteUserRepository;
