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
      label: `Updated within chemist weekly cycle (${Math.round(ageHours / 24)}d ago)`,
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

const searchController = {
  // Autocomplete suggestions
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
      }).limit(10).lean();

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

  // Main 4-Factor Geo-Ranked Medicine Search
  async searchMedicines(req, res) {
    try {
      const q = (req.query.q || '').trim();
      const userLat = parseFloat(req.query.lat) || 12.9298;
      const userLng = parseFloat(req.query.lng) || 77.5838;
      const facilityType = req.query.facility_type || req.query.type || null;
      const inStockOnly = req.query.in_stock_only === 'true' || req.query.inStockOnly === 'true' || req.query.inStockOnly === true;

      let matchedMedicines = [];

      if (q) {
        // Tokenize query words to handle "dolo 650", "fever medicine", "paracetamol tablet"
        const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
        const tokenRegexes = tokens.map(t => new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'));

        // 1. Direct regex match
        const exactRegex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

        matchedMedicines = await Medicine.find({
          $or: [
            { brand_name: exactRegex },
            { generic_name: exactRegex },
            { composition: exactRegex },
            { 'aliases.alias': exactRegex },
            // Match any token in brand, generic, or aliases
            ...tokenRegexes.map(r => ({ brand_name: r })),
            ...tokenRegexes.map(r => ({ generic_name: r })),
            ...tokenRegexes.map(r => ({ composition: r })),
            ...tokenRegexes.map(r => ({ 'aliases.alias': r }))
          ]
        }).lean();

        // 2. Also fetch generic group siblings so Jan Aushadhi alternatives are included
        const groupIds = matchedMedicines.map(m => m.generic_group_id).filter(Boolean);
        if (groupIds.length > 0) {
          const groupSiblings = await Medicine.find({
            generic_group_id: { $in: groupIds }
          }).lean();

          const existingIds = new Set(matchedMedicines.map(m => m.id));
          for (const sib of groupSiblings) {
            if (!existingIds.has(sib.id)) {
              matchedMedicines.push(sib);
              existingIds.add(sib.id);
            }
          }
        }
      } else {
        // Default top medicines
        matchedMedicines = await Medicine.find({}).limit(20).lean();
      }

      if (matchedMedicines.length === 0) {
        return res.json({
          meta: { query: q, total_results: 0, matched_medicines: 0 },
          results: []
        });
      }

      const medicineIds = matchedMedicines.map(m => m.id);
      const medicineMap = new Map(matchedMedicines.map(m => [m.id, m]));

      // Query inventory for matched medicines
      const invFilter = { medicine_id: { $in: medicineIds } };
      if (inStockOnly) {
        invFilter.status = { $in: ['in_stock', 'low'] };
      }

      const inventoryItems = await Inventory.find(invFilter).lean();
      if (inventoryItems.length === 0) {
        return res.json({
          meta: { query: q, total_results: 0, matched_medicines: matchedMedicines.length },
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

      const results = [];

      for (const item of inventoryItems) {
        const facility = facilityMap.get(item.facility_id);
        const medicine = medicineMap.get(item.medicine_id);
        if (!facility || !medicine) continue;

        const distanceKm = haversineDistance(userLat, userLng, facility.latitude, facility.longitude);
        const freshness = calculateFreshness(item.last_updated);

        // Compute 4-Factor Ranking Score
        // 1. Distance (40%): max 25km considered
        const normDistance = Math.max(0, 1 - Math.min(distanceKm, 25) / 25);
        // 2. Availability (30%): in_stock = 1.0, low = 0.5, out_of_stock = 0.0
        const availScore = item.status === 'in_stock' ? 1.0 : (item.status === 'low' ? 0.5 : 0.0);
        // 3. Freshness (20%): fresh = 1.0, aging = 0.8, stale = 0.4
        const freshScore = freshness.state === 'fresh' ? 1.0 : (freshness.state === 'aging' ? 0.8 : 0.4);
        // 4. Facility Reliability (10%): 0.0 .. 1.0
        const relScore = (facility.reliability_score || 95) / 100;

        const totalScore =
          (normDistance * RANKING_WEIGHTS.DISTANCE) +
          (availScore * RANKING_WEIGHTS.AVAILABILITY) +
          (freshScore * RANKING_WEIGHTS.FRESHNESS) +
          (relScore * RANKING_WEIGHTS.RELIABILITY);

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
            price: medicine.price || item.unit_price || null,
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
            unit_price: item.unit_price || 25
          },
          status: item.status,
          quantity: item.quantity,
          quantity_hint: formatQuantityHint(item.quantity, item.status),
          unit_price: item.unit_price || 25,
          reserved_quantity: item.reserved_quantity,
          freshness: freshness.state,
          freshness_label: freshness.label,
          age_hours: freshness.ageHours,
          last_updated: item.last_updated,
          distance_km: parseFloat(distanceKm.toFixed(2)),
          composite_score: parseFloat(totalScore.toFixed(3)),
          // Patients can reserve if item is not completely out of stock
          reservation_allowed: item.status !== 'out_of_stock',
          can_reserve: item.status !== 'out_of_stock'
        });
      }

      // Sort by composite ranking score descending
      results.sort((a, b) => b.composite_score - a.composite_score);

      return res.json({
        meta: {
          query: q,
          total_results: results.length,
          matched_medicines: matchedMedicines.length
        },
        results
      });
    } catch (err) {
      console.error('[SEARCH] Search error:', err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Diagnostic Services Search
  async searchServices(req, res) {
    try {
      const q = (req.query.q || '').trim();
      const userLat = parseFloat(req.query.lat) || 12.9298;
      const userLng = parseFloat(req.query.lng) || 77.5838;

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

      const facServices = await FacilityService.find({
        service_id: { $in: serviceIds },
        available: true
      }).lean();

      if (facServices.length === 0) {
        return res.json({ results: [] });
      }

      const facIds = [...new Set(facServices.map(fs => fs.facility_id))];
      const facilities = await Facility.find({ id: { $in: facIds }, status: 'verified' }).lean();
      const facMap = new Map(facilities.map(f => [f.id, f]));

      const results = [];
      for (const fs of facServices) {
        const fac = facMap.get(fs.facility_id);
        const srv = serviceMap.get(fs.service_id);
        if (!fac || !srv) continue;

        const distanceKm = haversineDistance(userLat, userLng, fac.latitude, fac.longitude);
        results.push({
          id: fs.id,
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
          distance_km: parseFloat(distanceKm.toFixed(2))
        });
      }

      results.sort((a, b) => a.distance_km - b.distance_km);
      return res.json({ results });
    } catch (err) {
      console.error('[SEARCH] Services search error:', err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Get nearby facilities
  async getNearbyFacilities(req, res) {
    try {
      const userLat = parseFloat(req.query.lat) || 12.9298;
      const userLng = parseFloat(req.query.lng) || 77.5838;
      const radiusKm = parseFloat(req.query.radius) || 25;
      const type = req.query.type || null;

      const filter = { status: 'verified' };
      if (type) filter.type = type;

      const facilities = await Facility.find(filter).lean();
      const results = [];

      for (const fac of facilities) {
        const distanceKm = haversineDistance(userLat, userLng, fac.latitude, fac.longitude);
        if (distanceKm <= radiusKm) {
          results.push({
            ...fac,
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
