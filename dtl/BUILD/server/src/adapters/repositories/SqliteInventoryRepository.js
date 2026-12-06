/**
 * SqliteInventoryRepository - Data access adapter for inventory & services
 */
class SqliteInventoryRepository {
  constructor(db) {
    this.db = db;
  }

  getInventoryByMedicineIds(medicineIds, facilityType = null, inStockOnly = false) {
    if (!medicineIds || medicineIds.length === 0) return [];
    const placeholders = medicineIds.map(() => '?').join(',');

    let querySql = `
      SELECT
        i.id as inventory_id,
        i.status,
        i.quantity,
        i.reserved_quantity,
        i.last_updated,
        m.id as medicine_id,
        m.brand_name,
        m.generic_name,
        m.composition,
        m.strength,
        m.form,
        m.generic_group_id,
        f.id as facility_id,
        f.name as facility_name,
        f.type as facility_type,
        f.address as facility_address,
        f.latitude as facility_latitude,
        f.longitude as facility_longitude,
        f.phone as facility_phone,
        f.hours as facility_hours,
        f.reliability_score
      FROM inventory i
      JOIN medicines m ON m.id = i.medicine_id
      JOIN facilities f ON f.id = i.facility_id
      WHERE i.medicine_id IN (${placeholders})
        AND f.status = 'verified'
    `;

    const params = [...medicineIds];

    if (facilityType) {
      querySql += ' AND f.type = ?';
      params.push(facilityType);
    }

    if (inStockOnly) {
      querySql += " AND i.status != 'out_of_stock'";
    }

    return this.db.all(querySql, params);
  }

  getSameMedicineInOtherFacilities(medicineId) {
    return this.db.all(
      `SELECT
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
       FROM inventory i
       JOIN facilities f ON f.id = i.facility_id
       WHERE i.medicine_id = ?
         AND i.status IN ('in_stock', 'low')
         AND f.status = 'verified'`,
      [medicineId]
    );
  }

  getFacilityInventory(facilityId) {
    return this.db.all(
      `SELECT
         i.id as inventory_id,
         i.status,
         i.quantity,
         i.reserved_quantity,
         i.last_updated,
         m.id as medicine_id,
         m.brand_name,
         m.generic_name,
         m.composition,
         m.strength,
         m.form,
         u.name as updated_by_name
       FROM inventory i
       JOIN medicines m ON m.id = i.medicine_id
       LEFT JOIN users u ON u.id = i.updated_by
       WHERE i.facility_id = ?
       ORDER BY m.brand_name ASC`,
      [facilityId]
    );
  }

  getByFacilityAndMedicine(facilityId, medicineId) {
    return this.db.get(
      'SELECT * FROM inventory WHERE facility_id = ? AND medicine_id = ?',
      [facilityId, medicineId]
    );
  }

