/**
 * Schema - Database tables and indexing definitions
 */
function initSchema(db) {
  db.exec(`
    -- 1. Users
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      phone TEXT UNIQUE NOT NULL,
      name TEXT,
      role TEXT NOT NULL CHECK(role IN ('patient', 'staff', 'admin')),
      language TEXT DEFAULT 'en' CHECK(language IN ('en', 'kn', 'hi')),
      created_at TEXT NOT NULL
    );

    -- 2. OTP Verification table
    CREATE TABLE IF NOT EXISTS otp_attempts (
      phone TEXT PRIMARY KEY,
      otp TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      attempts INTEGER DEFAULT 0,
      created_at TEXT NOT NULL
    );

    -- 3. Facilities
    CREATE TABLE IF NOT EXISTS facilities (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('govt_hospital', 'phc', 'chc', 'jan_aushadhi', 'private_pharmacy', 'diagnostic_center')),
      address TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      phone TEXT NOT NULL,
      hours TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('pending', 'verified', 'suspended')),
      reliability_score REAL NOT NULL DEFAULT 85.0,
      verified_at TEXT
    );

    -- 4. Facility Staff mapping
    CREATE TABLE IF NOT EXISTS facility_staff (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      facility_id TEXT NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
      staff_role TEXT NOT NULL CHECK(staff_role IN ('owner', 'editor')),
      PRIMARY KEY (user_id, facility_id)
    );

    -- 5. Generic Groups
    CREATE TABLE IF NOT EXISTS generic_groups (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT
    );

    -- 6. Master Medicines
    CREATE TABLE IF NOT EXISTS medicines (
      id TEXT PRIMARY KEY,
      brand_name TEXT NOT NULL,
      generic_name TEXT NOT NULL,
      composition TEXT NOT NULL,
      strength TEXT NOT NULL,
      form TEXT NOT NULL CHECK(form IN ('tablet', 'syrup', 'injection', 'ointment', 'capsule', 'inhaler', 'other')),
      generic_group_id TEXT REFERENCES generic_groups(id)
    );

    -- 7. Medicine Aliases
    CREATE TABLE IF NOT EXISTS medicine_aliases (
      id TEXT PRIMARY KEY,
      medicine_id TEXT NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
      alias TEXT NOT NULL,
      language TEXT NOT NULL
    );

    -- 8. Inventory
    CREATE TABLE IF NOT EXISTS inventory (
      id TEXT PRIMARY KEY,
      facility_id TEXT NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
      medicine_id TEXT NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
      status TEXT NOT NULL CHECK(status IN ('in_stock', 'low', 'out_of_stock')),
      quantity INTEGER,
      reserved_quantity INTEGER DEFAULT 0,
      updated_by TEXT REFERENCES users(id),
      last_updated TEXT NOT NULL,
      UNIQUE(facility_id, medicine_id)
    );

    -- 9. Inventory History Audit
    CREATE TABLE IF NOT EXISTS inventory_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      inventory_id TEXT NOT NULL REFERENCES inventory(id) ON DELETE CASCADE,
      old_status TEXT,
      new_status TEXT NOT NULL,
      changed_by TEXT REFERENCES users(id),
      source TEXT NOT NULL CHECK(source IN ('dashboard', 'csv', 'sms', 'system')),
      changed_at TEXT NOT NULL
    );

    -- 10. Diagnostic Services Catalog
    CREATE TABLE IF NOT EXISTS services (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL
    );

    -- 11. Facility Services
    CREATE TABLE IF NOT EXISTS facility_services (
      facility_id TEXT NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
      service_id TEXT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
      available INTEGER NOT NULL DEFAULT 1,
      price REAL,
      last_updated TEXT NOT NULL,
      PRIMARY KEY (facility_id, service_id)
    );

    -- 12. Reservations
    CREATE TABLE IF NOT EXISTS reservations (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      facility_id TEXT NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
      medicine_id TEXT NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
      quantity INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL CHECK(status IN ('pending', 'confirmed', 'rejected', 'cancelled', 'expired', 'collected')),
      reject_reason TEXT,
      hold_expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      confirmed_at TEXT,
      collected_at TEXT
    );

    -- 13. Feedback
    CREATE TABLE IF NOT EXISTS feedback (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      facility_id TEXT NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
      reservation_id TEXT REFERENCES reservations(id),
      was_available INTEGER NOT NULL CHECK(was_available IN (0, 1)),
      rating INTEGER CHECK(rating BETWEEN 1 AND 5),
      comment TEXT,
      created_at TEXT NOT NULL
    );

    -- 14. Reports
    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      facility_id TEXT NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
      medicine_id TEXT REFERENCES medicines(id),
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'resolved', 'dismissed')),
      created_at TEXT NOT NULL
    );

    -- 15. Stock Alerts
    CREATE TABLE IF NOT EXISTS stock_alerts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      medicine_id TEXT NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
      facility_id TEXT REFERENCES facilities(id) ON DELETE CASCADE,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    -- 16. Notifications Dispatch Log
    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      channel TEXT NOT NULL CHECK(channel IN ('sms', 'push', 'whatsapp')),
      payload TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'sent',
      attempts INTEGER DEFAULT 1,
      sent_at TEXT NOT NULL
    );

    -- 17. Audit Log
    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id TEXT REFERENCES users(id),
      action TEXT NOT NULL,
      entity TEXT NOT NULL,
      entity_id TEXT,
      details TEXT,
      created_at TEXT NOT NULL
    );

    -- Indexes
    CREATE INDEX IF NOT EXISTS idx_inventory_facility ON inventory(facility_id);
    CREATE INDEX IF NOT EXISTS idx_inventory_medicine ON inventory(medicine_id);
    CREATE INDEX IF NOT EXISTS idx_inventory_status ON inventory(status);
    CREATE INDEX IF NOT EXISTS idx_medicines_generic ON medicines(generic_name);
    CREATE INDEX IF NOT EXISTS idx_medicines_brand ON medicines(brand_name);
    CREATE INDEX IF NOT EXISTS idx_medicine_aliases ON medicine_aliases(alias);
    CREATE INDEX IF NOT EXISTS idx_reservations_status_expiry ON reservations(status, hold_expires_at);
    CREATE INDEX IF NOT EXISTS idx_reservations_user ON reservations(user_id);
    CREATE INDEX IF NOT EXISTS idx_reservations_facility ON reservations(facility_id);
    CREATE INDEX IF NOT EXISTS idx_feedback_facility ON feedback(facility_id);
  `);

  try { db.exec('ALTER TABLE users ADD COLUMN clerk_id TEXT;'); } catch (_) {}
  try { db.exec('ALTER TABLE users ADD COLUMN email TEXT;'); } catch (_) {}
}

module.exports = { initSchema };
