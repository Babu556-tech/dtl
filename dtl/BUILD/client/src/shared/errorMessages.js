/**
 * Maps canonical API error.code values to localized user-friendly UI messages.
 */
export function getTranslatedErrorMessage(err, t = {}) {
  const code = err?.code;
  if (code === 'INSUFFICIENT_STOCK') {
    return t.err_insufficient_stock || 'Insufficient stock available for this quantity right now.';
  }
  if (code === 'INVENTORY_NOT_FOUND') {
    return t.err_inventory_not_found || 'No verified inventory record exists for this medicine here.';
  }
  if (code === 'CLOSING_SOON') {
    return t.err_closing_soon || 'This pharmacy closes within 60 minutes. New holds are closed for today.';
  }
  if (code === 'PHARMACY_CLOSED') {
    return t.err_pharmacy_closed || 'This pharmacy is currently closed.';
  }
  if (code === 'STOCK_NOT_FRESH') {
    return t.err_stock_not_fresh || 'Stock verified over 24 hours ago cannot be reserved. Please call the pharmacy first.';
  }
  if (code === 'INVALID_STATE_TRANSITION') {
    return t.err_invalid_transition || 'This reservation status has already changed and cannot perform that action.';
  }
  if (code === 'FORBIDDEN_FACILITY' || code === 'FACILITY_ACCESS_DENIED') {
    return t.err_forbidden_facility || 'You are not authorized to act on behalf of this facility.';
  }
  if (code === 'RATE_LIMITED') {
    return t.err_rate_limited || 'Too many attempts. Please wait a minute before trying again.';
  }
  if (code === 'IDEMPOTENCY_KEY_REQUIRED') {
    return t.err_idempotency || 'Could not safely confirm hold key. Please refresh and try again.';
  }
  return err?.message || t.err_generic || 'Something went wrong. Please try again.';
}

