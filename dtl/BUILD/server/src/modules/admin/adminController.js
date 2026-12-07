const crypto = require('crypto');
const {
  Facility,
  Medicine,
  Inventory,
  Reservation,
  Feedback,
  Report,
  AuditLog,
  SearchEvent,
  User,
  StaffJoinRequest
} = require('../../db/mongo');
const { FRESHNESS } = require('../../config/constants');
const { getReliabilitySummaries, recomputeReliabilityScore } = require('../trust/trustController');
const { calculateFreshness } = require('../../domain/availability');

const adminController = {
  // List facilities with reliability rate + sample count and stale inventory stats
  async listFacilities(req, res) {
    try {
      const status = req.query.status || null;
      const filter = {};
      if (status) filter.status = status;

      const facilities = await Facility.find(filter)
        .sort({ verified_at: -1, name: 1 })
        .lean();

      const relMap = await getReliabilitySummaries(facilities);
      const facIds = facilities.map(f => f.id);
      const invRows = await Inventory.find({ facility_id: { $in: facIds } })
        .select('facility_id last_verified_at')
        .lean();

      const cutoff = new Date(Date.now() - FRESHNESS.AGING_MS);
      const statsMap = new Map();
      for (const row of invRows) {
        if (!statsMap.has(row.facility_id)) statsMap.set(row.facility_id, { total: 0, stale: 0 });
        const entry = statsMap.get(row.facility_id);
        entry.total++;
        if (!row.last_verified_at || new Date(row.last_verified_at) < cutoff) {
          entry.stale++;
        }
      }

      const enriched = facilities.map(f => ({
        ...f,
        reliability: relMap.get(f.id) || { tier: 'insufficient', sample_count: 0, rate_percent: 0, label: 'Insufficient feedback (0)' },
        inventory_total: statsMap.get(f.id)?.total || 0,
        inventory_stale: statsMap.get(f.id)?.stale || 0
      }));

      return res.json({ facilities: enriched });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Verify and approve facility registration with audit log
  async verifyFacility(req, res) {
    try {
      const { id } = req.params;
      const verifiedAt = new Date();
      const adminId = req.user ? req.user.id : null;

      const fac = await Facility.findOneAndUpdate(
        { id },
        { $set: { status: 'verified', verified_at: verifiedAt } },
        { returnDocument: 'after' }
      ).lean();

      if (!fac) {
        return res.status(404).json({ error: { code: 'FACILITY_NOT_FOUND', message: 'Facility not found' } });
      }

      await AuditLog.create({
        actor_id: adminId,
        action: 'VERIFY_FACILITY',
        entity: 'facility',
        entity_id: id,
        details: { status: 'verified', facility_name: fac.name },
        created_at: verifiedAt
      });

      return res.json({ success: true, message: 'Facility approved and verified for public search', facility: fac });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Suspend facility with audit log
  async suspendFacility(req, res) {
    try {
      const { id } = req.params;
      const { reason = 'Non-compliance / repeated inaccurate stock' } = req.body || {};
      const adminId = req.user ? req.user.id : null;
      const now = new Date();

      const fac = await Facility.findOneAndUpdate(
        { id },
        { $set: { status: 'suspended' } },
        { returnDocument: 'after' }
      ).lean();

      if (!fac) {
        return res.status(404).json({ error: { code: 'FACILITY_NOT_FOUND', message: 'Facility not found' } });
      }

      await AuditLog.create({
        actor_id: adminId,
        action: 'SUSPEND_FACILITY',
        entity: 'facility',
        entity_id: id,
        details: { status: 'suspended', reason, facility_name: fac.name },
        created_at: now
      });

      return res.json({ success: true, message: 'Facility suspended from public search', facility: fac });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // User reports queue
  async listReports(req, res) {
    try {
      const status = req.query.status || null;
      const filter = {};
      if (status) filter.status = status;

      const reports = await Report.find(filter).sort({ created_at: -1 }).lean();
      const facIds = [...new Set(reports.map(r => r.facility_id).filter(Boolean))];
      const medIds = [...new Set(reports.map(r => r.medicine_id).filter(Boolean))];

      const [facilities, medicines] = await Promise.all([
        Facility.find({ id: { $in: facIds } }).lean(),
        Medicine.find({ id: { $in: medIds } }).lean()
      ]);

      const facMap = new Map(facilities.map(f => [f.id, f]));
      const medMap = new Map(medicines.map(m => [m.id, m]));

      const results = reports.map(r => ({
        ...r,
        facility_name: facMap.get(r.facility_id)?.name || 'Facility',
        medicine_name: medMap.get(r.medicine_id)?.brand_name || null
      }));

      return res.json({ reports: results });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Resolve user report and recompute reliability score
  async resolveReport(req, res) {
    try {
      const { id } = req.params;
      const { action = 'resolved' } = req.body || {};
      const report = await Report.findOneAndUpdate(
        { id },
        { $set: { status: action } },
        { returnDocument: 'after' }
      ).lean();

      if (!report) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Report not found' } });
      }

      await recomputeReliabilityScore(report.facility_id);
      await AuditLog.create({
        actor_id: req.user?.id || null,
        action: 'RESOLVE_REPORT',
        entity: 'report',
        entity_id: id,
        details: { status: action, facility_id: report.facility_id },
        created_at: new Date()
      });

      return res.json({ success: true, message: `Report marked as ${action}` });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // List facilities with stale/unverified stock (>48h strictly from last_verified_at) + embedded drill-down items
  async getStaleFacilities(req, res) {
    try {
      const now = new Date();
      const cutoff = new Date(now.getTime() - (FRESHNESS.AGING_MS || 48 * 3600000));
      const facilities = await Facility.find({ status: 'verified' }).lean();
      const allMeds = await Medicine.find({}).lean();
      const medMap = new Map(allMeds.map(m => [m.id, m]));

      const staleList = [];
      for (const f of facilities) {
        const inventory = await Inventory.find({ facility_id: f.id }).lean();
        let latestVerifiedAt = null;
        const staleMedicines = [];

        for (const item of inventory) {
          const vDate = item.last_verified_at ? new Date(item.last_verified_at) : null;
          if (vDate && (!latestVerifiedAt || vDate > latestVerifiedAt)) {
            latestVerifiedAt = vDate;
          }
          if (!vDate || vDate < cutoff) {
            const med = medMap.get(item.medicine_id) || {};
            const fState = calculateFreshness(vDate, now);
            staleMedicines.push({
              inventory_id: item.id,
              medicine_id: item.medicine_id,
              brand_name: med.brand_name || item.medicine_id,
              strength: med.strength || '',
              form: med.form || 'tablet',
              status: item.status,
              quantity: item.quantity,
              last_verified_at: vDate ? vDate.toISOString() : null,
              verification_method: item.verification_method || null,
              freshness: fState.state,
              freshness_label: fState.label
            });
          }
        }

        if (staleMedicines.length > 0 || (inventory.length > 0 && !latestVerifiedAt)) {
          staleList.push({
            id: f.id,
            name: f.name,
            type: f.type,
            address: f.address,
            phone: f.phone,
            reliability_score: f.reliability_score,
            latest_stock_update: latestVerifiedAt ? latestVerifiedAt.toISOString() : null,
            total_items: inventory.length,
            stale_items: staleMedicines.length,
            stale_medicines: staleMedicines
          });
        }
      }

      return res.json({ stale_facilities: staleList });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Inventory-quality drill-down endpoint: Facility -> Stale / Aging / Unverified Medicines
  async getFacilityStaleInventory(req, res) {
    try {
      const { id } = req.params;
      const facility = await Facility.findOne({ id }).lean();
      if (!facility) {
        return res.status(404).json({ error: { code: 'FACILITY_NOT_FOUND', message: 'Facility not found' } });
      }

      const now = new Date();
      const cutoff = new Date(now.getTime() - (FRESHNESS.AGING_MS || 48 * 3600000));
      const items = await Inventory.find({ facility_id: id }).lean();
      const medIds = items.map(i => i.medicine_id);
      const meds = await Medicine.find({ id: { $in: medIds } }).lean();
      const medMap = new Map(meds.map(m => [m.id, m]));

      const staleItems = items
        .filter(item => !item.last_verified_at || new Date(item.last_verified_at) < cutoff)
        .map(item => {
          const med = medMap.get(item.medicine_id) || {};
          const fState = calculateFreshness(item.last_verified_at, now);
          return {
            inventory_id: item.id,
            medicine_id: item.medicine_id,
            brand_name: med.brand_name || item.medicine_id,
            generic_name: med.generic_name || '',
            strength: med.strength || '',
            form: med.form || 'tablet',
            status: item.status,
            quantity: item.quantity,
            last_verified_at: item.last_verified_at || null,
            verification_method: item.verification_method || null,
            freshness: fState.state,
            freshness_label: fState.label
          };
        });

      return res.json({ facility, stale_items: staleItems });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Manual sweep
  async triggerSweep(req, res) {
    try {
      const { runSweep } = require('../../jobs/sweeper');
      const now = new Date();
      const expiredCount = await runSweep();
      return res.json({
        success: true,
        message: 'System sweep executed',
        holds_expired: expiredCount,
        timestamp: now.toISOString()
      });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Real platform metrics computed live from SearchEvent, Reservation, Inventory (last_verified_at), and Feedback
  async getMetrics(req, res) {
    try {
      const now = new Date();
      const cutoff24h = new Date(now.getTime() - FRESHNESS.FRESH_MS);
      const cutoff48h = new Date(now.getTime() - FRESHNESS.AGING_MS);
      const cutoff7d = new Date(now.getTime() - 7 * 24 * 3600000);

      const [
        totalFacilities,
        verifiedFacilities,
        pendingFacilities,
        suspendedFacilities,
        totalMedicines,
        totalInventoryRows,
        freshRows,
        agingRows,
        staleRows,
        unverifiedRows,
        totalFeedback,
        positiveFeedback,
        openReports,
        resStatusAgg,
        searchDailyAgg,
        resDailyAgg,
        topSearches,
        unmetQueries
      ] = await Promise.all([
        Facility.countDocuments({}),
        Facility.countDocuments({ status: 'verified' }),
        Facility.countDocuments({ status: 'pending' }),
        Facility.countDocuments({ status: 'suspended' }),
        Medicine.countDocuments({}),
        Inventory.countDocuments({}),
        Inventory.countDocuments({ last_verified_at: { $gte: cutoff24h } }),
        Inventory.countDocuments({ last_verified_at: { $lt: cutoff24h, $gte: cutoff48h } }),
        Inventory.countDocuments({ last_verified_at: { $lt: cutoff48h } }),
        Inventory.countDocuments({ last_verified_at: null }),
        Feedback.countDocuments({}),
        Feedback.countDocuments({ was_available: true }),
        Report.countDocuments({ status: 'open' }),
        Reservation.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
        SearchEvent.aggregate([
          { $match: { timestamp: { $gte: cutoff7d } } },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp', timezone: 'Asia/Kolkata' } },
              searches: { $sum: 1 },
              symptom_intents: { $sum: { $cond: ['$is_symptom_intent', 1, 0] } },
              zero_results: { $sum: { $cond: [{ $eq: ['$result_count', 0] }, 1, 0] } }
            }
          },
          { $sort: { _id: 1 } }
        ]),
        Reservation.aggregate([
          { $match: { created_at: { $gte: cutoff7d } } },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$created_at', timezone: 'Asia/Kolkata' } },
              reservations: { $sum: 1 },
              collected: { $sum: { $cond: [{ $eq: ['$status', 'collected'] }, 1, 0] } }
            }
          },
          { $sort: { _id: 1 } }
        ]),
        SearchEvent.aggregate([
          { $match: { normalized_query: { $ne: '' }, is_symptom_intent: false } },
          { $group: { _id: '$normalized_query', count: { $sum: 1 }, avg_results: { $avg: '$result_count' } } },
          { $sort: { count: -1 } },
          { $limit: 8 }
        ]),
        SearchEvent.aggregate([
          { $match: { $or: [{ is_symptom_intent: true }, { result_count: 0 }] } },
          { $group: { _id: '$normalized_query', count: { $sum: 1 }, is_symptom: { $max: '$is_symptom_intent' } } },
          { $sort: { count: -1 } },
          { $limit: 8 }
        ])
      ]);

      const reservationStatusCounts = { pending: 0, confirmed: 0, collected: 0, rejected: 0, cancelled: 0, expired: 0 };
      let totalReservations = 0;
      for (const row of resStatusAgg) {
        if (row._id in reservationStatusCounts) {
          reservationStatusCounts[row._id] = row.count;
        }
        totalReservations += row.count;
      }

      // Build complete 7-day timeline merged from SearchEvent and Reservation aggregations
      const dayMap = new Map();
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 86400000);
        const key = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
        dayMap.set(key, { date: key, searches: 0, symptom_intents: 0, zero_results: 0, reservations: 0, collected: 0 });
      }
      for (const s of searchDailyAgg) {
        const entry = dayMap.get(s._id) || { date: s._id, searches: 0, symptom_intents: 0, zero_results: 0, reservations: 0, collected: 0 };
        entry.searches = s.searches;
        entry.symptom_intents = s.symptom_intents;
        entry.zero_results = s.zero_results;
        dayMap.set(s._id, entry);
      }
      for (const r of resDailyAgg) {
        const entry = dayMap.get(r._id) || { date: r._id, searches: 0, symptom_intents: 0, zero_results: 0, reservations: 0, collected: 0 };
        entry.reservations = r.reservations;
        entry.collected = r.collected;
        dayMap.set(r._id, entry);
      }

      const freshnessPercent = totalInventoryRows > 0 ? Math.round((freshRows / totalInventoryRows) * 100) : 0;
      const trustRate = totalFeedback > 0 ? Math.round((positiveFeedback / totalFeedback) * 100) : null;

      return res.json({
        metrics: {
          total_facilities: totalFacilities,
          verified_facilities: verifiedFacilities,
          pending_facilities: pendingFacilities,
          suspended_facilities: suspendedFacilities,
          total_medicines: totalMedicines,
          total_inventory_items: totalInventoryRows,
          fresh_24h_count: freshRows,
          aging_count: agingRows,
          stale_count: staleRows,
          unverified_count: unverifiedRows,
          freshness_24h_percent: freshnessPercent,
          availability_trust_rate: trustRate,
          positive_feedback_count: positiveFeedback,
          total_feedback_count: totalFeedback,
          total_reservations: totalReservations,
          collected_reservations: reservationStatusCounts.collected,
          reservation_status_counts: reservationStatusCounts,
          open_reports: openReports,
          daily_activity: [...dayMap.values()],
          top_searches: topSearches.map(s => ({ query: s._id, count: s.count, avg_results: Math.round(s.avg_results) })),
          unmet_queries: unmetQueries.map(u => ({ query: u._id, count: u.count, is_symptom: Boolean(u.is_symptom) }))
        }
      });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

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
      return res.status(201).json({ success: true, message: 'Medicine added to master catalog', medicine_id: id });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  async getAuditLogs(req, res) {
    try {
      const logs = await AuditLog.find({}).sort({ created_at: -1 }).limit(100).lean();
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
  },

  async listStaffRequests(req, res) {
    try {
      const status = req.query.status || null;
      const filter = status ? { status } : {};
      const requests = await StaffJoinRequest.find(filter).sort({ created_at: -1 }).lean();
      const facIds = [...new Set(requests.map(r => r.facility_id))];
      const facs = await Facility.find({ id: { $in: facIds } }).lean();
      const facMap = new Map(facs.map(f => [f.id, f]));
      return res.json({
        requests: requests.map(r => ({
          ...r,
          facility_name: facMap.get(r.facility_id)?.name || r.facility_id
        }))
      });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  async reviewStaffRequest(req, res) {
    try {
      const { id } = req.params;
      const { decision = 'approved' } = req.body || {};
      if (!['approved', 'rejected'].includes(decision)) {
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Decision must be approved or rejected' } });
      }

      const now = new Date();
      const joinReq = await StaffJoinRequest.findOneAndUpdate(
        { id, status: 'pending' },
        { $set: { status: decision, reviewed_by: req.user.id, reviewed_at: now } },
        { returnDocument: 'after' }
      ).lean();

      if (!joinReq) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Pending staff join request not found' } });
      }

      if (decision === 'approved') {
        await User.updateOne({ id: joinReq.user_id }, { $set: { status: 'active' } });
        await Facility.updateOne(
          { id: joinReq.facility_id },
          { $addToSet: { staff_members: { user_id: joinReq.user_id, staff_role: 'editor' } } }
        );
      } else {
        await User.updateOne({ id: joinReq.user_id }, { $set: { status: 'suspended' } });
      }

      await AuditLog.create({
        actor_id: req.user.id,
        action: decision === 'approved' ? 'APPROVE_STAFF_REQUEST' : 'REJECT_STAFF_REQUEST',
        entity: 'staff_join_request',
        entity_id: id,
        details: { user_id: joinReq.user_id, facility_id: joinReq.facility_id },
        created_at: now
      });

      return res.json({ success: true, request: joinReq, message: `Staff request ${decision}` });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  async listStaffUsers(req, res) {
    try {
      const users = await User.find({ role: 'staff' }).select('-password_hash').sort({ created_at: -1 }).lean();
      const facilities = await Facility.find({}).select('id name status staff_members').lean();
      const facByUser = new Map();
      for (const f of facilities) {
        for (const m of (f.staff_members || [])) {
          if (!facByUser.has(m.user_id)) facByUser.set(m.user_id, []);
          facByUser.get(m.user_id).push({ id: f.id, name: f.name, status: f.status, staff_role: m.staff_role });
        }
      }
      return res.json({
        users: users.map(u => ({
          ...u,
          facilities: facByUser.get(u.id) || []
        }))
      });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  async resetUserPassword(req, res) {
    try {
      const { id } = req.params;
      const { newPassword } = req.body || {};
      if (!newPassword || String(newPassword).length < 6) {
        return res.status(400).json({ error: { code: 'WEAK_PASSWORD', message: 'New password must be at least 6 characters' } });
      }

      const salt = crypto.randomBytes(16).toString('hex');
      const hash = crypto.scryptSync(String(newPassword), salt, 64).toString('hex');
      const updated = await User.findOneAndUpdate(
        { id },
        { $set: { password_hash: `${salt}:${hash}` } },
        { returnDocument: 'after' }
      ).select('-password_hash').lean();

      if (!updated) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'User not found' } });
      }

      await AuditLog.create({
        actor_id: req.user.id,
        action: 'RESET_STAFF_PASSWORD',
        entity: 'user',
        entity_id: id,
        details: { target_username: updated.username, target_role: updated.role },
        created_at: new Date()
      });

      return res.json({ success: true, message: 'Password reset completed safely and audited' });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  async listFeedback(req, res) {
    try {
      const feedback = await Feedback.find({}).sort({ created_at: -1 }).limit(100).lean();
      const facIds = [...new Set(feedback.map(f => f.facility_id))];
      const facs = await Facility.find({ id: { $in: facIds } }).select('id name').lean();
      const facMap = new Map(facs.map(f => [f.id, f.name]));
      return res.json({
        feedback: feedback.map(f => ({
          ...f,
          facility_name: facMap.get(f.facility_id) || f.facility_id
        }))
      });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  }
};

module.exports = adminController;
