/**
 * SqliteTrustRepository - Data access adapter for feedback, reports, stock alerts, notifications and audit logs
 */
class SqliteTrustRepository {
  constructor(db) {
    this.db = db;
  }

  submitFeedback({ id, userId, facilityId, reservationId, wasAvailable, rating, comment, createdAt }) {
    return this.db.run(
      `INSERT INTO feedback (id, user_id, facility_id, reservation_id, was_available, rating, comment, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, userId, facilityId, reservationId || null, wasAvailable ? 1 : 0, rating || 5, comment || null, createdAt]
    );
  }

  getFeedbackStats(facilityId) {
    return this.db.get(
      `SELECT
         COUNT(*) as total,
         SUM(CASE WHEN was_available = 1 THEN 1 ELSE 0 END) as positive,
         AVG(rating) as avg_rating
       FROM feedback
       WHERE facility_id = ?`,
      [facilityId]
    );
  }

  submitReport({ id, userId, facilityId, medicineId, reason, createdAt }) {
    return this.db.run(
      `INSERT INTO reports (id, user_id, facility_id, medicine_id, reason, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'open', ?)`,
      [id, userId, facilityId, medicineId || null, reason, createdAt]
    );
  }

  getOpenReportsCount(facilityId) {
    const res = this.db.get(
      "SELECT COUNT(*) as open_reports FROM reports WHERE facility_id = ? AND status = 'open'",
      [facilityId]
    );
    return res ? res.open_reports : 0;
  }

  listReports(status = null) {
    let sql = `
      SELECT
        r.*,
        u.name as user_name,
        u.phone as user_phone,
        f.name as facility_name,
        m.brand_name as medicine_name
      FROM reports r
      JOIN facilities f ON f.id = r.facility_id
      LEFT JOIN users u ON u.id = r.user_id
      LEFT JOIN medicines m ON m.id = r.medicine_id
    `;
    const params = [];

    if (status) {
      sql += ' WHERE r.status = ?';
      params.push(status);
    }

    sql += ' ORDER BY r.created_at DESC';
    return this.db.all(sql, params);
  }

  resolveReport(id, action) {
    return this.db.run('UPDATE reports SET status = ? WHERE id = ?', [action, id]);
  }

  createStockAlert({ id, userId, medicineId, facilityId, createdAt }) {
    return this.db.run(
      `INSERT INTO stock_alerts (id, user_id, medicine_id, facility_id, active, created_at)
       VALUES (?, ?, ?, ?, 1, ?)`,
      [id, userId, medicineId, facilityId || null, createdAt]
    );
  }

  deleteStockAlert(id, userId) {
    return this.db.run('DELETE FROM stock_alerts WHERE id = ? AND user_id = ?', [id, userId]);
  }

  getWaitingAlerts(facilityId, medicineId) {
    return this.db.all(
      `SELECT sa.id, sa.user_id, u.phone, u.name, m.brand_name, f.name as facility_name
       FROM stock_alerts sa
       JOIN users u ON u.id = sa.user_id
       JOIN medicines m ON m.id = sa.medicine_id
       JOIN facilities f ON f.id = ?
       WHERE sa.medicine_id = ?
         AND (sa.facility_id IS NULL OR sa.facility_id = ?)
         AND sa.active = 1`,
      [facilityId, medicineId, facilityId]
    );
  }

  fulfillAlert(id) {
    return this.db.run('UPDATE stock_alerts SET active = 0 WHERE id = ?', [id]);
  }

  saveNotification({ id, userId, type, channel = 'sms', payload, status = 'sent', sentAt }) {
    const payloadStr = typeof payload === 'string' ? payload : JSON.stringify(payload);
    return this.db.run(
      'INSERT INTO notifications (id, user_id, type, channel, payload, status, sent_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id, userId, type, channel, payloadStr, status, sentAt]
    );
  }

  getUserNotifications(userId, limit = 50) {
    return this.db.all(
      'SELECT * FROM notifications WHERE user_id = ? ORDER BY sent_at DESC LIMIT ?',
      [userId, limit]
    ).map(n => ({
      ...n,
      payload: JSON.parse(n.payload || '{}')
    }));
  }

  recordAuditLog({ actorId, action, entity, entityId, details, createdAt }) {
    const detailsStr = typeof details === 'string' ? details : JSON.stringify(details || {});
    return this.db.run(
      `INSERT INTO audit_log (actor_id, action, entity, entity_id, details, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [actorId || null, action, entity, entityId || null, detailsStr, createdAt]
    );
  }

  getAuditLogs(limit = 100) {
    return this.db.all(
      `SELECT a.*, u.name as actor_name, u.role as actor_role
       FROM audit_log a
       LEFT JOIN users u ON u.id = a.actor_id
       ORDER BY a.created_at DESC
       LIMIT ?`,
      [limit]
    ).map(l => ({
      ...l,
      details: JSON.parse(l.details || '{}')
    }));
  }

  countFeedback() {
    return this.db.get('SELECT COUNT(*) as count FROM feedback').count;
  }

  countPositiveFeedback() {
    return this.db.get('SELECT COUNT(*) as count FROM feedback WHERE was_available = 1').count;
  }

  countOpenReports() {
    return this.db.get("SELECT COUNT(*) as count FROM reports WHERE status = 'open'").count;
  }
}

module.exports = SqliteTrustRepository;
