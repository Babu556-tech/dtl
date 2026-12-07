const { Medicine, Facility, Inventory, GenericGroup, haversineDistance } = require('../../db/mongo');
const { evaluateAvailability } = require('../../domain/availability');
const { isExactGenericEquivalent, computePricePerUnit } = require('../../domain/compositionMatcher');
const { expireOverdueReservations } = require('../../services/reservationService');
const { getReliabilitySummaries } = require('../trust/trustController');

const PHARMACIST_NOTE = 'Same composition, strength and form. Confirm any substitution with your pharmacist or prescriber.';

const alternativesController = {
  // Get exact generic equivalents (identical composition set + strength + dosage form) & same medicine nearby
  async getAlternatives(req, res) {
    try {
      const { id } = req.params;
      const userLat = parseFloat(req.query.lat) || 12.9298;
      const userLng = parseFloat(req.query.lng) || 77.5838;
      const now = new Date();

      await expireOverdueReservations({ now });

      const medicine = await Medicine.findOne({ id }).lean();
      if (!medicine) {
        return res.status(404).json({ error: { code: 'MEDICINE_NOT_FOUND', message: 'Medicine not found' } });
      }

      // 1. Same exact medicine at verified facilities
      const sameInv = await Inventory.find({
        medicine_id: id,
        status: { $in: ['in_stock', 'low'] }
      }).lean();

      const sameFacIds = [...new Set(sameInv.map(i => i.facility_id))];
      const sameFacilities = await Facility.find({ id: { $in: sameFacIds }, status: 'verified' }).lean();
      const sameFacMap = new Map(sameFacilities.map(f => [f.id, f]));
      const sameRelMap = await getReliabilitySummaries(sameFacilities);

      const sameMedicineFacilities = [];
      for (const inv of sameInv) {
        const fac = sameFacMap.get(inv.facility_id);
        if (!fac) continue;
        const avail = evaluateAvailability({ inventory: inv, facility: fac, requestedQuantity: 1, now });
        if (avail.state !== 'reservable' && avail.freshness !== 'fresh' && avail.freshness !== 'aging') continue;

        const distanceKm = haversineDistance(userLat, userLng, fac.latitude, fac.longitude);
        const unitPrice = inv.unit_price ?? medicine.price ?? null;
        sameMedicineFacilities.push({
          inventory_id: inv.id,
          status: inv.status,
          availability_state: avail.state,
          available_quantity: avail.availableQuantity,
          quantity: inv.quantity,
          unit_price: unitPrice,
          price_per_unit: computePricePerUnit(unitPrice, medicine.pack_size),
          pack_size: medicine.pack_size || '10 units',
          freshness: avail.freshness,
          freshness_label: avail.freshnessLabel,
          last_verified_at: avail.lastVerifiedAt,
          last_updated: inv.last_updated,
          is_open: avail.isOpen,
          today_hours: avail.todayHoursLabel,
          facility_id: fac.id,
          facility_name: fac.name,
          facility_type: fac.type,
          facility_address: fac.address,
          latitude: fac.latitude,
          longitude: fac.longitude,
          phone: fac.phone,
          reliability_score: fac.reliability_score,
          reliability: sameRelMap.get(fac.id) || null,
          distance_km: parseFloat(distanceKm.toFixed(2))
        });
      }
      sameMedicineFacilities.sort((a, b) => a.distance_km - b.distance_km);

      // 2. Exact generic substitutes: must match identical composition set, strength AND dosage form
      const allCandidateMeds = await Medicine.find({ id: { $ne: medicine.id } }).lean();
      const exactMatches = allCandidateMeds.filter(candidate => isExactGenericEquivalent(medicine, candidate));

      const altMedIds = exactMatches.map(m => m.id);
      const altMedMap = new Map(exactMatches.map(m => [m.id, m]));

      let genericAlternatives = [];
      if (altMedIds.length > 0) {
        const altInv = await Inventory.find({
          medicine_id: { $in: altMedIds },
          status: { $in: ['in_stock', 'low'] }
        }).lean();

        const altFacIds = [...new Set(altInv.map(i => i.facility_id))];
        const altFacilities = await Facility.find({ id: { $in: altFacIds }, status: 'verified' }).lean();
        const altFacMap = new Map(altFacilities.map(f => [f.id, f]));
        const altRelMap = await getReliabilitySummaries(altFacilities);

        for (const inv of altInv) {
          const fac = altFacMap.get(inv.facility_id);
          const med = altMedMap.get(inv.medicine_id);
          if (!fac || !med) continue;

          const avail = evaluateAvailability({ inventory: inv, facility: fac, requestedQuantity: 1, now });
          if (avail.freshness === 'stale' || avail.availableQuantity <= 0) continue;

          const distanceKm = haversineDistance(userLat, userLng, fac.latitude, fac.longitude);
          const unitPrice = inv.unit_price ?? med.price ?? null;
          genericAlternatives.push({
            medicine_id: med.id,
            brand_name: med.brand_name,
            generic_name: med.generic_name,
            composition: med.composition,
            strength: med.strength,
            form: med.form,
            requires_prescription: Boolean(med.requires_prescription),
            is_generic: Boolean(med.is_generic || fac.type === 'jan_aushadhi'),
            unit_price: unitPrice,
            price_per_unit: computePricePerUnit(unitPrice, med.pack_size),
            pack_size: med.pack_size || '10 units',
            inventory_id: inv.id,
            status: inv.status,
            availability_state: avail.state,
            available_quantity: avail.availableQuantity,
            quantity: inv.quantity,
            freshness: avail.freshness,
            freshness_label: avail.freshnessLabel,
            last_verified_at: avail.lastVerifiedAt,
            last_updated: inv.last_updated,
            is_open: avail.isOpen,
            today_hours: avail.todayHoursLabel,
            facility_id: fac.id,
            facility_name: fac.name,
            facility_type: fac.type,
            facility_address: fac.address,
            latitude: fac.latitude,
            longitude: fac.longitude,
            phone: fac.phone,
            reliability_score: fac.reliability_score,
            reliability: altRelMap.get(fac.id) || null,
            distance_km: parseFloat(distanceKm.toFixed(2)),
            note: PHARMACIST_NOTE
          });
        }
        genericAlternatives.sort((a, b) => a.distance_km - b.distance_km);
      }

      const genericGroupInfo = medicine.generic_group_id
        ? await GenericGroup.findOne({ id: medicine.generic_group_id }).lean()
        : null;

      return res.json({
        pharmacist_note: PHARMACIST_NOTE,
        searched_medicine: {
          id: medicine.id,
          brand_name: medicine.brand_name,
          generic_name: medicine.generic_name,
          composition: medicine.composition,
          strength: medicine.strength,
          form: medicine.form,
          pack_size: medicine.pack_size || '10 units',
          price: medicine.price ?? null,
          price_per_unit: computePricePerUnit(medicine.price, medicine.pack_size)
        },
        generic_group: genericGroupInfo,
        same_medicine_in_stock_elsewhere: sameMedicineFacilities,
        generic_substitutes: genericAlternatives
      });
    } catch (err) {
      console.error('[ALTERNATIVES] Error:', err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  }
};

module.exports = alternativesController;
