const { Medicine, Facility, Inventory, Service, FacilityService, GenericGroup, haversineDistance } = require('../../db/mongo');
const { FRESHNESS, RANKING_WEIGHTS } = require('../../config/constants');

function calculateFreshness(lastUpdated) {
  if (!lastUpdated) return { state: 'fresh', label: 'Updated recently', ageHours: 1 };
  const diffMs = Date.now() - new Date(lastUpdated).getTime();
  const ageHours = Math.max(0, Math.round(diffMs / 3600000));

  if (diffMs <= FRESHNESS.FRESH_MS) {
    return {
      state: 'fresh',
      label: ageHours === 0 ? 'Verified just now' : `Verified ${ageHours}h ago`,
      ageHours
    };
  } else if (diffMs <= FRESHNESS.AGING_MS) {
    return {
      state: 'aging',
      label: `Verified ${ageHours}h ago`,
      ageHours
    };
  } else {
    return {
      state: 'stale',
      label: `Updated ${Math.max(1, Math.round(ageHours / 24))}d ago`,
      ageHours
    };
  }
}

function formatQuantityHint(quantity, status) {
  if (status === 'out_of_stock') return '0';
  if (quantity === null || quantity === undefined) {
    return status === 'in_stock' ? 'Available' : 'Low stock';
  }
  if (quantity > 100) return '100+';
  if (quantity > 50) return '50+';
  if (quantity > 20) return '20+';
  return `${quantity}`;
}

function safeDistance(lat1, lng1, lat2, lng2) {
  const nLat1 = Number(lat1);
  const nLng1 = Number(lng1);
  const nLat2 = Number(lat2);
  const nLng2 = Number(lng2);
  if (!Number.isFinite(nLat1) || !Number.isFinite(nLng1) || !Number.isFinite(nLat2) || !Number.isFinite(nLng2)) {
    return 0;
  }
  const dist = haversineDistance(nLat1, nLng1, nLat2, nLng2);
  return Number.isFinite(dist) ? dist : 0;
}

