const { FRESHNESS } = require('../constants/AppConstants');

/**
 * FreshnessService - Domain Service for assessing inventory recency and confidence
 */
class FreshnessService {
  /**
   * Evaluates freshness classification and generates user-friendly labels
   */
  static calculateFreshness(lastUpdatedStr) {
    if (!lastUpdatedStr) {
      return { state: 'stale', label: 'Unverified', ageHours: null };
    }

    const diffMs = Date.now() - new Date(lastUpdatedStr).getTime();
    const ageHours = Math.max(0, Math.round(diffMs / 3600000));

    if (diffMs <= FRESHNESS.FRESH_MS) {
      return {
        state: 'fresh',
        label: ageHours === 0 ? 'Updated just now' : `Updated ${ageHours}h ago`,
        ageHours
      };
    } else if (diffMs <= FRESHNESS.AGING_MS) {
      return {
        state: 'aging',
        label: `May be outdated (${ageHours}h ago)`,
        ageHours
      };
    } else {
      return {
        state: 'stale',
        label: `Unverified (${Math.round(ageHours / 24)}d ago)`,
        ageHours
      };
    }
  }

  /**
   * Generates quantity hint string for UI consumption
   */
  static formatQuantityHint(quantity, status) {
    if (status === 'out_of_stock') return '0';
    if (quantity === null || quantity === undefined) {
      return status === 'in_stock' ? 'Available' : 'Low stock';
    }
    if (quantity > 100) return '100+';
    if (quantity > 50) return '50+';
    if (quantity > 20) return '20+';
    return `${quantity}`;
  }
}

module.exports = FreshnessService;
