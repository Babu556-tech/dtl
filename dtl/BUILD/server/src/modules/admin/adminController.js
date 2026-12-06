const {
  Facility,
  Medicine,
  Inventory,
  Reservation,
  Feedback,
  Report,
  AuditLog,
  User
} = require('../../db/mongo');
const { FRESHNESS } = require('../../config/constants');

const adminController = {
  // List facilities with filter by status
  async listFacilities(req, res) {
    try {
      const status = req.query.status || null;
      const filter = {};
      if (status) filter.status = status;

      const facilities = await Facility.find(filter)
        .sort({ verified_at: -1, name: 1 })
        .lean();

      return res.json({ facilities });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Verify and approve facility registration
  async verifyFacility(req, res) {
    try {
      const { id } = req.params;
      const verifiedAt = new Date();
      const adminId = req.user ? req.user.id : null;

      await Facility.updateOne({ id }, { $set: { status: 'verified', verified_at: verifiedAt } });

      await AuditLog.create({
        actor_id: adminId,
        action: 'VERIFY_FACILITY',
        entity: 'facility',
        entity_id: id,
        details: { status: 'verified' },
        created_at: verifiedAt
      });

      return res.json({ success: true, message: 'Facility approved and verified for public search' });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Suspend facility
  async suspendFacility(req, res) {
    try {
      const { id } = req.params;
      const { reason = 'Non-compliance / repeated inaccurate stock' } = req.body;
      const adminId = req.user ? req.user.id : null;
      const now = new Date();

      await Facility.updateOne({ id }, { $set: { status: 'suspended' } });

      await AuditLog.create({
        actor_id: adminId,
        action: 'SUSPEND_FACILITY',
        entity: 'facility',
        entity_id: id,
        details: { status: 'suspended', reason },
        created_at: now
      });

      return res.json({ success: true, message: 'Facility suspended from public search' });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Get user reports queue
  async listReports(req, res) {
    try {
      const status = req.query.status || null;
      const filter = {};
      if (status) filter.status = status;

      const reports = await Report.find(filter)
        .sort({ created_at: -1 })
        .lean();

      const userIds = [...new Set(reports.map(r => r.user_id).filter(Boolean))];
      const facIds = [...new Set(reports.map(r => r.facility_id).filter(Boolean))];
      const medIds = [...new Set(reports.map(r => r.medicine_id).filter(Boolean))];

      const users = await User.find({ id: { $in: userIds } }).lean();
      const facilities = await Facility.find({ id: { $in: facIds } }).lean();
      const medicines = await Medicine.find({ id: { $in: medIds } }).lean();

      const userMap = new Map(users.map(u => [u.id, u]));
      const facMap = new Map(facilities.map(f => [f.id, f]));
      const medMap = new Map(medicines.map(m => [m.id, m]));

      const results = reports.map(r => ({
        ...r,
        user_name: userMap.get(r.user_id)?.name || 'Anonymous User',
        user_phone: userMap.get(r.user_id)?.phone || '',
        facility_name: facMap.get(r.facility_id)?.name || 'Facility',
        medicine_name: medMap.get(r.medicine_id)?.brand_name || null
      }));

      return res.json({ reports: results });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Resolve user report
  async resolveReport(req, res) {
    try {
      const { id } = req.params;
      const { action = 'resolved' } = req.body;

      await Report.updateOne({ id }, { $set: { status: action } });
      return res.json({ success: true, message: `Report marked as ${action}` });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // List stale facilities (last updated > 48 hours)
  async getStaleFacilities(req, res) {
    try {
      const cutoff = new Date(Date.now() - (FRESHNESS.AGING_MS || 48 * 3600000));

      const facilities = await Facility.find({ status: 'verified' }).lean();
      const staleList = [];

      for (const f of facilities) {
        const inventory = await Inventory.find({ facility_id: f.id }).lean();
        const totalItems = inventory.length;

        let latestStockUpdate = null;
        let staleItems = 0;

        for (const item of inventory) {
          if (!latestStockUpdate || new Date(item.last_updated) > new Date(latestStockUpdate)) {
            latestStockUpdate = item.last_updated;
          }
          if (new Date(item.last_updated) < cutoff) {
            staleItems++;
          }
        }

        if (!latestStockUpdate || new Date(latestStockUpdate) < cutoff) {
          staleList.push({
            id: f.id,
            name: f.name,
            type: f.type,
            address: f.address,
            phone: f.phone,
            reliability_score: f.reliability_score,
            latest_stock_update: latestStockUpdate,
            total_items: totalItems,
            stale_items: staleItems
          });
        }
      }

      return res.json({ stale_facilities: staleList });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Run sweep
  async triggerSweep(req, res) {
    try {
      const now = new Date();

      const expiredHolds = await Reservation.find({
        status: { $in: ['pending', 'confirmed'] },
        hold_expires_at: { $lte: now }
      });

      for (const h of expiredHolds) {
        await Inventory.updateOne(
          { facility_id: h.facility_id, medicine_id: h.medicine_id },
          { $inc: { reserved_quantity: -h.quantity } }
        );
        h.status = 'expired';
        await h.save();
      }

      return res.json({
        success: true,
        message: 'System sweep executed',
        holds_expired: expiredHolds.length,
        timestamp: now.toISOString()
      });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Overall platform metrics & analytics
  async getMetrics(req, res) {
    try {
      const totalFacilities = await Facility.countDocuments({});
      const verifiedFacilities = await Facility.countDocuments({ status: 'verified' });
      const pendingFacilities = await Facility.countDocuments({ status: 'pending' });

      const totalMedicines = await Medicine.countDocuments({});
      const totalInventoryRows = await Inventory.countDocuments({});

      const cutoff24h = new Date(Date.now() - 24 * 3600000);
      const freshRows = await Inventory.countDocuments({ last_updated: { $gte: cutoff24h } });
      const freshnessPercent = totalInventoryRows > 0 ? Math.round((freshRows / totalInventoryRows) * 100) : 100;

      const totalFeedback = await Feedback.countDocuments({});
      const positiveFeedback = await Feedback.countDocuments({ was_available: true });
      const trustRate = totalFeedback > 0 ? Math.round((positiveFeedback / totalFeedback) * 100) : 95;

      const totalReservations = await Reservation.countDocuments({});
      const collectedReservations = await Reservation.countDocuments({ status: 'collected' });
      const openReports = await Report.countDocuments({ status: 'open' });

      return res.json({
        metrics: {
          total_facilities: totalFacilities,
          verified_facilities: verifiedFacilities,
          pending_facilities: pendingFacilities,
          total_medicines: totalMedicines,
          total_inventory_items: totalInventoryRows,
          freshness_24h_percent: freshnessPercent,
          availability_trust_rate: trustRate,
          total_feedback_count: totalFeedback,
          total_reservations: totalReservations,
          collected_reservations: collectedReservations,
          open_reports: openReports
        }
      });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Manage master medicines
  async addMedicine(req, res) {
    try {
      const { brand_name, generic_name, composition, strength, form, generic_group_id, aliases } = req.body;
      if (!brand_name || !generic_name || !composition) {
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Brand name, generic name and composition are required' } });
      }

      const id = 'med-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);

      const formattedAliases = Array.isArray(aliases)
        ? aliases.map(a => ({ alias: a.alias || a, language: a.language || 'en' }))
        : [];

      await Medicine.create({
        id,
        brand_name: brand_name.trim(),
        generic_name: generic_name.trim(),
        composition: composition.trim(),
        strength: strength ? strength.trim() : '',
        form: form || 'tablet',
        generic_group_id: generic_group_id || null,
        aliases: formattedAliases
      });

      return res.status(201).json({
        success: true,
        message: 'Medicine added to master catalog',
        medicine_id: id
      });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Get audit log
  async getAuditLogs(req, res) {
    try {
      const logs = await AuditLog.find({})
        .sort({ created_at: -1 })
        .limit(100)
        .lean();

      const actorIds = [...new Set(logs.map(l => l.actor_id).filter(Boolean))];
      const actors = await User.find({ id: { $in: actorIds } }).lean();
      const actorMap = new Map(actors.map(a => [a.id, a]));

      const results = logs.map(l => ({
        ...l,
        actor_name: actorMap.get(l.actor_id)?.name || 'System / Admin',
        actor_role: actorMap.get(l.actor_id)?.role || 'admin'
      }));

      return res.json({ logs: results });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  }
};

module.exports = adminController;