const searchController = {
  // Autocomplete suggestions (prioritizes stocked medicines across registered facilities)
  async suggestMedicines(req, res) {
    try {
      const q = (req.query.q || '').trim();
      if (!q || q.length < 1) {
        return res.json({ suggestions: [] });
      }

      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

      const medicines = await Medicine.find({
        $or: [
          { brand_name: regex },
          { generic_name: regex },
          { composition: regex },
          { 'aliases.alias': regex }
        ]
      }).limit(15).lean();

      const suggestions = [];
      const seen = new Set();

      medicines.forEach(m => {
        if (!seen.has(m.brand_name.toLowerCase())) {
          seen.add(m.brand_name.toLowerCase());
          suggestions.push({
            id: m.id,
            brand_name: m.brand_name,
            generic_name: m.generic_name,
            strength: m.strength,
            form: m.form,
            type: 'medicine'
          });
        }

        const matchedAlias = m.aliases ? m.aliases.find(a => regex.test(a.alias)) : null;
        if (matchedAlias && !seen.has(matchedAlias.alias.toLowerCase())) {
          seen.add(matchedAlias.alias.toLowerCase());
          suggestions.push({
            id: m.id,
            brand_name: m.brand_name,
            generic_name: m.generic_name,
            alias: matchedAlias.alias,
            language: matchedAlias.language,
            type: 'alias'
          });
        }
      });

      return res.json({ suggestions: suggestions.slice(0, 8) });
    } catch (err) {
      console.error('[SEARCH] Suggestions error:', err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Main 4-Factor Geo-Ranked Medicine Search (Open to ALL Public Citizens)
  async searchMedicines(req, res) {
    try {
      const q = (req.query.q || '').trim();
      const userLat = parseFloat(req.query.lat) || 12.9716;
      const userLng = parseFloat(req.query.lng) || 77.5946;
      const facilityType = req.query.facility_type || req.query.type || null;
      const facilityIdFilter = req.query.facility_id || null;
      const inStockOnly = req.query.in_stock_only === 'true' || req.query.inStockOnly === 'true' || req.query.inStockOnly === true;

      let inventoryItems = [];
      let medicineMap = new Map();
      let matchedFacilitiesByQuery = [];

      const baseInvFilter = {};
      if (inStockOnly) {
        baseInvFilter.status = { $in: ['in_stock', 'low'] };
      }
      if (facilityIdFilter) {
        baseInvFilter.facility_id = facilityIdFilter;
      }

      if (q) {
        const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
        const tokenRegexes = tokens.map(t => new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'));
        const exactRegex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

        // 1. Match Medicines by brand, salt, composition, or vernacular alias
        let matchedMedicines = await Medicine.find({
          $or: [
            { brand_name: exactRegex },
            { generic_name: exactRegex },
            { composition: exactRegex },
            { 'aliases.alias': exactRegex },
            ...tokenRegexes.map(r => ({ brand_name: r })),
            ...tokenRegexes.map(r => ({ generic_name: r })),
            ...tokenRegexes.map(r => ({ composition: r })),
            ...tokenRegexes.map(r => ({ 'aliases.alias': r }))
          ]
        }).lean();

        // Include generic group siblings
        const groupIds = matchedMedicines.map(m => m.generic_group_id).filter(Boolean);
        if (groupIds.length > 0) {
          const groupSiblings = await Medicine.find({ generic_group_id: { $in: groupIds } }).lean();
          const existingIds = new Set(matchedMedicines.map(m => m.id));
          for (const sib of groupSiblings) {
            if (!existingIds.has(sib.id)) {
              matchedMedicines.push(sib);
              existingIds.add(sib.id);
            }
          }
        }

        // 2. Also match Facilities by name or address so searching a hospital/store shows its listed items
        matchedFacilitiesByQuery = await Facility.find({
          status: 'verified',
          $or: [{ name: exactRegex }, { address: exactRegex }]
        }).lean();

        const matchedMedIds = matchedMedicines.map(m => m.id);
        const matchedFacIds = matchedFacilitiesByQuery.map(f => f.id);

        if (matchedMedIds.length === 0 && matchedFacIds.length === 0) {
          return res.json({
            meta: { query: q, total_results: 0, matched_medicines: 0 },
            results: []
          });
        }

        const orConditions = [];
        if (matchedMedIds.length > 0) orConditions.push({ medicine_id: { $in: matchedMedIds } });
        if (matchedFacIds.length > 0) orConditions.push({ facility_id: { $in: matchedFacIds } });

        inventoryItems = await Inventory.find({
          ...baseInvFilter,
          $or: orConditions
        }).sort({ last_updated: -1 }).lean();

        // Fetch any extra Medicine docs from matched facilities
        const neededMedIds = [...new Set(inventoryItems.map(i => i.medicine_id))];
        const allNeededMeds = await Medicine.find({ id: { $in: neededMedIds } }).lean();
        medicineMap = new Map(allNeededMeds.map(m => [m.id, m]));
      } else {
        // Browsing ALL listed items: query Inventory FIRST so every custom & catalog item listed by any facility is visible!
        inventoryItems = await Inventory.find(baseInvFilter)
          .sort({ last_updated: -1 })
          .limit(200)
          .lean();

        if (inventoryItems.length > 0) {
          const neededMedIds = [...new Set(inventoryItems.map(i => i.medicine_id))];
          const meds = await Medicine.find({ id: { $in: neededMedIds } }).lean();
          medicineMap = new Map(meds.map(m => [m.id, m]));
        }
      }

      if (inventoryItems.length === 0) {
        return res.json({
          meta: { query: q, total_results: 0, matched_medicines: medicineMap.size },
          results: []
        });
      }

      const facilityIds = [...new Set(inventoryItems.map(i => i.facility_id))];
      const facFilter = { id: { $in: facilityIds }, status: 'verified' };
      if (facilityType) {
        facFilter.type = facilityType;
      }

      const facilities = await Facility.find(facFilter).lean();
      const facilityMap = new Map(facilities.map(f => [f.id, f]));

      // Compute generic alternatives count per generic_group_id from actual stocked inventory
      const groupAlternativeCounts = new Map();
      const groupIds = [...new Set([...medicineMap.values()].map(m => m.generic_group_id).filter(Boolean))];
      if (groupIds.length > 0) {
        const groupMeds = await Medicine.find({ generic_group_id: { $in: groupIds } }).lean();
        const groupMedIds = groupMeds.map(m => m.id);
        const stockedGroupInv = await Inventory.find({
          medicine_id: { $in: groupMedIds },
          status: { $in: ['in_stock', 'low'] }
        }).lean();
        const stockedMedIds = new Set(stockedGroupInv.map(i => i.medicine_id));
        for (const gid of groupIds) {
          const siblingsInStock = groupMeds.filter(m => m.generic_group_id === gid && stockedMedIds.has(m.id)).length;
          groupAlternativeCounts.set(gid, Math.max(0, siblingsInStock - 1));
        }
      }

      const results = [];

      for (const item of inventoryItems) {
        const facility = facilityMap.get(item.facility_id);
        const medicine = medicineMap.get(item.medicine_id);
        if (!facility || !medicine) continue;

        const distanceKm = safeDistance(userLat, userLng, facility.latitude, facility.longitude);
        const freshness = calculateFreshness(item.last_updated);

        // 4-Factor Ranking Score
        const normDistance = Math.max(0, 1 - Math.min(distanceKm, 25) / 25);
        const availScore = item.status === 'in_stock' ? 1.0 : (item.status === 'low' ? 0.5 : 0.0);
        const freshScore = freshness.state === 'fresh' ? 1.0 : (freshness.state === 'aging' ? 0.8 : 0.4);
        const relScore = (facility.reliability_score || 95) / 100;

        const totalScore =
          (normDistance * RANKING_WEIGHTS.DISTANCE) +
          (availScore * RANKING_WEIGHTS.AVAILABILITY) +
          (freshScore * RANKING_WEIGHTS.FRESHNESS) +
          (relScore * RANKING_WEIGHTS.RELIABILITY);

        const actualPrice = item.unit_price !== undefined && item.unit_price !== null
          ? item.unit_price
          : (medicine.price !== undefined && medicine.price !== null ? medicine.price : null);

        const altCount = medicine.generic_group_id
          ? (groupAlternativeCounts.get(medicine.generic_group_id) || 0)
          : 0;

        results.push({
          inventory_id: item.id,
          medicine: {
            id: medicine.id,
            brand_name: medicine.brand_name,
            generic_name: medicine.generic_name,
            composition: medicine.composition,
            strength: medicine.strength,
            form: medicine.form,
            is_generic: medicine.is_generic || false,
            price: actualPrice,
            manufacturer: medicine.manufacturer || '',
            generic_group_id: medicine.generic_group_id
          },
          facility: {
            id: facility.id,
            name: facility.name,
            type: facility.type,
            address: facility.address,
            phone: facility.phone,
            latitude: facility.latitude,
            longitude: facility.longitude,
            reliability_score: facility.reliability_score,
            hours: facility.hours
          },
          inventory: {
            status: item.status,
            quantity: item.quantity,
            quantity_hint: formatQuantityHint(item.quantity, item.status),
            reserved_quantity: item.reserved_quantity,
            unit_price: actualPrice
          },
          status: item.status,
          quantity: item.quantity,
          quantity_hint: formatQuantityHint(item.quantity, item.status),
          unit_price: actualPrice,
          alternatives_count: altCount,
          reserved_quantity: item.reserved_quantity,
          freshness: freshness.state,
          freshness_label: freshness.label,
          age_hours: freshness.ageHours,
          last_updated: item.last_updated,
          distance_km: parseFloat(distanceKm.toFixed(2)),
          composite_score: parseFloat(totalScore.toFixed(3)),
          reservation_allowed: item.status !== 'out_of_stock',
          can_reserve: item.status !== 'out_of_stock'
        });
      }

      results.sort((a, b) => b.composite_score - a.composite_score);

      return res.json({
        meta: {
          query: q,
          total_results: results.length,
          matched_medicines: medicineMap.size
        },
        results
      });
    } catch (err) {
      console.error('[SEARCH] Search error:', err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Diagnostic Services Search (Shows Operational & Machine Down statuses transparently to ALL citizens)
  async searchServices(req, res) {
    try {
      const q = (req.query.q || '').trim();
      const userLat = parseFloat(req.query.lat) || 12.9716;
      const userLng = parseFloat(req.query.lng) || 77.5946;
      const facilityType = req.query.facility_type || req.query.type || null;
      const facilityIdFilter = req.query.facility_id || null;

      let serviceFilter = {};
      if (q) {
        const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        serviceFilter = {
          $or: [
            { name: regex },
            { category: regex },
            { department: regex }
          ]
        };
      }

      const services = await Service.find(serviceFilter).lean();
      if (services.length === 0) {
        return res.json({ results: [] });
      }

      const serviceIds = services.map(s => s.id);
      const serviceMap = new Map(services.map(s => [s.id, s]));

      const fsFilter = { service_id: { $in: serviceIds } };
      if (facilityIdFilter) {
        fsFilter.facility_id = facilityIdFilter;
      }

      const facServices = await FacilityService.find(fsFilter).lean();
      if (facServices.length === 0) {
        return res.json({ results: [] });
      }

      const facIds = [...new Set(facServices.map(fs => fs.facility_id))];
      const facQuery = { id: { $in: facIds }, status: 'verified' };
      if (facilityType) {
        facQuery.type = facilityType;
      }
      const facilities = await Facility.find(facQuery).lean();
      const facMap = new Map(facilities.map(f => [f.id, f]));

      const results = [];
      for (const fs of facServices) {
        const fac = facMap.get(fs.facility_id);
        const srv = serviceMap.get(fs.service_id);
        if (!fac || !srv) continue;

        const distanceKm = safeDistance(userLat, userLng, fac.latitude, fac.longitude);
        results.push({
          id: fs._id?.toString() || `${fs.facility_id}-${fs.service_id}`,
          service: {
            id: srv.id,
            name: srv.name,
            category: srv.category,
            department: srv.department,
            turnaround_hours: srv.turnaround_hours
          },
          facility: {
            id: fac.id,
            name: fac.name,
            type: fac.type,
            address: fac.address,
            phone: fac.phone,
            latitude: fac.latitude,
            longitude: fac.longitude,
            reliability_score: fac.reliability_score
          },
          available: fs.available,
          price: fs.price ?? 0,
          is_free: (fs.price ?? 0) === 0,
          last_updated: fs.last_updated,
          distance_km: parseFloat(distanceKm.toFixed(2))
        });
      }

      // Operational tests first, then by distance
      results.sort((a, b) => {
        if (a.available !== b.available) return a.available ? -1 : 1;
        return a.distance_km - b.distance_km;
      });
      return res.json({ results });
    } catch (err) {
      console.error('[SEARCH] Services search error:', err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Get nearby/all verified facilities with live item & test counts
  async getNearbyFacilities(req, res) {
    try {
      const userLat = parseFloat(req.query.lat) || 12.9716;
      const userLng = parseFloat(req.query.lng) || 77.5946;
      const explicitRadius = req.query.radius ? parseFloat(req.query.radius) : null;
      const type = req.query.type || null;

      const filter = { status: 'verified' };
      if (type) filter.type = type;

      const facilities = await Facility.find(filter).lean();

      // Aggregate real inventory & service counts per facility
      const facIds = facilities.map(f => f.id);
      const inventories = await Inventory.find({ facility_id: { $in: facIds }, status: { $in: ['in_stock', 'low'] } }).lean();
      const services = await FacilityService.find({ facility_id: { $in: facIds } }).lean();

      const invCounts = new Map();
      inventories.forEach(i => invCounts.set(i.facility_id, (invCounts.get(i.facility_id) || 0) + 1));

      const srvCounts = new Map();
      services.forEach(s => srvCounts.set(s.facility_id, (srvCounts.get(s.facility_id) || 0) + 1));

      const results = [];
      for (const fac of facilities) {
        const distanceKm = safeDistance(userLat, userLng, fac.latitude, fac.longitude);
        if (!explicitRadius || distanceKm <= explicitRadius) {
          results.push({
            ...fac,
            medicine_count: invCounts.get(fac.id) || 0,
            service_count: srvCounts.get(fac.id) || 0,
            distance_km: parseFloat(distanceKm.toFixed(2))
          });
        }
      }

      results.sort((a, b) => a.distance_km - b.distance_km);
      return res.json({ facilities: results });
    } catch (err) {
      console.error('[SEARCH] Nearby facilities error:', err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  async getFacilityById(req, res) {
    try {
      const { id } = req.params;
      const facility = await Facility.findOne({ id }).lean();
      if (!facility) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Facility not found' } });
      }
      return res.json({ facility });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  }
};

module.exports = searchController;
