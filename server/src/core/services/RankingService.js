const { RANKING_WEIGHTS } = require('../constants/AppConstants');

/**
 * RankingService - Domain Service for 4-Factor multi-criteria search ranking
 * Formula: 0.40 * Distance + 0.30 * Availability + 0.20 * Freshness + 0.10 * Reliability
 */
class RankingService {
  static computeScore({ distanceKm, radiusKm, status, freshnessState, reliabilityScore = 80 }) {
    // 1. Distance Score: linear decay within radius
    const distanceScore = Math.max(0, 1 - (distanceKm / (radiusKm || 15.0)));

    // 2. Availability Score
    let availabilityScore = 0.0;
    if (status === 'in_stock') availabilityScore = 1.0;
    else if (status === 'low') availabilityScore = 0.5;

    // 3. Freshness Score
    let freshnessScore = 0.0;
    if (freshnessState === 'fresh') freshnessScore = 1.0;
    else if (freshnessState === 'aging') freshnessScore = 0.5;

    // 4. Reliability Score (0..1 normalized)
    const normalizedReliability = (reliabilityScore || 80) / 100;

    const totalScore =
      (RANKING_WEIGHTS.DISTANCE * distanceScore) +
      (RANKING_WEIGHTS.AVAILABILITY * availabilityScore) +
      (RANKING_WEIGHTS.FRESHNESS * freshnessScore) +
      (RANKING_WEIGHTS.RELIABILITY * normalizedReliability);

    return parseFloat(totalScore.toFixed(3));
  }

  static canReserve({ status, freshnessState }) {
    return (status === 'in_stock' || status === 'low') && freshnessState !== 'stale';
  }
}

module.exports = RankingService;
