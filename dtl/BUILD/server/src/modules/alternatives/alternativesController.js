const { Medicine, Facility, Inventory, GenericGroup, haversineDistance } = require('../../db/mongo');
const { FRESHNESS } = require('../../config/constants');

function getFreshness(lastUpdated) {
  if (!lastUpdated) return 'unknown';
  const diffMs = Date.now() - new Date(lastUpdated).getTime();
  if (diffMs < FRESHNESS.FRESH_MS) return 'fresh';
  if (diffMs <= FRESHNESS.AGING_MS) return 'aging';
  return 'stale';
}

const alternativesController = {
  // Get generic alternatives and nearest facility with stock
  async getAlternatives(req, res) {
    try {
      const { id } = req.params; // medicineId
      const userLat = parseFloat(req.query.lat) || 12.9298;
      const userLng = parseFloat(req.query.lng) || 77.5838;

      const medicine = await Medicine.findOne({ id }).lean();
      if (!medicine) {
        return res.status(404).json({ error: { code: 'MEDICINE_NOT_FOUND', message: 'Medicine not found' } });
      }

      // 1. Same exact medicine in other facilities (where status is in_stock or low)
      const sameInv = await Inventory.find({
        medicine_id: id,
        status: { $in: ['in_stock', 'low'] }
      }).lean();

      const facIds = sameInv.map(i => i.facility_id);
      const facilities = await Facility.find({ id: { $in: facIds }, status: 'verified' }).lean();
      const facMap = new Map(facilities.map(f => [f.id, f]));

      const sameMedicineFacilities = [];
      for (const inv of sameInv) {
        const fac = facMap.get(inv.facility_id);
        if (!fac) continue;
        const distanceKm = haversineDistance(userLat, userLng, fac.latitude, fac.longitude);
        sameMedicineFacilities.push({
          inventory_id: inv.id,
          status: inv.status,
          quantity: inv.quantity,
          unit_price: inv.unit_price ?? medicine.price ?? null,
          freshness: getFreshness(inv.last_updated),
          last_updated: inv.last_updated,
          facility_id: fac.id,
          facility_name: fac.name,
          facility_type: fac.type,
          facility_address: fac.address,
          latitude: fac.latitude,
          longitude: fac.longitude,
          phone: fac.phone,
          reliability_score: fac.reliability_score,
          distance_km: parseFloat(distanceKm.toFixed(2))
        });
      }
      sameMedicineFacilities.sort((a, b) => a.distance_km - b.distance_km);

      // 2. Generic Group Alternatives (same composition/group, different brand/generic name in stock)
      let genericAlternatives = [];
      let genericGroupInfo = null;

      if (medicine.generic_group_id) {
        genericGroupInfo = await GenericGroup.findOne({ id: medicine.generic_group_id }).lean();

        const altMedicines = await Medicine.find({
          generic_group_id: medicine.generic_group_id,
          id: { $ne: medicine.id }
        }).lean();

        const altMedIds = altMedicines.map(m => m.id);
        const altMedMap = new Map(altMedicines.map(m => [m.id, m]));

        const altInv = await Inventory.find({
          medicine_id: { $in: altMedIds },
          status: { $in: ['in_stock', 'low'] }
        }).lean();

        const altFacIds = altInv.map(i => i.facility_id);
        const altFacilities = await Facility.find({ id: { $in: altFacIds }, status: 'verified' }).lean();
        const altFacMap = new Map(altFacilities.map(f => [f.id, f]));

        for (const inv of altInv) {
          const fac = altFacMap.get(inv.facility_id);
          const med = altMedMap.get(inv.medicine_id);
          if (!fac || !med) continue;

          const distanceKm = haversineDistance(userLat, userLng, fac.latitude, fac.longitude);
          genericAlternatives.push({
            medicine_id: med.id,
            brand_name: med.brand_name,
            generic_name: med.generic_name,
            composition: med.composition,
            strength: med.strength,
            form: med.form,
            is_generic: Boolean(med.is_generic || fac.type === 'jan_aushadhi'),
            unit_price: inv.unit_price ?? med.price ?? null,
            inventory_id: inv.id,
            status: inv.status,
            quantity: inv.quantity,
            freshness: getFreshness(inv.last_updated),
            last_updated: inv.last_updated,
            facility_id: fac.id,
            facility_name: fac.name,
            facility_type: fac.type,
            facility_address: fac.address,
            latitude: fac.latitude,
            longitude: fac.longitude,
            phone: fac.phone,
            reliability_score: fac.reliability_score,
            distance_km: parseFloat(distanceKm.toFixed(2))
          });
        }
        genericAlternatives.sort((a, b) => a.distance_km - b.distance_km);
      }

      return res.json({
        searched_medicine: {
          id: medicine.id,
          brand_name: medicine.brand_name,
          generic_name: medicine.generic_name,
          composition: medicine.composition,
          strength: medicine.strength,
          form: medicine.form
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
