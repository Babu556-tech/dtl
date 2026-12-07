const API_BASE = '/api/v1';

export const apiClient = {
  getToken() {
    return localStorage.getItem('aushadhi_token') || '';
  },

  setToken(token) {
    if (token) localStorage.setItem('aushadhi_token', token);
    else localStorage.removeItem('aushadhi_token');
  },

  getUser() {
    try {
      return JSON.parse(localStorage.getItem('aushadhi_user') || 'null');
    } catch {
      return null;
    }
  },

  setUser(user) {
    if (user) localStorage.setItem('aushadhi_user', JSON.stringify(user));
    else localStorage.removeItem('aushadhi_user');
  },

  async request(endpoint, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers
    };

    const token = this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const url = `${API_BASE}${endpoint}`;
    let res;
    try {
      res = await fetch(url, { credentials: 'include', ...options, headers });
    } catch (netErr) {
      const error = new Error(netErr?.message || 'Network error while contacting Swasthya API');
      error.isNetworkError = true;
      throw error;
    }

    const raw = await res.json().catch(() => ({}));
    if (!res.ok || raw?.success === false) {
      const errorMsg = raw.error?.message || raw.message || `Request failed with status ${res.status}`;
      const err = new Error(errorMsg);
      err.code = raw.error?.code;
      err.details = raw.error?.details;
      err.status = res.status;
      throw err;
    }
    return raw.data !== undefined && typeof raw.data === 'object' && !Array.isArray(raw.data)
      ? { success: raw.success, message: raw.message, ...raw.data }
      : raw;
  },

  async getMeta() {
    return this.request('/meta');
  },

  // Auth: Username + Password & Google
  async login(username, password, role) {
    const data = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password, role })
    });
    if (data.accessToken) {
      this.setToken(data.accessToken);
      this.setUser(data.user);
    }
    return data;
  },

  async register(details) {
    const data = await this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(details)
    });
    if (data.accessToken) {
      this.setToken(data.accessToken);
      this.setUser(data.user);
    }
    return data;
  },

  // Legacy OTP compatibility fallback
  async requestOtp(phone) {
    return this.request('/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({ phone })
    });
  },

  async verifyOtp(phone, otp, name, role) {
    const data = await this.request('/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ phone, otp, name, role })
    });
    if (data.accessToken) {
      this.setToken(data.accessToken);
      this.setUser(data.user);
    }
    return data;
  },

  async logout() {
    try {
      await this.request('/auth/logout', { method: 'POST' });
    } catch {}
    this.setToken(null);
    this.setUser(null);
  },

  async getProfile() {
    return this.request('/me');
  },

  // Search & Discovery
  async searchMedicines(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/search/medicines?${query}`);
  },

  async logSearchSelection(query, selectedMedicine, language = 'en') {
    return this.request('/search/events', {
      method: 'POST',
      body: JSON.stringify({ query, selected_medicine: selectedMedicine, language })
    });
  },

  async suggest(q) {
    return this.request(`/medicines/suggest?q=${encodeURIComponent(q)}`);
  },

  async getMedicineById(medicineId, params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/medicines/${encodeURIComponent(medicineId)}${query ? `?${query}` : ''}`);
  },

  async getAlternatives(medicineId, lat, lng) {
    const query = new URLSearchParams({ lat, lng }).toString();
    return this.request(`/medicines/${medicineId}/alternatives?${query}`);
  },

  async searchServices(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/search/services?${query}`);
  },

  async getNearbyFacilities(lat, lng, radius, type) {
    const query = new URLSearchParams({ lat, lng, radius, ...(type ? { type } : {}) }).toString();
    return this.request(`/facilities/nearby?${query}`);
  },

  async geocode(address) {
    const query = new URLSearchParams(address ? { q: address } : {}).toString();
    return this.request(`/geocode?${query}`);
  },

  async getFacility(id) {
    return this.request(`/facilities/${id}`);
  },

  // Reservations
  async createReservation(facilityId, medicineId, quantity = 1, nickname = '', idempotencyKey = '') {
    return this.request('/reservations', {
      method: 'POST',
      body: JSON.stringify({
        facility_id: facilityId,
        medicine_id: medicineId,
        quantity,
        idempotency_key: idempotencyKey,
        ...(nickname && nickname.trim() ? { nickname: nickname.trim() } : {})
      })
    });
  },

  async getReservationById(id, secret = '') {
    return this.request(`/reservations/${encodeURIComponent(id)}`, {
      headers: secret ? { 'X-Reservation-Secret': secret } : {}
    });
  },

  async lookupReservationByCode(facilityId, code) {
    return this.request(`/facilities/${encodeURIComponent(facilityId)}/reservations/lookup?code=${encodeURIComponent(code)}`);
  },

  async getMyReservations() {
    return this.request('/me/reservations');
  },

  getReservationIcsUrl(id, secret = '') {
    return `${API_BASE}/reservations/${encodeURIComponent(id)}/ics${secret ? `?secret=${encodeURIComponent(secret)}` : ''}`;
  },

  async getPushPublicKey() {
    return this.request('/push/vapid-public-key');
  },

  async subscribePush(reservationId, secret, subscription) {
    return this.request('/push/subscribe', {
      method: 'POST',
      body: JSON.stringify({ reservation_id: reservationId, secret, subscription })
    });
  },

  async unsubscribePush(endpoint) {
    return this.request('/push/unsubscribe', {
      method: 'DELETE',
      body: JSON.stringify({ endpoint })
    });
  },

  async cancelReservation(id, secret) {
    return this.request(`/reservations/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ secret })
    });
  },

  // Facility Portal
  async getAllMedicines(q = '') {
    return this.request(`/medicines?q=${encodeURIComponent(q)}`);
  },

  async addInventoryItem(facilityId, payload) {
    return this.request(`/facilities/${facilityId}/inventory`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async deleteInventoryItem(facilityId, medicineId) {
    return this.request(`/facilities/${facilityId}/inventory/${medicineId}`, {
      method: 'DELETE'
    });
  },

  async getFacilityInventory(facilityId) {
    return this.request(`/facilities/${facilityId}/inventory`);
  },

  async updateStock(facilityId, medicineId, status, quantity) {
    return this.request(`/facilities/${facilityId}/inventory/${medicineId}`, {
      method: 'PUT',
      body: JSON.stringify({ status, quantity })
    });
  },

  async bulkUpdate(facilityId, payload) {
    return this.request(`/facilities/${facilityId}/inventory/bulk`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async importStockCsv(facilityId, rows, verifiedPhysically = false) {
    return this.request(`/facilities/${facilityId}/inventory/import`, {
      method: 'POST',
      body: JSON.stringify({ rows, verified_physically: Boolean(verifiedPhysically) })
    });
  },

  async getFacilityServices(facilityId) {
    return this.request(`/facilities/${facilityId}/services`);
  },

  async updateFacilityService(facilityId, serviceId, available, price) {
    return this.request(`/facilities/${facilityId}/services/${serviceId}`, {
      method: 'PUT',
      body: JSON.stringify({ available, price })
    });
  },

  async addFacilityService(facilityId, payload) {
    return this.request(`/facilities/${facilityId}/services`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async getFacilityHistory(facilityId) {
    return this.request(`/facilities/${facilityId}/history`);
  },

  async updateFacilityHours(facilityId, openingHoursPayload) {
    return this.request(`/facilities/${facilityId}/hours`, {
      method: 'PUT',
      body: JSON.stringify(openingHoursPayload?.opening_hours ? openingHoursPayload : { opening_hours: openingHoursPayload })
    });
  },

  async getFacilityReservations(facilityId, status) {
    const query = status ? `?status=${status}` : '';
    return this.request(`/facilities/${facilityId}/reservations${query}`);
  },

  async confirmReservation(resId) {
    return this.request(`/reservations/${resId}/confirm`, { method: 'POST' });
  },

  async rejectReservation(resId, reason) {
    return this.request(`/reservations/${resId}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason })
    });
  },

  async collectReservation(resId, code, facilityId = null) {
    return this.request(`/reservations/${resId}/collect`, {
      method: 'POST',
      body: JSON.stringify({ code, ...(facilityId ? { facility_id: facilityId } : {}) })
    });
  },

  // Trust Loop
  async submitFeedback(facilityId, reservationId, wasAvailable, rating, comment) {
    return this.request('/feedback', {
      method: 'POST',
      body: JSON.stringify({
        facility_id: facilityId,
        reservation_id: reservationId,
        was_available: wasAvailable,
        rating,
        comment
      })
    });
  },

  async submitReport(facilityId, medicineId, reason) {
    return this.request('/reports', {
      method: 'POST',
      body: JSON.stringify({ facility_id: facilityId, medicine_id: medicineId, reason })
    });
  },

  async subscribeAlert(medicineId, facilityId) {
    return this.request('/alerts', {
      method: 'POST',
      body: JSON.stringify({ medicine_id: medicineId, facility_id: facilityId })
    });
  },

  async getNotifications() {
    return this.request('/me/notifications');
  },

  // Admin
  async getAdminMetrics() {
    return this.request('/admin/metrics');
  },

  async getAdminFacilities(status) {
    const query = status ? `?status=${status}` : '';
    return this.request(`/admin/facilities${query}`);
  },

  async verifyFacility(facilityId) {
    return this.request(`/admin/facilities/${facilityId}/verify`, { method: 'POST' });
  },

  async suspendFacility(facilityId, reason) {
    return this.request(`/admin/facilities/${facilityId}/suspend`, {
      method: 'POST',
      body: JSON.stringify({ reason })
    });
  },

  async getAdminReports(status) {
    const query = status ? `?status=${status}` : '';
    return this.request(`/admin/reports${query}`);
  },

  async resolveReport(reportId, action) {
    return this.request(`/admin/reports/${reportId}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ action })
    });
  },

  async getStaleFacilities() {
    return this.request('/admin/stale-facilities');
  },

  async getFacilityStaleInventory(facilityId) {
    return this.request(`/admin/facilities/${encodeURIComponent(facilityId)}/stale-inventory`);
  },

  async triggerSweep() {
    return this.request('/admin/sweep-stale', { method: 'POST' });
  },

  async addMedicine(medicineData) {
    return this.request('/admin/medicines', {
      method: 'POST',
      body: JSON.stringify(medicineData)
    });
  },

  async getAuditLogs() {
    return this.request('/admin/audit-logs');
  },

  async listStaffRequests(status = '') {
    const query = status ? `?status=${encodeURIComponent(status)}` : '';
    return this.request(`/admin/staff-requests${query}`);
  },

  async reviewStaffRequest(id, decision) {
    return this.request(`/admin/staff-requests/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify({ decision })
    });
  },

  async listStaffUsers() {
    return this.request('/admin/users');
  },

  async resetUserPassword(userId, newPassword) {
    return this.request(`/admin/users/${encodeURIComponent(userId)}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ newPassword })
    });
  },

  async listAdminFeedback() {
    return this.request('/admin/feedback');
  },

  // --- Diagnostic Services (Curated 14 MVP Services) ---
  async getServiceCategories() {
    return this.request('/services/categories');
  },

  async listDiagnosticServices({ q = '', category = '' } = {}) {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (category) params.set('category', category);
    const qs = params.toString();
    return this.request(`/services${qs ? `?${qs}` : ''}`);
  },

  async getDiagnosticServiceDetail(id, lat = 12.9298, lng = 77.5838) {
    return this.request(`/services/${encodeURIComponent(id)}?lat=${lat}&lng=${lng}`);
  },

  async createDiagnosticAppointment(payload, idempotencyKey) {
    return this.request('/diagnostic-appointments', {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
      body: JSON.stringify(payload)
    });
  },

  async getDiagnosticAppointment(id, secret) {
    const qs = secret ? `?secret=${encodeURIComponent(secret)}` : '';
    return this.request(`/diagnostic-appointments/${encodeURIComponent(id)}${qs}`);
  },

  async cancelDiagnosticAppointment(id, secret, reason = 'Cancelled by patient') {
    return this.request(`/diagnostic-appointments/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ secret, reason })
    });
  },

  // --- Staff Diagnostic Management ---
  async getStaffDiagnosticServices(facilityId) {
    const qs = facilityId ? `?facilityId=${encodeURIComponent(facilityId)}` : '';
    return this.request(`/staff/services${qs}`);
  },

  async saveStaffDiagnosticService(payload) {
    return this.request('/staff/services', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async verifyStaffDiagnosticService(serviceId, facilityId) {
    return this.request(`/staff/services/${encodeURIComponent(serviceId)}/verify`, {
      method: 'POST',
      body: JSON.stringify({ facilityId })
    });
  },

  async deleteStaffDiagnosticService(serviceId, facilityId) {
    const qs = facilityId ? `?facilityId=${encodeURIComponent(facilityId)}` : '';
    return this.request(`/staff/services/${encodeURIComponent(serviceId)}${qs}`, {
      method: 'DELETE'
    });
  },

  async getStaffDiagnosticAppointments(facilityId) {
    const qs = facilityId ? `?facilityId=${encodeURIComponent(facilityId)}` : '';
    return this.request(`/staff/diagnostic-appointments${qs}`);
  },

  async updateStaffDiagnosticAppointment(id, status, facilityNote = '') {
    return this.request(`/staff/diagnostic-appointments/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, facilityNote })
    });
  },

  // --- Admin Diagnostic Management ---
  async getAdminDiagnosticServices() {
    return this.request('/admin/services');
  },

  async createAdminDiagnosticService(payload) {
    return this.request('/admin/services', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async updateAdminDiagnosticService(id, payload) {
    return this.request(`/admin/services/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  },

  async moderateFacilityService(id, verificationStatus, notes = '') {
    return this.request(`/admin/facility-services/${encodeURIComponent(id)}/moderate`, {
      method: 'PATCH',
      body: JSON.stringify({ verificationStatus, notes })
    });
  },

  async getAdminServiceReports() {
    return this.request('/admin/service-reports');
  }
};
