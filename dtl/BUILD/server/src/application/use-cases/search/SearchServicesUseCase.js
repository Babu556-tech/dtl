const GeoService = require('../../../core/services/GeoService');
const FreshnessService = require('../../../core/services/FreshnessService');

/**
 * SearchServicesUseCase - Search diagnostic tests and healthcare services
 */
class SearchServicesUseCase {
  constructor({ inventoryRepository }) {
    this.inventoryRepository = inventoryRepository;
  }

  async execute({ query, userLat = 12.9352, userLng = 77.5840, radiusKm = 20.0 }) {
    const q = (query || '').trim();
    const rows = this.inventoryRepository.searchServices(q);

    const results = rows.map(r => {
      const distanceKm = GeoService.haversineDistance(userLat, userLng, r.facility_latitude, r.facility_longitude);
      const freshness = FreshnessService.calculateFreshness(r.last_updated);

      return {
        service: {
          id: r.service_id,
          name: r.service_name,
          category: r.service_category
        },
        facility: {
          id: r.facility_id,
          name: r.facility_name,
          type: r.facility_type,
          address: r.facility_address,
          latitude: r.facility_latitude,
          longitude: r.facility_longitude,
          phone: r.facility_phone,
          hours: JSON.parse(r.facility_hours || '{}'),
          distance_km: parseFloat(distanceKm.toFixed(2))
        },
        available: Boolean(r.available),
        price: r.price !== null ? r.price : 0,
        is_free: r.price === 0,
        last_updated: r.last_updated,
        freshness: freshness.state,
        freshness_label: freshness.label,
        reliability_score: r.reliability_score
      };
    });

    let filtered = results.filter(r => r.facility.distance_km <= radiusKm);
    if (filtered.length === 0 && results.length > 0) {
      filtered = results;
    }
    filtered.sort((a, b) => a.facility.distance_km - b.facility.distance_km);

    return {
      query: q,
      total_results: filtered.length,
      results: filtered
    };
  }
}

module.exports = SearchServicesUseCase;
