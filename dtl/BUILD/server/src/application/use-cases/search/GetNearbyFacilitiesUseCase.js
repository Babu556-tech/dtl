const GeoService = require('../../../core/services/GeoService');

/**
 * GetNearbyFacilitiesUseCase - Retrieves verified facilities sorted by geodesic proximity
 */
class GetNearbyFacilitiesUseCase {
  constructor({ facilityRepository }) {
    this.facilityRepository = facilityRepository;
  }

  async execute({ userLat = 12.9352, userLng = 77.5840, radiusKm = 20.0, type = null }) {
    const rawFacilities = this.facilityRepository.getVerified(type);

    const facilities = rawFacilities
      .map(f => {
        const distanceKm = GeoService.haversineDistance(userLat, userLng, f.latitude, f.longitude);
        return {
          ...f,
          hours: JSON.parse(f.hours || '{}'),
          distance_km: parseFloat(distanceKm.toFixed(2))
        };
      })
      .filter(f => f.distance_km <= radiusKm)
      .sort((a, b) => a.distance_km - b.distance_km);

    return { facilities };
  }
}

module.exports = GetNearbyFacilitiesUseCase;
