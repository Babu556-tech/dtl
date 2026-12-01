/**
 * TrustScoreService - Domain Service calculating dynamic facility reliability ratings
 */
class TrustScoreService {
  /**
   * Computes reliability score based on patient feedback, reservation fulfillment, and reported discrepancies
   * @param {Object} feedbackStats - { total, positive, avg_rating }
   * @param {Object} reservationStats - { total, collected, rejected }
   * @param {number} openReportCount - Number of unresolved discrepancies
   * @returns {number} Integer between 20 and 100
   */
  static calculateScore({ feedbackStats, reservationStats, openReportCount = 0 }) {
    // 1. Feedback score (weight 50%)
    let feedbackScore = 90;
    if (feedbackStats && feedbackStats.total > 0) {
      feedbackScore = (feedbackStats.positive / feedbackStats.total) * 100;
    }

    // 2. Reservation fulfillment score (weight 30%)
    let resScore = 85;
    if (reservationStats && reservationStats.total > 0) {
      resScore = Math.max(50, 100 - (reservationStats.rejected / reservationStats.total) * 40);
    }

    // 3. Discrepancy penalty (weight 20%)
    const penalty = Math.min(30, openReportCount * 8);

    // Composite 20..100 score
    const computedScore = Math.max(
      20,
      Math.min(100, Math.round((feedbackScore * 0.5) + (resScore * 0.3) + 20 - penalty))
    );

    return computedScore;
  }
}

module.exports = TrustScoreService;
