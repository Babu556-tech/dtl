/**
 * InventoryItem Entity
 */
class InventoryItem {
  constructor({ id, facility_id, medicine_id, status, quantity, reserved_quantity, updated_by, last_updated }) {
    this.id = id;
    this.facility_id = facility_id;
    this.medicine_id = medicine_id;
    this.status = status; // 'in_stock' | 'low' | 'out_of_stock'
    this.quantity = quantity;
    this.reserved_quantity = reserved_quantity || 0;
    this.updated_by = updated_by;
    this.last_updated = last_updated;
  }

  get availableQuantity() {
    if (this.quantity === null || this.quantity === undefined) return null;
    return Math.max(0, this.quantity - this.reserved_quantity);
  }

  canFulfill(requestedQty = 1) {
    if (this.status === 'out_of_stock') return false;
    if (this.quantity === null) return true;
    return this.availableQuantity >= requestedQty;
  }
}

module.exports = InventoryItem;
