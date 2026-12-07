const crypto = require('crypto');
const { Medicine, Facility, Inventory, Service, FacilityService, SearchEvent, haversineDistance } = require('../../db/mongo');
const { evaluateAvailability } = require('../../domain/availability');
const { isExactGenericEquivalent, computePricePerUnit } = require('../../domain/compositionMatcher');
const { searchIndexService, normalizeText } = require('../../services/searchIndexService');
const { expireOverdueReservations } = require('../../services/reservationService');
const { getReliabilitySummaries } = require('../trust/trustController');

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

function getFreshnessBucket(r) {
  if (r.availability_state === 'unknown' || r.status === 'unknown') return 5;
  if (r.freshness === 'stale') return 4;
  if (r.availability_state === 'out_of_stock' || r.status === 'out_of_stock') return 3;
  if (r.freshness === 'aging') return 2;
  if (r.availability_state === 'reservable') return 0;
  return 1;
}

const searchController = {
  // Autocomplete suggestions returning distinct strengths/forms & brand/generic labels (~8 items)
  async suggestMedicines(req, res) {
    try {
      const rawQ = Array.isArray(req.query.q) ? req.query.q[0] : req.query.q;
      const q = String(rawQ || '').slice(0, 120).trim();
      if (!q) {
        return res.json({ suggestions: [], is_symptom_intent: false });
      }

      await searchIndexService.ensureLoaded();
      const { symptomCategory, matches } = await searchIndexService.searchCatalog(q);
      if (symptomCategory) {
        return res.json({
          suggestions: [],
          is_symptom_intent: true,
          symptom_category: symptomCategory
        });
      }

      const suggestions = matches.slice(0, 8).map(({ med, match_reason, matched_label }) => ({
        id: med.id,
        brand_name: med.brand_name,
        generic_name: med.generic_name,
        composition: med.composition,
        strength: med.strength || '',
        form: med.form || 'tablet',
        is_generic: Boolean(med.is_generic),
        label_type: med.is_generic ? 'generic' : 'brand',
        match_reason,
        matched_label,
        type: 'medicine'
      }));

      return res.json({ suggestions, is_symptom_intent: false });
    } catch (err) {
      console.error('[SEARCH] Suggestions error:', err?.message || err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Unable to fetch suggestions right now.' } });
    }
  },

  // Stage 1: Eligibility via evaluateAvailability | Stage 2: Patient-selected sort (no composite score)
  async searchMedicines(req, res) {
    try {
      const rawQ = Array.isArray(req.query.q) ? req.query.q[0] : req.query.q;
      const q = String(rawQ || '').slice(0, 120).trim();
      const medicineIdFilter = String(req.query.medicine_id || '').trim() || null;
      const strengthFilter = String(req.query.strength || '').trim() || null;
      const formFilter = String(req.query.form || '').trim() || null;
      const sortMode = ['freshest', 'nearest', 'cheapest'].includes(req.query.sort) ? req.query.sort : 'freshest';
      const parsedLat = Number(req.query.lat);
      const parsedLng = Number(req.query.lng);
      const userLat = Number.isFinite(parsedLat) ? parsedLat : 12.9298;
      const userLng = Number.isFinite(parsedLng) ? parsedLng : 77.5838;
      const facilityType = req.query.facility_type || req.query.type || null;
      const inStockOnly = req.query.in_stock_only === 'true' || req.query.inStockOnly === 'true' || req.query.inStockOnly === true;
      const lang = ['en', 'kn', 'hi'].includes(req.query.lang) ? req.query.lang : 'en';
      const now = new Date();
      await expireOverdueReservations({ now }).catch((e) => console.warn('[SEARCH] lazy expiry warning:', e?.message));
      await searchIndexService.ensureLoaded();

      let matchedEntries = [];

      if (medicineIdFilter) {
        const directMed = await Medicine.findOne({ id: medicineIdFilter }).lean();
        if (directMed) {
          matchedEntries = [{
            med: directMed,
            match_reason: 'exact_brand',
            matched_label: directMed.brand_name
          }];
        }
      } else if (q) {
        const searchOutcome = await searchIndexService.searchCatalog(q, {
          strength: strengthFilter,
          form: formFilter
        });

        // Symptom-only query -> Ask your pharmacist category page (never map symptom to product)
        if (searchOutcome.symptomCategory) {
          await SearchEvent.create({
            id: 'se-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
            normalized_query: normalizeText(q),
            raw_query_redacted: q,
            result_count: 0,
            selected_medicine: null,
            is_symptom_intent: true,
            language: lang,
            timestamp: now
          }).catch(() => {});

          return res.json({
            meta: {
              query: q,
              total_results: 0,
              matched_medicines: 0,
              is_symptom_intent: true,
              strength_options: [],
              sort: sortMode
            },
            symptom_category: searchOutcome.symptomCategory,
            results: []
          });
        }

        // Strict no-results flow (zero fabricated matches)
        if (searchOutcome.matches.length === 0) {
          await SearchEvent.create({
            id: 'se-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
            normalized_query: normalizeText(q),
            raw_query_redacted: q,
            result_count: 0,
            selected_medicine: null,
            is_symptom_intent: false,
            language: lang,
            timestamp: now
          }).catch(() => {});

          return res.json({
            meta: {
              query: q,
              total_results: 0,
              matched_medicines: 0,
              not_in_catalog: true,
              strength_options: [],
              sort: sortMode
            },
            no_results: {
              not_in_catalog: true,
              message: 'This medicine is not in our current catalog.',
              spelling_suggestions: searchOutcome.spellingSuggestions,
              related_matches: searchOutcome.relatedMatches,
              composition_matches: searchOutcome.compositionMatches,
              categories: searchIndexService.getAllCategories()
            },
            results: []
          });
        }

        matchedEntries = searchOutcome.matches;
      } else {
        const defaultMeds = await Medicine.find({}).limit(20).lean();
        matchedEntries = defaultMeds.map(med => ({ med, match_reason: 'catalog', matched_label: med.brand_name }));
      }

      // Build distinct strength & dosage-form selector options across all matched medicines (never merged)
      const strengthOptionsMap = new Map();
      for (const entry of matchedEntries) {
        const m = entry.med;
        const optKey = `${m.id}`;
        if (!strengthOptionsMap.has(optKey)) {
          strengthOptionsMap.set(optKey, {
            medicine_id: m.id,
            brand_name: m.brand_name,
            generic_name: m.generic_name,
            composition: m.composition,
            strength: m.strength || '',
            form: m.form || 'tablet',
            is_generic: Boolean(m.is_generic),
            match_reason: entry.match_reason
          });
        }
      }
      const strengthOptions = [...strengthOptionsMap.values()];
      const distinctStrengthForms = new Set(
        strengthOptions.map(o => `${String(o.strength || '').toLowerCase()}|${String(o.form || '').toLowerCase()}`)
      );

      // Expand matched medicines with exact composition+strength+form generic siblings
      await searchIndexService.ensureLoaded();
      const baseMeds = matchedEntries.map(e => e.med);
      const matchMetaByMedId = new Map(matchedEntries.map(e => [e.med.id, e]));
      const expandedMedIds = new Set(baseMeds.map(m => m.id));
      const allMatchedMeds = [...baseMeds];

      if (q || medicineIdFilter) {
        for (const base of baseMeds) {
          for (const candidateEntry of searchIndexService.entries) {
            const candidate = candidateEntry.med;
            if (expandedMedIds.has(candidate.id)) continue;
            if (isExactGenericEquivalent(base, candidate)) {
              expandedMedIds.add(candidate.id);
              allMatchedMeds.push(candidate);
              matchMetaByMedId.set(candidate.id, {
                med: candidate,
                match_reason: 'exact_generic',
                matched_label: candidate.generic_name
              });
            }
          }
        }
      }

      const medicineIds = allMatchedMeds.map(m => m.id);
      const medicineMap = new Map(allMatchedMeds.map(m => [m.id, m]));

      const invFilter = { medicine_id: { $in: medicineIds } };
      if (inStockOnly) {
        invFilter.status = { $in: ['in_stock', 'low'] };
      }

      const inventoryItems = await Inventory.find(invFilter).lean();
      const facilityIds = [...new Set(inventoryItems.map(i => i.facility_id))];
      const facFilter = { id: { $in: facilityIds }, status: 'verified' };
      if (facilityType) {
        facFilter.type = facilityType;
      }

      const facilities = await Facility.find(facFilter).lean();
      const facilityMap = new Map(facilities.map(f => [f.id, f]));
      const reliabilityMap = await getReliabilitySummaries(facilities);

      // Compute exact alternative counts (verified facilities with identical composition+strength+form)
      const allVerifiedFacs = await Facility.find({ status: 'verified' }).select('id').lean();
      const verifiedFacSet = new Set(allVerifiedFacs.map(f => f.id));
      const exactSiblingMap = new Map();
      for (const m of allMatchedMeds) {
        const siblings = allMatchedMeds.filter(c => isExactGenericEquivalent(m, c)).map(c => c.id);
        exactSiblingMap.set(m.id, new Set(siblings));
      }

      const stockedGroupInv = await Inventory.find({
        medicine_id: { $in: medicineIds },
        status: { $in: ['in_stock', 'low'] }
      }).select('facility_id medicine_id').lean();
      const verifiedStockedInv = stockedGroupInv.filter(i => verifiedFacSet.has(i.facility_id));

      const countAlternativesForMed = (med, excludeFacilityId = null) => {
        const sibSet = exactSiblingMap.get(med.id) || new Set([med.id]);
        return verifiedStockedInv.filter(i =>
          sibSet.has(i.medicine_id) &&
          !(i.medicine_id === med.id && i.facility_id === excludeFacilityId)
        ).length;
      };

      const results = [];
      const medsWithResults = new Set();

      for (const item of inventoryItems) {
        const facility = facilityMap.get(item.facility_id);
        const medicine = medicineMap.get(item.medicine_id);
        if (!facility || !medicine) continue;

        medsWithResults.add(medicine.id);
        const distanceKm = haversineDistance(userLat, userLng, facility.latitude, facility.longitude);
        const availability = evaluateAvailability({ inventory: item, facility, requestedQuantity: 1, now });
        const matchMeta = matchMetaByMedId.get(medicine.id) || { match_reason: 'exact_brand', matched_label: medicine.brand_name };
        const relSummary = reliabilityMap.get(facility.id) || { tier: 'insufficient', sample_count: 0, rate_percent: 90, label: 'Insufficient feedback (0)' };

        const resolvedPrice = item.unit_price !== null && item.unit_price !== undefined
          ? item.unit_price
          : (medicine.price !== null && medicine.price !== undefined ? medicine.price : null);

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
            requires_prescription: Boolean(medicine.requires_prescription),
            pack_size: medicine.pack_size || '10 units',
            price: resolvedPrice,
            price_per_unit: computePricePerUnit(resolvedPrice, medicine.pack_size),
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
            opening_hours: facility.opening_hours,
            today_hours: availability.todayHoursLabel,
            reliability_score: facility.reliability_score,
            reliability: relSummary,
            hours: facility.hours
          },
          inventory: {
            status: item.status,
            quantity: item.quantity,
            quantity_hint: formatQuantityHint(item.quantity, item.status),
            reserved_quantity: item.reserved_quantity,
            unit_price: resolvedPrice,
            price_per_unit: computePricePerUnit(resolvedPrice, medicine.pack_size)
          },
          match_reason: matchMeta.match_reason,
          matched_label: matchMeta.matched_label,
          status: item.status,
          quantity: item.quantity,
          quantity_hint: formatQuantityHint(item.quantity, item.status),
          available_quantity: availability.availableQuantity,
          availability_state: availability.state,
          availability_reason: availability.reasonCode,
          is_open: availability.isOpen,
          closing_at: availability.closingAt ? availability.closingAt.toISOString() : null,
          today_hours: availability.todayHoursLabel,
          unit_price: resolvedPrice,
          price_per_unit: computePricePerUnit(resolvedPrice, medicine.pack_size),
          reserved_quantity: item.reserved_quantity,
          freshness: availability.freshness,
          freshness_label: availability.freshnessLabel,
          is_stale: availability.freshness === 'stale',
          age_hours: availability.ageHours,
          last_updated: item.last_updated,
          last_verified_at: availability.lastVerifiedAt,
          distance_km: parseFloat(distanceKm.toFixed(2)),
          alternatives_count: countAlternativesForMed(medicine, facility.id),
          reservation_allowed: availability.state === 'reservable',
          can_reserve: availability.state === 'reservable'
        });
      }

      // Missing inventory row for a matched Medicine means 'unknown', never 'out_of_stock'
      if (!inStockOnly && !facilityType) {
        for (const medicine of allMatchedMeds) {
          if (medsWithResults.has(medicine.id)) continue;
          const resolvedPrice = medicine.price !== null && medicine.price !== undefined ? medicine.price : null;
          const matchMeta = matchMetaByMedId.get(medicine.id) || { match_reason: 'exact_brand', matched_label: medicine.brand_name };
          results.push({
            inventory_id: null,
            medicine: {
              id: medicine.id,
              brand_name: medicine.brand_name,
              generic_name: medicine.generic_name,
              composition: medicine.composition,
              strength: medicine.strength,
              form: medicine.form,
              is_generic: medicine.is_generic || false,
              requires_prescription: Boolean(medicine.requires_prescription),
              pack_size: medicine.pack_size || '10 units',
              price: resolvedPrice,
              price_per_unit: computePricePerUnit(resolvedPrice, medicine.pack_size),
              manufacturer: medicine.manufacturer || '',
              generic_group_id: medicine.generic_group_id
            },
            facility: null,
            inventory: {
              status: 'unknown',
              quantity: null,
              quantity_hint: 'Unknown',
              reserved_quantity: 0,
              unit_price: resolvedPrice,
              price_per_unit: computePricePerUnit(resolvedPrice, medicine.pack_size)
            },
            match_reason: matchMeta.match_reason,
            matched_label: matchMeta.matched_label,
            status: 'unknown',
            availability_state: 'unknown',
            availability_reason: 'NO_INVENTORY_RECORD',
            quantity: null,
            quantity_hint: 'Unknown',
            available_quantity: 0,
            unit_price: resolvedPrice,
            price_per_unit: computePricePerUnit(resolvedPrice, medicine.pack_size),
            reserved_quantity: 0,
            freshness: 'unknown',
            freshness_label: 'Unknown (no inventory record)',
            is_stale: false,
            age_hours: null,
            last_updated: null,
            last_verified_at: null,
            distance_km: null,
            alternatives_count: countAlternativesForMed(medicine, null),
            reservation_allowed: false,
            can_reserve: false
          });
        }
      }

      // Stage 2 Sort (patient-selected sort with stale-data guardrail preserved)
      results.sort((a, b) => {
        const bA = getFreshnessBucket(a);
        const bB = getFreshnessBucket(b);

        if (sortMode === 'nearest') {
          const staleOrUnknownA = bA >= 4 ? bA : (bA === 3 ? 1 : 0);
          const staleOrUnknownB = bB >= 4 ? bB : (bB === 3 ? 1 : 0);
          if (staleOrUnknownA !== staleOrUnknownB) return staleOrUnknownA - staleOrUnknownB;
          const dA = a.distance_km ?? Infinity;
          const dB = b.distance_km ?? Infinity;
          if (dA !== dB) return dA - dB;
          return bA - bB;
        }

        if (sortMode === 'cheapest') {
          const staleOrUnknownA = bA >= 4 ? bA : (bA === 3 ? 1 : 0);
          const staleOrUnknownB = bB >= 4 ? bB : (bB === 3 ? 1 : 0);
          if (staleOrUnknownA !== staleOrUnknownB) return staleOrUnknownA - staleOrUnknownB;
          const pA = a.unit_price ?? Infinity;
          const pB = b.unit_price ?? Infinity;
          if (pA !== pB) return pA - pB;
          return (a.distance_km ?? Infinity) - (b.distance_km ?? Infinity);
        }

        // Default 'freshest': bucket order -> newest last_verified_at -> nearest distance
        if (bA !== bB) return bA - bB;
        const tA = a.last_verified_at ? new Date(a.last_verified_at).getTime() : 0;
        const tB = b.last_verified_at ? new Date(b.last_verified_at).getTime() : 0;
        if (tA !== tB) return tB - tA;
        return (a.distance_km ?? Infinity) - (b.distance_km ?? Infinity);
      });

      if (q) {
        await SearchEvent.create({
          id: 'se-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
          normalized_query: normalizeText(q),
          raw_query_redacted: q,
          result_count: results.length,
          selected_medicine: medicineIdFilter || null,
          is_symptom_intent: false,
          language: lang,
          timestamp: now
        }).catch(() => {});
      }

      return res.json({
        meta: {
          query: q,
          total_results: results.length,
          matched_medicines: allMatchedMeds.length,
          sort: sortMode,
          strength_options: strengthOptions,
          requires_strength_selection: distinctStrengthForms.size > 1 && !medicineIdFilter && !strengthFilter
        },
        results
      });
    } catch (err) {
      console.error('[SEARCH] Search error:', err?.message || err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Unable to complete medicine search right now.' } });
    }
  },

  // Record which medicine option a patient clicked (non-PII telemetry)
  async logSearchSelection(req, res) {
    try {
      const { query = '', selected_medicine = null, language = 'en' } = req.body || {};
      const lang = ['en', 'kn', 'hi'].includes(language) ? language : 'en';
      await SearchEvent.create({
        id: 'se-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
        normalized_query: normalizeText(query || 'selection'),
        raw_query_redacted: null,
        result_count: 1,
        selected_medicine,
        is_symptom_intent: false,
        language: lang,
        timestamp: new Date()
      });
      return res.status(201).json({ success: true });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Diagnostic Services Search (gated behind ENABLE_DIAGNOSTICS)
  async searchServices(req, res) {
    try {
      const q = (req.query.q || '').trim();
      const userLat = parseFloat(req.query.lat) || 12.9298;
      const userLng = parseFloat(req.query.lng) || 77.5838;

      let serviceFilter = {};
      if (q) {
        const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        serviceFilter = {
          $or: [{ name: regex }, { category: regex }, { department: regex }]
        };
      }

      const services = await Service.find(serviceFilter).lean();
      if (services.length === 0) return res.json({ results: [] });

      const serviceIds = services.map(s => s.id);
      const serviceMap = new Map(services.map(s => [s.id, s]));
      const facServices = await FacilityService.find({ service_id: { $in: serviceIds }, available: true }).lean();
      if (facServices.length === 0) return res.json({ results: [] });

      const facIds = [...new Set(facServices.map(fs => fs.facility_id))];
      const facilities = await Facility.find({ id: { $in: facIds }, status: 'verified' }).lean();
      const facMap = new Map(facilities.map(f => [f.id, f]));

      const results = [];
      for (const fs of facServices) {
        const srv = serviceMap.get(fs.service_id);
        const fac = facMap.get(fs.facility_id);
        if (!srv || !fac) continue;
        const distanceKm = haversineDistance(userLat, userLng, fac.latitude, fac.longitude);
        results.push({
          facility_service_id: fs.id || `${fs.facility_id}-${fs.service_id}`,
          service: {
            id: srv.id,
            name: srv.name,
            category: srv.category,
            department: srv.department || srv.category,
            turnaround_hours: srv.turnaround_hours || 4,
            price: fs.price ?? 0
          },
          facility: {
            id: fac.id,
            name: fac.name,
            type: fac.type,
            address: fac.address,
            phone: fac.phone,
            latitude: fac.latitude,
            longitude: fac.longitude,
            reliability_score: fac.reliability_score,
            hours: fac.hours
          },
          price: fs.price ?? 0,
          is_free: (fs.price ?? 0) === 0,
          available: fs.available,
          last_updated: fs.last_updated,
          distance_km: parseFloat(distanceKm.toFixed(2))
        });
      }

      results.sort((a, b) => a.distance_km - b.distance_km);
      return res.json({ meta: { query: q, total_results: results.length }, results });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  async getNearbyFacilities(req, res) {
    try {
      const lat = parseFloat(req.query.lat) || 12.9298;
      const lng = parseFloat(req.query.lng) || 77.5838;
      const radiusKm = parseFloat(req.query.radius) || 15;
      const type = req.query.type || null;

      const filter = { status: 'verified' };
      if (type) filter.type = type;

      const facilities = await Facility.find(filter).lean();
      const mapped = facilities
        .map(f => ({
          ...f,
          distance_km: parseFloat(haversineDistance(lat, lng, f.latitude, f.longitude).toFixed(2))
        }))
        .sort((a, b) => a.distance_km - b.distance_km);

      const withinRadius = mapped.filter(f => f.distance_km <= radiusKm);
      const outsideRadius = withinRadius.length === 0 && mapped.length > 0;

      return res.json({
        facilities: outsideRadius ? mapped : withinRadius,
        outside_radius: outsideRadius,
        radius_km: radiusKm
      });
    } catch (err) {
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
  },

  // Dedicated Medicine Details endpoint separating verified clinical metadata from reported facility stock
  async getMedicineById(req, res) {
    try {
      const { id } = req.params;
      const sortMode = ['freshest', 'nearest', 'cheapest'].includes(req.query.sort) ? req.query.sort : 'freshest';
      const userLat = parseFloat(req.query.lat) || 12.9298;
      const userLng = parseFloat(req.query.lng) || 77.5838;
      const now = new Date();

      await expireOverdueReservations({ medicineId: id, now });

      const medicine = await Medicine.findOne({ id }).lean();
      if (!medicine) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Medicine not found' } });
      }

      const [verifiedFacilities, invRows, allMeds] = await Promise.all([
        Facility.find({ status: 'verified' }).lean(),
        Inventory.find({ medicine_id: id }).lean(),
        Medicine.find({}).lean()
      ]);

      const invByFac = new Map(invRows.map(r => [r.facility_id, r]));
      const reliabilityMap = await getReliabilitySummaries(verifiedFacilities);

      const availabilityList = verifiedFacilities.map(facility => {
        const inv = invByFac.get(facility.id) || null;
        const avail = evaluateAvailability({ inventory: inv, facility, requestedQuantity: 1, now });
        const distanceKm = parseFloat(haversineDistance(userLat, userLng, facility.latitude, facility.longitude).toFixed(2));
        const resolvedPrice = inv?.unit_price !== null && inv?.unit_price !== undefined
          ? inv.unit_price
          : (medicine.price ?? null);

        let stockStatusLabel = 'no_information';
        if (avail.reasonCode === 'NO_INVENTORY_RECORD') stockStatusLabel = 'no_information';
        else if (avail.state === 'out_of_stock') stockStatusLabel = 'out_of_stock';
        else if (avail.freshness === 'aging' || avail.freshness === 'stale' || avail.state === 'needs_confirmation') stockStatusLabel = 'check_by_phone';
        else if (inv?.status === 'low' || (avail.availableQuantity > 0 && avail.availableQuantity <= 10)) stockStatusLabel = 'low_stock';
        else if (avail.state === 'reservable') stockStatusLabel = 'in_stock';

        return {
          facility_id: facility.id,
          facility: {
            id: facility.id,
            name: facility.name,
            type: facility.type,
            address: facility.address,
            locality: facility.locality || '',
            phone: facility.phone,
            latitude: facility.latitude,
            longitude: facility.longitude,
            opening_hours: facility.opening_hours,
            today_hours: avail.todayHoursLabel,
            reliability: reliabilityMap.get(facility.id) || { tier: 'insufficient', sample_count: 0, rate_percent: null, label: 'Insufficient evidence (0 feedback)' }
          },
          inventory_id: inv?.id || null,
          stock_status: stockStatusLabel,
          inventory_status: inv?.status || 'unknown',
          availability_state: avail.state,
          availability_reason: avail.reasonCode,
          quantity: inv ? inv.quantity : null,
          reserved_quantity: inv ? (inv.reserved_quantity || 0) : 0,
          available_quantity: avail.availableQuantity,
          freshness: avail.freshness,
          freshness_label: avail.freshnessLabel,
          last_verified_at: avail.lastVerifiedAt,
          age_hours: avail.ageHours,
          is_open: avail.isOpen,
          closing_at: avail.closingAt ? avail.closingAt.toISOString() : null,
          today_hours: avail.todayHoursLabel,
          unit_price: resolvedPrice,
          price_per_unit: computePricePerUnit(resolvedPrice, medicine.pack_size),
          distance_km: distanceKm,
          can_reserve: avail.state === 'reservable'
        };
      });

      availabilityList.sort((a, b) => {
        const bA = getFreshnessBucket({ ...a, status: a.inventory_status });
        const bB = getFreshnessBucket({ ...b, status: b.inventory_status });
        if (sortMode === 'nearest') {
          const sA = bA >= 4 ? bA : (bA === 3 ? 1 : 0);
          const sB = bB >= 4 ? bB : (bB === 3 ? 1 : 0);
          if (sA !== sB) return sA - sB;
          return a.distance_km - b.distance_km;
        }
        if (sortMode === 'cheapest') {
          const sA = bA >= 4 ? bA : (bA === 3 ? 1 : 0);
          const sB = bB >= 4 ? bB : (bB === 3 ? 1 : 0);
          if (sA !== sB) return sA - sB;
          const pA = a.unit_price ?? Infinity;
          const pB = b.unit_price ?? Infinity;
          if (pA !== pB) return pA - pB;
          return a.distance_km - b.distance_km;
        }
        if (bA !== bB) return bA - bB;
        const tA = a.last_verified_at ? new Date(a.last_verified_at).getTime() : 0;
        const tB = b.last_verified_at ? new Date(b.last_verified_at).getTime() : 0;
        if (tA !== tB) return tB - tA;
        return a.distance_km - b.distance_km;
      });

      const alternativeMeds = allMeds.filter(c => c.id !== medicine.id && isExactGenericEquivalent(medicine, c));
      const altMedIds = alternativeMeds.map(m => m.id);
      const altInventories = altMedIds.length > 0
        ? await Inventory.find({ medicine_id: { $in: altMedIds }, status: { $in: ['in_stock', 'low'] } }).lean()
        : [];
      const verifiedIdSet = new Set(verifiedFacilities.map(f => f.id));

      const alternatives = alternativeMeds.map(m => {
        const matchingRows = altInventories.filter(i => i.medicine_id === m.id && verifiedIdSet.has(i.facility_id));
        const lowestInv = matchingRows.reduce((min, i) => {
          const p = i.unit_price ?? m.price;
          return p !== null && p !== undefined && (min === null || p < min) ? p : min;
        }, m.price ?? null);

        return {
          id: m.id,
          brand_name: m.brand_name,
          generic_name: m.generic_name,
          composition: m.composition,
          strength: m.strength,
          form: m.form,
          pack_size: m.pack_size || '10 units',
          is_generic: Boolean(m.is_generic),
          requires_prescription: Boolean(m.requires_prescription),
          price: lowestInv,
          price_per_unit: computePricePerUnit(lowestInv, m.pack_size),
          verified_pharmacy_count: matchingRows.length
        };
      });

      return res.json({
        medicine: {
          id: medicine.id,
          brand_name: medicine.brand_name,
          generic_name: medicine.generic_name,
          composition: medicine.composition,
          strength: medicine.strength,
          form: medicine.form,
          category: medicine.category || 'other',
          pack_size: medicine.pack_size || '10 units',
          price: medicine.price ?? null,
          price_per_unit: computePricePerUnit(medicine.price, medicine.pack_size),
          requires_prescription: Boolean(medicine.requires_prescription),
          manufacturer: medicine.manufacturer || 'Unknown',
          manufacturer_verified: Boolean(medicine.manufacturer_verified),
          source_reference: medicine.source_reference || 'Curated demonstration catalog',
          price_basis: medicine.price_basis || 'Illustrative MRP',
          is_generic: Boolean(medicine.is_generic)
        },
        availability: availabilityList,
        alternatives,
        pharmacist_note: 'Same composition, strength and form. Confirm any substitution with your pharmacist or prescriber.'
      });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  }
};

module.exports = searchController;
