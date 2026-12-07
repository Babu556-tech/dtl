const { Inventory, InventoryHistory, Medicine, Facility, Service, FacilityService, StockAlert, AuditLog } = require('../../db/mongo');
const Notifier = require('../notifications/notifier');
const { FRESHNESS } = require('../../config/constants');
const { calculateFreshness } = require('../../domain/availability');
const { validateOpeningHoursInput } = require('../../domain/openingHours');

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getFreshnessStatus(lastVerifiedAt) {
  return calculateFreshness(lastVerifiedAt).state;
}

const inventoryController = {
  // List all medicines for autocomplete / selection
  async getAllMedicines(req, res) {
    try {
      const q = (req.query.q || '').trim();
      let query = {};
      if (q) {
        const regex = new RegExp(escapeRegex(q), 'i');
        query = {
          $or: [
            { brand_name: regex },
            { generic_name: regex },
            { composition: regex },
            { 'aliases.alias': regex }
          ]
        };
      }
      const medicines = await Medicine.find(query).limit(50).lean();
      return res.json({ medicines });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Add medicine to facility inventory (supports picking existing or creating custom medicine)
  async addItem(req, res) {
    try {
      const facilityId = req.params.id;
      let { medicine_id, brand_name, generic_name, composition, strength, form, status = 'in_stock', quantity, unit_price, batch_number } = req.body;
      const userId = req.user ? req.user.id : null;
      const now = new Date();

      if (!facilityId) {
        return res.status(400).json({ error: { code: 'INVALID_FACILITY', message: 'Facility ID is required' } });
      }

      // If medicine_id not provided, find by brand_name or create new medicine
      if (!medicine_id) {
        if (!brand_name || !brand_name.trim()) {
          return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Medicine name or medicine_id is required' } });
        }
        const cleanBrand = brand_name.trim();
        const escapedBrand = escapeRegex(cleanBrand);
        let med = await Medicine.findOne({
          $or: [
            { brand_name: new RegExp(`^${escapedBrand}$`, 'i') },
            { generic_name: new RegExp(`^${escapedBrand}$`, 'i') }
          ]
        });

        if (!med) {
          const medId = 'med-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
          med = await Medicine.create({
            id: medId,
            brand_name: cleanBrand,
            generic_name: generic_name && generic_name.trim() ? generic_name.trim() : cleanBrand,
            composition: composition && composition.trim() ? composition.trim() : (generic_name ? generic_name.trim() : cleanBrand),
            strength: strength && strength.trim() ? strength.trim() : 'Standard',
            form: form && ['tablet', 'syrup', 'injection', 'ointment', 'capsule', 'inhaler', 'other'].includes(form) ? form : 'tablet'
          });
        }
        medicine_id = med.id;
      }

      // Check if this medicine already exists in facility inventory
      let inv = await Inventory.findOne({ facility_id: facilityId, medicine_id });
      if (inv) {
        inv.status = status;
        if (quantity !== undefined && quantity !== null) inv.quantity = Number(quantity);
        if (unit_price !== undefined && unit_price !== null) inv.unit_price = Number(unit_price);
        if (batch_number) inv.batch_number = batch_number;
        inv.last_updated = now;
        inv.last_verified_at = now;
        inv.verification_method = 'manual';
        inv.verified_by = userId;
        inv.updated_by = userId;
        inv.version = (inv.version || 1) + 1;
        await inv.save();
      } else {
        const invId = 'inv-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
        inv = await Inventory.create({
          id: invId,
          facility_id: facilityId,
          medicine_id,
          status,
          quantity: quantity !== undefined && quantity !== null ? Number(quantity) : null,
          unit_price: unit_price !== undefined && unit_price !== null ? Number(unit_price) : null,
          batch_number: batch_number || null,
          reserved_quantity: 0,
          updated_by: userId,
          last_updated: now,
          last_verified_at: now,
          verification_method: 'manual',
          verified_by: userId,
          version: 1
        });
      }

      const med = await Medicine.findOne({ id: medicine_id }).lean();
      return res.status(201).json({
        success: true,
        message: 'Medicine added to inventory successfully',
        item: {
          inventory_id: inv.id,
          medicine_id,
          brand_name: med ? med.brand_name : brand_name,
          generic_name: med ? med.generic_name : '',
          composition: med ? med.composition : '',
          form: med ? med.form : 'tablet',
          status: inv.status,
          quantity: inv.quantity,
          unit_price: inv.unit_price,
          last_updated: inv.last_updated
        }
      });
    } catch (err) {
      console.error('[INVENTORY] Add item error:', err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Delete medicine from facility inventory
  async deleteItem(req, res) {
    try {
      const { id: facilityId, medicineId } = req.params;
      const result = await Inventory.deleteOne({ facility_id: facilityId, medicine_id: medicineId });
      if (result.deletedCount === 0) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Inventory item not found' } });
      }
      return res.json({ success: true, message: 'Item removed from inventory' });
    } catch (err) {
      console.error('[INVENTORY] Delete item error:', err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Get all inventory items for a facility
  async getFacilityInventory(req, res) {
    try {
      const facilityId = req.params.id;

      const items = await Inventory.find({ facility_id: facilityId }).lean();
      const medicineIds = items.map(i => i.medicine_id);
      const medicines = await Medicine.find({ id: { $in: medicineIds } }).lean();
      const medMap = new Map(medicines.map(m => [m.id, m]));

      const formatted = items.map(r => {
        const med = medMap.get(r.medicine_id) || {};
        const verifiedAt = r.last_verified_at || null;
        const freshness = getFreshnessStatus(verifiedAt);
        const ageHours = verifiedAt ? Math.round((Date.now() - new Date(verifiedAt).getTime()) / 3600000) : null;
        return {
          inventory_id: r.id,
          status: r.status,
          quantity: r.quantity,
          reserved_quantity: r.reserved_quantity,
          unit_price: r.unit_price ?? med.price ?? null,
          batch_number: r.batch_number || null,
          last_updated: r.last_updated,
          last_verified_at: verifiedAt,
          verification_method: r.verification_method || null,
          verified_by: r.verified_by || null,
          version: r.version || 1,
          medicine_id: r.medicine_id,
          brand_name: med.brand_name || 'Unknown',
          generic_name: med.generic_name || '',
          composition: med.composition || '',
          strength: med.strength || '',
          form: med.form || 'tablet',
          freshness,
          age_hours: ageHours,
          is_stale: freshness === 'stale'
        };
      });

      formatted.sort((a, b) => a.brand_name.localeCompare(b.brand_name));

      const stats = {
        total: formatted.length,
        in_stock: formatted.filter(i => i.status === 'in_stock').length,
        low: formatted.filter(i => i.status === 'low').length,
        out_of_stock: formatted.filter(i => i.status === 'out_of_stock').length,
        stale_count: formatted.filter(i => i.is_stale).length
      };

      return res.json({ stats, items: formatted });
    } catch (err) {
      console.error('[INVENTORY] Get error:', err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Update a single medicine's stock status & count
  async updateStock(req, res) {
    try {
      const { id: facilityId, medicineId } = req.params;
      const { status, quantity } = req.body;
      const userId = req.user ? req.user.id : null;

      if (!status || !['in_stock', 'low', 'out_of_stock'].includes(status)) {
        return res.status(400).json({ error: { code: 'INVALID_STATUS', message: 'Status must be in_stock, low, or out_of_stock' } });
      }

      const now = new Date();
      let existing = await Inventory.findOne({ facility_id: facilityId, medicine_id: medicineId });
      const oldStatus = existing ? existing.status : null;
      let inventoryId = existing ? existing.id : ('inv-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6));

      if (existing) {
        existing.status = status;
        if (quantity !== undefined) existing.quantity = quantity;
        existing.updated_by = userId;
        existing.last_updated = now;
        existing.last_verified_at = now;
        existing.verification_method = 'manual';
        existing.verified_by = userId;
        existing.version = (existing.version || 1) + 1;
        await existing.save();
      } else {
        await Inventory.create({
          id: inventoryId,
          facility_id: facilityId,
          medicine_id: medicineId,
          status,
          quantity: quantity || null,
          reserved_quantity: 0,
          updated_by: userId,
          last_updated: now,
          last_verified_at: now,
          verification_method: 'manual',
          verified_by: userId,
          version: 1
        });
      }

      // Log history audit
      await InventoryHistory.create({
        inventory_id: inventoryId,
        facility_id: facilityId,
        medicine_id: medicineId,
        old_status: oldStatus,
        new_status: status,
        changed_by: userId,
        source: 'dashboard',
        changed_at: now
      });

      // Back-in-stock alerts dispatch
      if (oldStatus === 'out_of_stock' && (status === 'in_stock' || status === 'low')) {
        const alerts = await StockAlert.find({ medicine_id: medicineId, active: true }).lean();
        const med = await Medicine.findOne({ id: medicineId }).lean();
        const fac = await Facility.findOne({ id: facilityId }).lean();

        for (const alert of alerts) {
          Notifier.send({
            userId: alert.user_id,
            type: 'BACK_IN_STOCK',
            channel: 'sms',
            payload: {
              title: 'Medicine Back in Stock!',
              message: `${med?.brand_name || 'Your requested medicine'} is now available at ${fac?.name || 'a nearby facility'}.`,
              facilityId,
              medicineId
            }
          }).catch(() => {});
        }
      }

      return res.json({
        success: true,
        message: 'Stock updated successfully',
        status,
        last_updated: now.toISOString()
      });
    } catch (err) {
      console.error('[INVENTORY] Update error:', err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Bulk update: 1-Tap "Confirm All Unchanged"
  async bulkUpdate(req, res) {
    try {
      const facilityId = req.params.id;
      const { confirmAllUnchanged, items } = req.body;
      const userId = req.user ? req.user.id : null;
      const now = new Date();

      if (confirmAllUnchanged) {
        const result = await Inventory.updateMany(
          { facility_id: facilityId },
          {
            $set: {
              last_updated: now,
              last_verified_at: now,
              verification_method: 'bulk_unchanged',
              verified_by: userId,
              updated_by: userId
            },
            $inc: { version: 1 }
          }
        );

        await InventoryHistory.create({
          inventory_id: 'bulk-confirm',
          facility_id: facilityId,
          medicine_id: 'all',
          old_status: 'unchanged',
          new_status: 'confirmed_fresh',
          changed_by: userId,
          source: 'dashboard',
          changed_at: now
        });

        return res.json({
          success: true,
          message: `All ${result.modifiedCount} items verified fresh and timestamp updated!`,
          count: result.modifiedCount,
          last_updated: now.toISOString()
        });
      }

      if (Array.isArray(items) && items.length > 0) {
        let processed = 0;
        for (const item of items) {
          if (!item.medicine_id) continue;
          const existing = await Inventory.findOne({ facility_id: facilityId, medicine_id: item.medicine_id });
          if (!existing) continue;

          const oldStatus = existing.status;
          let nextQty = existing.quantity;
          if (item.quantity !== undefined && item.quantity !== null && item.quantity !== '') {
            const parsed = Number(item.quantity);
            if (!Number.isFinite(parsed) || parsed < 0 || !Number.isInteger(parsed)) {
              return res.status(400).json({
                error: { code: 'INVALID_INPUT', message: `Invalid quantity for medicine ${item.medicine_id}` }
              });
            }
            nextQty = parsed;
          }

          let nextPrice = existing.unit_price;
          if (item.unit_price !== undefined && item.unit_price !== null && item.unit_price !== '') {
            const parsedP = Number(item.unit_price);
            if (!Number.isFinite(parsedP) || parsedP < 0) {
              return res.status(400).json({
                error: { code: 'INVALID_INPUT', message: `Invalid unit_price for medicine ${item.medicine_id}` }
              });
            }
            nextPrice = parsedP;
          }

          const explicitStatus = item.status && ['in_stock', 'low', 'out_of_stock'].includes(item.status)
            ? item.status
            : (nextQty === 0 ? 'out_of_stock' : (nextQty !== null && nextQty < 20 ? 'low' : 'in_stock'));

          const method = item.action === 'verify_unchanged' ? 'bulk_unchanged' : 'manual';

          await Inventory.updateOne(
            { facility_id: facilityId, medicine_id: item.medicine_id },
            {
              $set: {
                status: explicitStatus,
                quantity: nextQty,
                unit_price: nextPrice,
                last_updated: now,
                last_verified_at: now,
                verification_method: method,
                verified_by: userId,
                updated_by: userId
              },
              $inc: { version: 1 }
            }
          );

          await InventoryHistory.create({
            inventory_id: existing.id,
            facility_id: facilityId,
            medicine_id: item.medicine_id,
            old_status: oldStatus,
            new_status: explicitStatus,
            changed_by: userId,
            source: 'dashboard',
            changed_at: now
          });
          processed++;
        }

        if (processed > 0) {
          await AuditLog.create({
            actor_id: userId,
            action: 'BULK_VERIFY_INVENTORY',
            entity: 'facility',
            entity_id: facilityId,
            details: { updated_count: processed },
            created_at: now
          }).catch(() => {});
        }

        return res.json({
          success: true,
          message: `Verified and updated ${processed} stock record(s)`,
          count: processed,
          last_verified_at: now.toISOString()
        });
      }

      return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'No valid bulk update parameters provided' } });
    } catch (err) {
      console.error('[INVENTORY] Bulk update error:', err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Import stock from parsed CSV / Excel rows (validates rows & rejects invalid/duplicate entries)
  async importStock(req, res) {
    try {
      const facilityId = req.params.id;
      const { rows, verified_physically = false } = req.body;
      const verifiedPhysically = verified_physically === true;
      const userId = req.user ? req.user.id : null;
      const now = new Date();

      if (!Array.isArray(rows) || rows.length === 0) {
        return res.status(400).json({ error: { code: 'EMPTY_IMPORT', message: 'No rows provided to import' } });
      }

      const validationErrors = [];
      const seenNames = new Set();
      const validatedRows = [];

      rows.forEach((row, index) => {
        const rowNum = index + 1;
        if (row.facility_id && String(row.facility_id).trim() !== facilityId) {
          validationErrors.push({ row: rowNum, message: `Cross-facility row denied (${row.facility_id} != ${facilityId})` });
          return;
        }
        const brandName = String(row.brand_name || row.medicine_name || '').trim();
        if (!brandName || brandName.length < 2) {
          validationErrors.push({ row: rowNum, message: 'Medicine name is required (min 2 chars)' });
          return;
        }
        const key = brandName.toLowerCase();
        if (seenNames.has(key)) {
          validationErrors.push({ row: rowNum, message: `Duplicate medicine "${brandName}" in import file` });
          return;
        }
        seenNames.add(key);

        let parsedQty = null;
        if (row.quantity !== undefined && row.quantity !== null && row.quantity !== '') {
          parsedQty = Number(row.quantity);
          if (!Number.isFinite(parsedQty) || parsedQty < 0 || !Number.isInteger(parsedQty)) {
            validationErrors.push({ row: rowNum, message: `Invalid quantity for "${brandName}" (must be a non-negative integer)` });
            return;
          }
        }

        let parsedPrice = null;
        if (row.unit_price !== undefined && row.unit_price !== null && row.unit_price !== '') {
          parsedPrice = Number(row.unit_price);
          if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
            validationErrors.push({ row: rowNum, message: `Invalid unit price for "${brandName}" (must be >= 0)` });
            return;
          }
        }

        const explicitStatus = row.status ? String(row.status).toLowerCase().trim() : null;
        if (explicitStatus && !['in_stock', 'low', 'out_of_stock'].includes(explicitStatus)) {
          validationErrors.push({ row: rowNum, message: `Invalid status "${row.status}" for "${brandName}"` });
          return;
        }

        const status = explicitStatus
          || (parsedQty === 0 ? 'out_of_stock' : (parsedQty !== null && parsedQty < 20 ? 'low' : 'in_stock'));

        validatedRows.push({
          brandName,
          quantity: parsedQty,
          unit_price: parsedPrice,
          batch_number: row.batch_number ? String(row.batch_number).trim() : null,
          status
        });
      });

      if (validationErrors.length > 0) {
        return res.status(400).json({
          error: {
            code: 'INVALID_IMPORT',
            message: `Import validation failed on ${validationErrors.length} row(s): ${validationErrors[0].message}`,
            details: validationErrors
          }
        });
      }

      let updatedCount = 0;
      let insertedCount = 0;

      for (const item of validatedRows) {
        const escaped = escapeRegex(item.brandName);
        let med = await Medicine.findOne({
          $or: [
            { brand_name: new RegExp(`^${escaped}$`, 'i') },
            { generic_name: new RegExp(`^${escaped}$`, 'i') }
          ]
        });

        if (!med) {
          const medId = 'med-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
          med = await Medicine.create({
            id: medId,
            brand_name: item.brandName,
            generic_name: item.brandName,
            composition: item.brandName,
            strength: 'Standard',
            form: 'tablet'
          });
        }

        let existingInv = await Inventory.findOne({ facility_id: facilityId, medicine_id: med.id });

        if (existingInv) {
          existingInv.status = item.status;
          if (item.quantity !== null) existingInv.quantity = item.quantity;
          if (item.unit_price !== null) existingInv.unit_price = item.unit_price;
          if (item.batch_number) existingInv.batch_number = item.batch_number;
          existingInv.last_updated = now;
          existingInv.updated_by = userId;
          existingInv.version = (existingInv.version || 1) + 1;
          if (verifiedPhysically) {
            existingInv.last_verified_at = now;
            existingInv.verification_method = 'csv_verified';
            existingInv.verified_by = userId;
          } else {
            existingInv.verification_method = 'csv_unverified';
          }
          await existingInv.save();
          updatedCount++;
        } else {
          const invId = 'inv-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
          await Inventory.create({
            id: invId,
            facility_id: facilityId,
            medicine_id: med.id,
            status: item.status,
            quantity: item.quantity,
            unit_price: item.unit_price,
            batch_number: item.batch_number,
            reserved_quantity: 0,
            updated_by: userId,
            last_updated: now,
            last_verified_at: verifiedPhysically ? now : null,
            verification_method: verifiedPhysically ? 'csv_verified' : 'csv_unverified',
            verified_by: verifiedPhysically ? userId : null,
            version: 1
          });
          insertedCount++;
        }
      }

      await InventoryHistory.create({
        inventory_id: 'csv-import',
        facility_id: facilityId,
        medicine_id: 'multiple',
        old_status: 'batch',
        new_status: 'imported',
        changed_by: userId,
        source: 'csv',
        changed_at: now
      });

      return res.json({
        success: true,
        message: `Successfully processed ${updatedCount + insertedCount} items (${insertedCount} new, ${updatedCount} updated)`,
        imported: updatedCount + insertedCount
      });
    } catch (err) {
      console.error('[INVENTORY] Import error:', err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Get all diagnostic services for a facility (hospital/PHC/diagnostic lab)
  async getFacilityServices(req, res) {
    try {
      const facilityId = req.params.id;
      const allServices = await Service.find({}).lean();
      const facServices = await FacilityService.find({ facility_id: facilityId }).lean();
      const facServiceMap = new Map(facServices.map(fs => [fs.service_id, fs]));

      const results = allServices.map(srv => {
        const fs = facServiceMap.get(srv.id);
        return {
          service_id: srv.id,
          name: srv.name,
          category: srv.category,
          available: fs ? fs.available : false,
          price: fs ? fs.price : 0,
          last_updated: fs ? fs.last_updated : null
        };
      });

      return res.json({ services: results });
    } catch (err) {
      console.error('[INVENTORY] getFacilityServices error:', err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Add custom diagnostic test
  async addFacilityService(req, res) {
    try {
      const facilityId = req.params.id;
      const { name, category = 'General', price = 0, available = true } = req.body;
      if (!name || !name.trim()) {
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Service name is required' } });
      }
      const cleanName = name.trim();
      const escapedName = cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      let srv = await Service.findOne({ name: new RegExp('^' + escapedName + '$', 'i') });
      if (!srv) {
        const srvId = 'srv-' + Date.now().toString(36);
        srv = await Service.create({
          id: srvId,
          name: cleanName,
          category: category.trim() || 'General'
        });
      }
      const now = new Date();
      await FacilityService.updateOne(
        { facility_id: facilityId, service_id: srv.id },
        { $set: { available: Boolean(available), price: Number(price) || 0, last_updated: now } },
        { upsert: true }
      );
      return res.status(201).json({
        success: true,
        message: 'Diagnostic service added',
        service: {
          service_id: srv.id,
          name: srv.name,
          category: srv.category,
          available: Boolean(available),
          price: Number(price) || 0
        }
      });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Update diagnostic service
  async updateService(req, res) {
    try {
      const { id: facilityId, serviceId } = req.params;
      const { available, price } = req.body;
      const now = new Date();

      await FacilityService.updateOne(
        { facility_id: facilityId, service_id: serviceId },
        {
          $set: {
            available: available !== undefined ? available : true,
            price: price !== undefined ? price : 0,
            last_updated: now
          }
        },
        { upsert: true }
      );

      return res.json({ success: true, message: 'Service updated' });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Update facility hours
  async updateHours(req, res) {
    try {
      const facilityId = req.params.id;
      const { hours, opening_hours } = req.body;

      if (opening_hours) {
        const check = validateOpeningHoursInput(opening_hours);
        if (!check.valid) {
          return res.status(400).json({ error: { code: 'INVALID_INPUT', message: check.message } });
        }
        await Facility.updateOne(
          { id: facilityId },
          { $set: { opening_hours: check.normalized, hours: hours || check.normalized } }
        );
        return res.json({ success: true, message: 'Facility opening hours updated', opening_hours: check.normalized });
      }

      await Facility.updateOne(
        { id: facilityId },
        { $set: { hours: hours || {} } }
      );

      return res.json({ success: true, message: 'Facility hours updated' });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Upload and change audit history
  async getUploadHistory(req, res) {
    try {
      const facilityId = req.params.id;
      const history = await InventoryHistory.find({ facility_id: facilityId })
        .sort({ changed_at: -1 })
        .limit(20)
        .lean();

      return res.json({ history });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  }
};

module.exports = inventoryController;
