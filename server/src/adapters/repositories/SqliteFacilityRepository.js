/**
 * SqliteFacilityRepository - Data access adapter for facilities
 */
class SqliteFacilityRepository {
  constructor(db) {
    this.db = db;
  }

  getById(id) {
    return this.db.get('SELECT * FROM facilities WHERE id = ?', [id]);
  }

  getAll(statusFilter = null) {
    let sql = 'SELECT * FROM facilities';
    const params = [];
    if (statusFilter) {
      sql += ' WHERE status = ?';
      params.push(statusFilter);
    }
    sql += ' ORDER BY verified_at DESC, name ASC';
    return this.db.all(sql, params);
  }

  getVerified(type = null) {
    let sql = "SELECT * FROM facilities WHERE status = 'verified'";
    const params = [];
    if (type) {
      sql += ' AND type = ?';
      params.push(type);
    }
    return this.db.all(sql, params);
  }

  getUserFacilities(userId, isAdmin = false) {
    return this.db.all(
      `SELECT f.*, fs.staff_role
       FROM facilities f
       LEFT JOIN facility_staff fs ON fs.facility_id = f.id
       WHERE fs.user_id = ? OR ? = 1`,
      [userId, isAdmin ? 1 : 0]
    );
  }

  getStaffRecord(userId, facilityId) {
    return this.db.get(
      'SELECT * FROM facility_staff WHERE user_id = ? AND facility_id = ?',
      [userId, facilityId]
    );
  }

  addStaffMapping(userId, facilityId, staffRole = 'editor') {
    return this.db.run(
      'INSERT OR IGNORE INTO facility_staff (user_id, facility_id, staff_role) VALUES (?, ?, ?)',
      [userId, facilityId, staffRole]
    );
  }

  verifyFacility(id, verifiedAt) {
    return this.db.run("UPDATE facilities SET status = 'verified', verified_at = ? WHERE id = ?", [verifiedAt, id]);
  }

  suspendFacility(id) {
    return this.db.run("UPDATE facilities SET status = 'suspended' WHERE id = ?", [id]);
  }

  updateHours(id, hoursJson) {
    return this.db.run('UPDATE facilities SET hours = ? WHERE id = ?', [hoursJson, id]);
  }

  updateReliabilityScore(id, score) {
    return this.db.run('UPDATE facilities SET reliability_score = ? WHERE id = ?', [score, id]);
  }

  getStaleFacilities(cutoffIso) {
    return this.db.all(
      `SELECT
         f.id,
         f.name,
         f.type,
         f.address,
         f.phone,
         f.reliability_score,
         MAX(i.last_updated) as latest_stock_update,
         COUNT(i.id) as total_items,
         SUM(CASE WHEN i.last_updated < ? THEN 1 ELSE 0 END) as stale_items
       FROM facilities f
       LEFT JOIN inventory i ON i.facility_id = f.id
       WHERE f.status = 'verified'
       GROUP BY f.id
       HAVING latest_stock_update < ? OR latest_stock_update IS NULL`,
      [cutoffIso, cutoffIso]
    );
  }

  countAll() {
    return this.db.get('SELECT COUNT(*) as count FROM facilities').count;
  }

  countByStatus(status) {
    return this.db.get('SELECT COUNT(*) as count FROM facilities WHERE status = ?', [status]).count;
  }
}

module.exports = SqliteFacilityRepository;
