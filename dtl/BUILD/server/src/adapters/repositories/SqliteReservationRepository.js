/**
 * SqliteReservationRepository - Data access adapter for patient holds and dispensations
 */
class SqliteReservationRepository {
  constructor(db) {
    this.db = db;
  }

  getActiveCountForUser(userId) {
    const res = this.db.get(
      `SELECT COUNT(*) as active_count
       FROM reservations
       WHERE user_id = ? AND status IN ('pending', 'confirmed')`,
      [userId]
    );
    return res ? res.active_count : 0;
  }

  create({ id, code, userId, facilityId, medicineId, quantity, holdExpiresAt, createdAt }) {
    return this.db.run(
      `INSERT INTO reservations (id, code, user_id, facility_id, medicine_id, quantity, status, hold_expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
      [id, code, userId, facilityId, medicineId, quantity, holdExpiresAt, createdAt]
    );
  }

  getById(id) {
    return this.db.get(
      `SELECT
         r.*,
         m.brand_name,
         m.generic_name,
         m.composition,
         f.name as facility_name,
         f.address as facility_address,
         f.phone as facility_phone
       FROM reservations r
       JOIN medicines m ON m.id = r.medicine_id
       JOIN facilities f ON f.id = r.facility_id
       WHERE r.id = ?`,
      [id]
    );
  }

  getByUserId(userId) {
    return this.db.all(
      `SELECT
         r.*,
         m.brand_name,
         m.generic_name,
         m.composition,
         m.strength,
         f.name as facility_name,
         f.type as facility_type,
         f.address as facility_address,
         f.phone as facility_phone,
         f.latitude,
         f.longitude
       FROM reservations r
       JOIN medicines m ON m.id = r.medicine_id
       JOIN facilities f ON f.id = r.facility_id
       WHERE r.user_id = ?
       ORDER BY r.created_at DESC`,
      [userId]
    );
  }

  getByFacilityId(facilityId, status = null) {
    let sql = `
      SELECT
        r.*,
        m.brand_name,
        m.generic_name,
        m.composition,
        u.name as patient_name,
        u.phone as patient_phone
      FROM reservations r
      JOIN medicines m ON m.id = r.medicine_id
      JOIN users u ON u.id = r.user_id
      WHERE r.facility_id = ?
    `;
    const params = [facilityId];

    if (status) {
      sql += ' AND r.status = ?';
      params.push(status);
    }

    sql += ' ORDER BY r.created_at DESC';
    return this.db.all(sql, params);
  }

  updateStatus(id, status, fields = {}) {
    let setClause = 'status = ?';
    const params = [status];

    if (fields.confirmed_at) {
      setClause += ', confirmed_at = ?';
      params.push(fields.confirmed_at);
    }
    if (fields.collected_at) {
      setClause += ', collected_at = ?';
      params.push(fields.collected_at);
    }
    if (fields.reject_reason) {
      setClause += ', reject_reason = ?';
      params.push(fields.reject_reason);
    }

    params.push(id);
    return this.db.run(`UPDATE reservations SET ${setClause} WHERE id = ?`, params);
  }

  getExpiredReservations(nowIso) {
    return this.db.all(
      `SELECT r.*, m.brand_name, f.name as facility_name
       FROM reservations r
       JOIN medicines m ON m.id = r.medicine_id
       JOIN facilities f ON f.id = r.facility_id
       WHERE r.status IN ('pending', 'confirmed')
         AND r.hold_expires_at <= ?`,
      [nowIso]
    );
  }

  getFulfillmentStats(facilityId) {
    return this.db.get(
      `SELECT
         COUNT(*) as total,
         SUM(CASE WHEN status = 'collected' THEN 1 ELSE 0 END) as collected,
         SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) as rejected
       FROM reservations
       WHERE facility_id = ?`,
      [facilityId]
    );
  }

  countAll() {
    return this.db.get('SELECT COUNT(*) as count FROM reservations').count;
  }

  countByStatus(status) {
    return this.db.get('SELECT COUNT(*) as count FROM reservations WHERE status = ?', [status]).count;
  }
}

module.exports = SqliteReservationRepository;
