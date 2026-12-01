const GeoService = require('../../../core/services/GeoService');
const FreshnessService = require('../../../core/services/FreshnessService');
const RankingService = require('../../../core/services/RankingService');

/**
 * SearchMedicinesUseCase - Orchestrates geo-ranked medicine availability search
 */
class SearchMedicinesUseCase {
  constructor({ medicineRepository, inventoryRepository }) {
    this.medicineRepository = medicineRepository;
    this.inventoryRepository = inventoryRepository;
  }

  async execute({ query, userLat = 12.9352, userLng = 77.5840, radiusKm = 15.0, facilityType = null, inStockOnly = false }) {
    const q = (query || '').trim();

    // 1. Identify matched medicines
    const matchedMedicines = this.medicineRepository.searchByNameOrAlias(q, 10);
    if (!matchedMedicines || matchedMedicines.length === 0) {
      return {
        query: q,
        matched_medicines: [],
        results: []
      };
    }

    const matchedIds = matchedMedicines.map(m => m.id);

    // 2. Fetch inventory records from verified facilities
    const rawRows = this.inventoryRepository.getInventoryByMedicineIds(matchedIds, facilityType, inStockOnly);

    // 3. Score and rank items
    const allRanked = rawRows.map(row => {
      const distanceKm = GeoService.haversineDistance(
        userLat,
        userLng,
        row.facility_latitude,
        row.facility_longitude
      );

      const freshness = FreshnessService.calculateFreshness(row.last_updated);

      const rankingScore = RankingService.computeScore({
        distanceKm,
        radiusKm,
        status: row.status,
        freshnessState: freshness.state,
        reliabilityScore: row.reliability_score
      });

      const canReserve = RankingService.canReserve({
        status: row.status,
        freshnessState: freshness.state
      });

      return {
        inventory_id: row.inventory_id,
        facility: {
          id: row.facility_id,
          name: row.facility_name,
          type: row.facility_type,
          address: row.facility_address,
          latitude: row.facility_latitude,
          longitude: row.facility_longitude,
          phone: row.facility_phone,
          hours: JSON.parse(row.facility_hours || '{}'),
          distance_km: parseFloat(distanceKm.toFixed(2))
        },
        medicine: {
          id: row.medicine_id,
          brand_name: row.brand_name,
          generic_name: row.generic_name,
          composition: row.composition,
          strength: row.strength,
          form: row.form,
          generic_group_id: row.generic_group_id
        },
        status: row.status,
        quantity: row.quantity,
        reserved_quantity: row.reserved_quantity,
        quantity_hint: FreshnessService.formatQuantityHint(row.quantity, row.status),
        last_updated: row.last_updated,
        freshness: freshness.state,
        freshness_label: freshness.label,
        reliability_score: row.reliability_score,
        can_reserve: canReserve,
        ranking_score: rankingScore
      };
    }).sort((a, b) => b.ranking_score - a.ranking_score);

    // Filter by radius; fallback to all if empty outside radius
    let filteredResults = allRanked.filter(r => r.facility.distance_km <= radiusKm);
    let isFallback = false;
    if (filteredResults.length === 0 && allRanked.length > 0) {
      filteredResults = allRanked;
      isFallback = true;
    }

    return {
      query: q,
      user_location: { latitude: userLat, longitude: userLng },
      radius_km: radiusKm,
      matched_medicines: matchedMedicines,
      total_results: filteredResults.length,
      fallback_outside_radius: isFallback,
      results: filteredResults
    };
  }
}

module.exports = SearchMedicinesUseCase;
