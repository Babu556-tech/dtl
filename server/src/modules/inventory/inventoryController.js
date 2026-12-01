const { Inventory, InventoryHistory, Medicine, Facility, FacilityService, StockAlert } = require('../../db/mongo');
const Notifier = require('../notifications/notifier');
const { FRESHNESS } = require('../../config/constants');

function getFreshnessStatus(lastUpdated) {
  if (!lastUpdated) return 'stale';
  const ageMs = Date.now() - new Date(lastUpdated).getTime();
  if (ageMs <= FRESHNESS.FRESH_MS) return 'fresh';
  if (ageMs <= FRESHNESS.AGING_MS) return 'aging';
  return 'stale';
}

const inventoryController = {
  // List all medicines for autocomplete / selection
  async getAllMedicines(req, res) {
    try {
      const q = (req.query.q || '').trim();
      let query = {};
      if (q) {
        const regex = new RegExp(q, 'i');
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
        let med = await Medicine.findOne({
          $or: [
            { brand_name: new RegExp(`^${cleanBrand}$`, 'i') },
            { generic_name: new RegExp(`^${cleanBrand}$`, 'i') }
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
        inv.updated_by = userId;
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
          last_updated: now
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
        const freshness = getFreshnessStatus(r.last_updated);
        const ageHours = r.last_updated ? Math.round((Date.now() - new Date(r.last_updated).getTime()) / 3600000) : null;
        return {
          inventory_id: r.id,
          status: r.status,
          quantity: r.quantity,
          reserved_quantity: r.reserved_quantity,
          last_updated: r.last_updated,
          medicine_id: r.medicine_id,
          brand_name: med.brand_name || 'Unknown',
          generic_name: med.generic_name || '',
          composition: med.composition || '',
          strength: med.strength || '',
          form: med.form || 'tablet',
          unit_price: r.unit_price,
          batch_number: r.batch_number,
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

  // Update a single medicine's stock status, quantity & price amount
  async updateStock(req, res) {
    try {
      const { id: facilityId, medicineId } = req.params;
      const { status, quantity, unit_price, batch_number } = req.body;
      const userId = req.user ? req.user.id : null;

      if (!status || !['in_stock', 'low', 'out_of_stock'].includes(status)) {
        return res.status(400).json({ error: { code: 'INVALID_STATUS', message: 'Status must be in_stock, low, or out_of_stock' } });
      }

      const now = new Date();
      let existing = await Inventory.findOne({ facility_id: facilityId, medicine_id: medicineId });
      const oldStatus = existing ? existing.status : null;
      let inventoryId = existing ? existing.id : ('inv-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6));

      const parsedQty = (quantity !== undefined && quantity !== null && quantity !== '') ? Number(quantity) : undefined;
      const parsedPrice = (unit_price !== undefined && unit_price !== null && unit_price !== '') ? Number(unit_price) : undefined;

      if (existing) {
        existing.status = status;
        if (parsedQty !== undefined && !Number.isNaN(parsedQty)) existing.quantity = parsedQty;
        if (parsedPrice !== undefined && !Number.isNaN(parsedPrice)) existing.unit_price = parsedPrice;
        if (batch_number !== undefined) existing.batch_number = batch_number || null;
        existing.updated_by = userId;
        existing.last_updated = now;
        await existing.save();
      } else {
        await Inventory.create({
          id: inventoryId,
          facility_id: facilityId,
          medicine_id: medicineId,
          status,
          quantity: parsedQty !== undefined && !Number.isNaN(parsedQty) ? parsedQty : null,
          unit_price: parsedPrice !== undefined && !Number.isNaN(parsedPrice) ? parsedPrice : null,
          batch_number: batch_number || null,
          reserved_quantity: 0,
          updated_by: userId,
          last_updated: now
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
          { $set: { last_updated: now, updated_by: userId } }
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

      if (Array.isArray(items)) {
        for (const item of items) {
          await Inventory.updateOne(
            { facility_id: facilityId, medicine_id: item.medicine_id },
            { $set: { status: item.status, quantity: item.quantity, last_updated: now, updated_by: userId } },
            { upsert: true }
          );
        }

        return res.json({ success: true, message: `Updated ${items.length} items` });
      }

      return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'No valid bulk update parameters provided' } });
    } catch (err) {
      console.error('[INVENTORY] Bulk update error:', err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Import stock from parsed CSV / Excel rows
  async importStock(req, res) {
    try {
      const facilityId = req.params.id;
      const { rows } = req.body;
      const userId = req.user ? req.user.id : null;
      const now = new Date();

      if (!Array.isArray(rows) || rows.length === 0) {
        return res.status(400).json({ error: { code: 'EMPTY_IMPORT', message: 'No rows provided to import' } });
      }

      let updatedCount = 0;
      let insertedCount = 0;

      for (const row of rows) {
        const brandName = (row.brand_name || row.medicine_name || '').trim();
        if (!brandName) continue;

        // Find or create medicine
        let med = await Medicine.findOne({
          $or: [
            { brand_name: new RegExp(`^${brandName}$`, 'i') },
            { generic_name: new RegExp(`^${brandName}$`, 'i') }
          ]
        });

        if (!med) {
          const medId = 'med-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
          med = await Medicine.create({
            id: medId,
            brand_name: brandName,
            generic_name: brandName,
            composition: brandName,
            strength: 'Standard',
            form: 'tablet'
          });
        }

        let existingInv = await Inventory.findOne({ facility_id: facilityId, medicine_id: med.id });

        const status = ['in_stock', 'low', 'out_of_stock'].includes(row.status)
          ? row.status
          : (row.quantity === 0 ? 'out_of_stock' : (row.quantity && row.quantity < 20 ? 'low' : 'in_stock'));

        const rawQty = row.quantity !== undefined && row.quantity !== null && row.quantity !== '' ? parseInt(row.quantity, 10) : null;
        const rawPriceVal = row.unit_price ?? row.price ?? row.amount ?? row.mrp;
        const rawPrice = (rawPriceVal !== undefined && rawPriceVal !== null && rawPriceVal !== '' && !Number.isNaN(Number(rawPriceVal)))
          ? Number(rawPriceVal)
          : null;

        if (existingInv) {
          existingInv.status = status;
          if (rawQty !== null && !Number.isNaN(rawQty)) {
            existingInv.quantity = rawQty;
          }
          if (rawPrice !== null) {
            existingInv.unit_price = rawPrice;
          }
          existingInv.last_updated = now;
          existingInv.updated_by = userId;
          await existingInv.save();
          updatedCount++;
        } else {
          const invId = 'inv-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
          await Inventory.create({
            id: invId,
            facility_id: facilityId,
            medicine_id: med.id,
            status,
            quantity: rawQty !== null && !Number.isNaN(rawQty) ? rawQty : null,
            unit_price: rawPrice,
            reserved_quantity: 0,
            updated_by: userId,
            last_updated: now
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
          configured: Boolean(fs),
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
      let srv = await Service.findOne({ name: new RegExp('^' + cleanName + '$', 'i') });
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

  // Unlist diagnostic service from facility
  async deleteFacilityService(req, res) {
    try {
      const { id: facilityId, serviceId } = req.params;
      await FacilityService.deleteOne({ facility_id: facilityId, service_id: serviceId });
      return res.json({ success: true, message: 'Diagnostic service unlisted from facility' });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Update facility hours
  async updateHours(req, res) {
    try {
      const facilityId = req.params.id;
      const { hours } = req.body;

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