  upsertStock({ facilityId, medicineId, status, quantity, userId, now }) {
    return this.db.transaction(() => {
      const existing = this.getByFacilityAndMedicine(facilityId, medicineId);
      const oldStatus = existing ? existing.status : null;
      let inventoryId = existing ? existing.id : 'inv-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);

      if (existing) {
        this.db.run(
          `UPDATE inventory
           SET status = ?, quantity = ?, updated_by = ?, last_updated = ?
           WHERE id = ?`,
          [status, quantity !== undefined ? quantity : existing.quantity, userId, now, existing.id]
        );
      } else {
        this.db.run(
          `INSERT INTO inventory (id, facility_id, medicine_id, status, quantity, reserved_quantity, updated_by, last_updated)
           VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
          [inventoryId, facilityId, medicineId, status, quantity || null, userId, now]
        );
      }

      this.db.run(
        `INSERT INTO inventory_history (inventory_id, old_status, new_status, changed_by, source, changed_at)
         VALUES (?, ?, ?, ?, 'dashboard', ?)`,
        [inventoryId, oldStatus, status, userId, now]
      );

      return { inventoryId, oldStatus, status, quantity: quantity !== undefined ? quantity : (existing ? existing.quantity : null) };
    });
  }

  bulkConfirmFresh(facilityId, userId, now) {
    return this.db.transaction(() => {
      this.db.run(
        'UPDATE inventory SET last_updated = ?, updated_by = ? WHERE facility_id = ?',
        [now, userId, facilityId]
      );
    });
  }

  bulkUpdateItems(facilityId, updates, userId, now) {
    const restockedItems = [];
    this.db.transaction(() => {
      for (const item of updates) {
        const existing = this.getByFacilityAndMedicine(facilityId, item.medicine_id);
        if (existing) {
          const oldStatus = existing.status;
          this.db.run(
            'UPDATE inventory SET status = ?, quantity = ?, updated_by = ?, last_updated = ? WHERE id = ?',
            [item.status, item.quantity !== undefined ? item.quantity : existing.quantity, userId, now, existing.id]
          );
          this.db.run(
            'INSERT INTO inventory_history (inventory_id, old_status, new_status, changed_by, source, changed_at) VALUES (?, ?, ?, ?, ?, ?)',
            [existing.id, oldStatus, item.status, userId, 'dashboard', now]
          );

          if (oldStatus === 'out_of_stock' && item.status === 'in_stock') {
            restockedItems.push(item.medicine_id);
          }
        }
      }
    });
    return restockedItems;
  }

  importRows(facilityId, rows, userId, now) {
    let processed = 0;
    this.db.transaction(() => {
      for (const row of rows) {
        let med = null;
        if (row.medicine_id) {
          med = this.db.get('SELECT id FROM medicines WHERE id = ?', [row.medicine_id]);
        } else if (row.brand_name) {
          med = this.db.get('SELECT id FROM medicines WHERE LOWER(brand_name) = ?', [row.brand_name.toLowerCase().trim()]);
        }

        if (med) {
          const status = ['in_stock', 'low', 'out_of_stock'].includes(row.status) ? row.status : 'in_stock';
          const quantity = parseInt(row.quantity, 10) || null;

          const existing = this.getByFacilityAndMedicine(facilityId, med.id);
          if (existing) {
            this.db.run(
              'UPDATE inventory SET status = ?, quantity = ?, updated_by = ?, last_updated = ? WHERE id = ?',
              [status, quantity, userId, now, existing.id]
            );
            this.db.run(
              'INSERT INTO inventory_history (inventory_id, old_status, new_status, changed_by, source, changed_at) VALUES (?, ?, ?, ?, ?, ?)',
              [existing.id, existing.status, status, userId, 'csv', now]
            );
          } else {
            const newId = 'inv-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
            this.db.run(
              'INSERT INTO inventory (id, facility_id, medicine_id, status, quantity, reserved_quantity, updated_by, last_updated) VALUES (?, ?, ?, ?, ?, 0, ?, ?)',
              [newId, facilityId, med.id, status, quantity, userId, now]
            );
            this.db.run(
              'INSERT INTO inventory_history (inventory_id, old_status, new_status, changed_by, source, changed_at) VALUES (?, NULL, ?, ?, ?, ?)',
              [newId, status, userId, 'csv', now]
            );
          }
          processed++;
        }
      }
    });
    return processed;
  }

  getFacilityServices(facilityId) {
    return this.db.all(
      `SELECT fs.*, s.name, s.category
       FROM facility_services fs
       JOIN services s ON s.id = fs.service_id
       WHERE fs.facility_id = ?`,
      [facilityId]
    );
  }

  searchServices(query) {
    let querySql = `
      SELECT
        fs.facility_id,
        fs.service_id,
        fs.available,
        fs.price,
        fs.last_updated,
        s.name as service_name,
        s.category as service_category,
        f.name as facility_name,
        f.type as facility_type,
        f.address as facility_address,
        f.latitude as facility_latitude,
        f.longitude as facility_longitude,
        f.phone as facility_phone,
        f.hours as facility_hours,
        f.reliability_score
      FROM facility_services fs
      JOIN services s ON s.id = fs.service_id
      JOIN facilities f ON f.id = fs.facility_id
      WHERE f.status = 'verified' AND fs.available = 1
    `;
    const params = [];
    if (query) {
      querySql += ' AND (LOWER(s.name) LIKE ? OR LOWER(s.category) LIKE ?)';
      params.push(`%${query}%`, `%${query}%`);
    }
    return this.db.all(querySql, params);
  }

  updateService(facilityId, serviceId, available, price, now) {
    const existing = this.db.get(
      'SELECT * FROM facility_services WHERE facility_id = ? AND service_id = ?',
      [facilityId, serviceId]
    );

    if (existing) {
      return this.db.run(
        'UPDATE facility_services SET available = ?, price = ?, last_updated = ? WHERE facility_id = ? AND service_id = ?',
        [available ? 1 : 0, price !== undefined ? price : existing.price, now, facilityId, serviceId]
      );
    } else {
      return this.db.run(
        'INSERT INTO facility_services (facility_id, service_id, available, price, last_updated) VALUES (?, ?, ?, ?, ?)',
        [facilityId, serviceId, available ? 1 : 0, price || 0, now]
      );
    }
  }

  getChangeHistory(facilityId, limit = 60) {
    return this.db.all(
      `SELECT 
         h.id,
         h.old_status,
         h.new_status,
         h.source,
         h.changed_at,
         u.name as changed_by_name,
         m.brand_name,
         m.generic_name
       FROM inventory_history h
       JOIN inventory i ON i.id = h.inventory_id
       JOIN medicines m ON m.id = i.medicine_id
       LEFT JOIN users u ON u.id = h.changed_by
       WHERE i.facility_id = ?
       ORDER BY h.changed_at DESC
       LIMIT ?`,
      [facilityId, limit]
    );
  }

  reserveStock(inventoryId, quantity) {
    return this.db.run(
      'UPDATE inventory SET reserved_quantity = reserved_quantity + ? WHERE id = ?',
      [quantity, inventoryId]
    );
  }

  releaseReservedStock(facilityId, medicineId, quantity) {
    return this.db.run(
      `UPDATE inventory
       SET reserved_quantity = MAX(0, reserved_quantity - ?)
       WHERE facility_id = ? AND medicine_id = ?`,
      [quantity, facilityId, medicineId]
    );
  }

  decrementAndRelease(facilityId, medicineId, quantity, timestamp) {
    return this.db.run(
      `UPDATE inventory
       SET quantity = CASE WHEN quantity IS NOT NULL THEN MAX(0, quantity - ?) ELSE NULL END,
           reserved_quantity = MAX(0, reserved_quantity - ?),
           last_updated = ?
       WHERE facility_id = ? AND medicine_id = ?`,
      [quantity, quantity, timestamp, facilityId, medicineId]
    );
  }

  countAll() {
    return this.db.get('SELECT COUNT(*) as count FROM inventory').count;
  }

  countFresh(cutoffIso) {
    return this.db.get('SELECT COUNT(*) as count FROM inventory WHERE last_updated >= ?', [cutoffIso]).count;
  }
}

module.exports = SqliteInventoryRepository;
