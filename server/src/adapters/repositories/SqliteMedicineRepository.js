/**
 * SqliteMedicineRepository - Concrete implementation of medicine data access
 */
class SqliteMedicineRepository {
  constructor(db) {
    this.db = db;
  }

  getById(id) {
    return this.db.get('SELECT * FROM medicines WHERE id = ?', [id]);
  }

  searchByNameOrAlias(query, limit = 10) {
    if (!query) {
      return this.db.all('SELECT * FROM medicines LIMIT ?', [limit]);
    }
    const q = `%${query.trim().toLowerCase()}%`;
    return this.db.all(
      `SELECT DISTINCT m.*
       FROM medicines m
       LEFT JOIN medicine_aliases ma ON ma.medicine_id = m.id
       WHERE LOWER(m.brand_name) LIKE ?
          OR LOWER(m.generic_name) LIKE ?
          OR LOWER(m.composition) LIKE ?
          OR LOWER(ma.alias) LIKE ?
       LIMIT ?`,
      [q, q, q, q, limit]
    );
  }

  getSuggestions(query, limit = 6) {
    const q = `%${query.trim().toLowerCase()}%`;
    const medicines = this.db.all(
      `SELECT DISTINCT m.id, m.brand_name, m.generic_name, m.strength, m.form, 'medicine' as type
       FROM medicines m
       WHERE LOWER(m.brand_name) LIKE ? OR LOWER(m.generic_name) LIKE ? OR LOWER(m.composition) LIKE ?
       LIMIT ?`,
      [q, q, q, limit]
    );

    const aliases = this.db.all(
      `SELECT DISTINCT m.id, m.brand_name, m.generic_name, ma.alias, ma.language, 'alias' as type
       FROM medicine_aliases ma
       JOIN medicines m ON m.id = ma.medicine_id
       WHERE LOWER(ma.alias) LIKE ?
       LIMIT ?`,
      [q, limit]
    );

    return [...medicines, ...aliases];
  }

  getGenericGroupById(groupId) {
    if (!groupId) return null;
    return this.db.get('SELECT * FROM generic_groups WHERE id = ?', [groupId]);
  }

  getGenericAlternatives(groupId, currentMedicineId) {
    return this.db.all(
      `SELECT
         m.id as medicine_id,
         m.brand_name,
         m.generic_name,
         m.composition,
         m.strength,
         m.form,
         i.id as inventory_id,
         i.status,
         i.quantity,
         i.last_updated,
         f.id as facility_id,
         f.name as facility_name,
         f.type as facility_type,
         f.address as facility_address,
         f.latitude,
         f.longitude,
         f.phone,
         f.reliability_score
       FROM medicines m
       JOIN inventory i ON i.medicine_id = m.id
       JOIN facilities f ON f.id = i.facility_id
       WHERE m.generic_group_id = ?
         AND m.id != ?
         AND i.status IN ('in_stock', 'low')
         AND f.status = 'verified'`,
      [groupId, currentMedicineId]
    );
  }

  addMedicine({ id, brand_name, generic_name, composition, strength, form, generic_group_id, aliases = [] }) {
    return this.db.transaction(() => {
      this.db.run(
        'INSERT INTO medicines (id, brand_name, generic_name, composition, strength, form, generic_group_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [id, brand_name, generic_name, composition, strength || '', form || 'tablet', generic_group_id || null]
      );

      if (Array.isArray(aliases)) {
        for (const aliasItem of aliases) {
          const aliasId = 'ali-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
          this.db.run(
            'INSERT INTO medicine_aliases (id, medicine_id, alias, language) VALUES (?, ?, ?, ?)',
            [aliasId, id, aliasItem.alias, aliasItem.language || 'en']
          );
        }
      }
      return id;
    });
  }

  countAll() {
    return this.db.get('SELECT COUNT(*) as count FROM medicines').count;
  }
}

module.exports = SqliteMedicineRepository;
