/**
 * Reservation Entity
 */
class Reservation {
  constructor({ id, code, user_id, facility_id, medicine_id, quantity, status, reject_reason, hold_expires_at, created_at, confirmed_at, collected_at }) {
    this.id = id;
    this.code = code;
    this.user_id = user_id;
    this.facility_id = facility_id;
    this.medicine_id = medicine_id;
    this.quantity = quantity || 1;
    this.status = status; // 'pending' | 'confirmed' | 'rejected' | 'cancelled' | 'expired' | 'collected'
    this.reject_reason = reject_reason;
    this.hold_expires_at = hold_expires_at;
    this.created_at = created_at;
    this.confirmed_at = confirmed_at;
    this.collected_at = collected_at;
  }

  isExpired() {
    return new Date(this.hold_expires_at).getTime() < Date.now();
  }

  canBeCancelled() {
    return !['collected', 'cancelled', 'expired', 'rejected'].includes(this.status);
  }
}

module.exports = Reservation;
