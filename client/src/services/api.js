const isLocalDev =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

const envApiBase =
  typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_BASE_URL
    ? String(import.meta.env.VITE_API_BASE_URL).replace(/\/+$/, '')
    : '';

let API_BASE = envApiBase || '/api/v1';

// If running in local Vite dev mode (e.g. port 3000 or 5173), route to local Express API on port 5000
if (isLocalDev && !envApiBase && window.location.port !== '5000') {
  API_BASE = 'http://localhost:5000/api/v1';
}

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

    let url = `${API_BASE}${endpoint}`;
    let res;
    try {
      res = await fetch(url, { ...options, headers });
    } catch (netErr) {
      // Only fall back to direct localhost:5000 during local development
      if (isLocalDev && !envApiBase && !url.startsWith('http://localhost:5000')) {
        url = `http://localhost:5000/api/v1${endpoint}`;
        res = await fetch(url, { ...options, headers });
      } else {
        throw netErr;
      }
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const errorMsg =
        data.error?.message ||
        (res.status === 504
          ? 'Server request timed out. Please try again.'
          : `Request failed with status ${res.status}`);
      const err = new Error(errorMsg);
      err.code = data.error?.code;
      err.status = res.status;
      throw err;
    }
    return data;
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

  logout() {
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

  async suggest(q) {
    return this.request(`/medicines/suggest?q=${encodeURIComponent(q)}`);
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
  async createReservation(facilityId, medicineId, quantity = 1, patient = {}) {
    return this.request('/reservations', {
      method: 'POST',
      body: JSON.stringify({ facility_id: facilityId, medicine_id: medicineId, quantity, patient_name: patient.name || '', patient_phone: patient.phone || '' })
    });
  },

  async getMyReservations() {
    return this.request('/me/reservations');
  },

  async cancelReservation(id) {
    return this.request(`/reservations/${id}/cancel`, { method: 'POST' });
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

  async updateStock(facilityId, medicineId, status, quantity, unitPrice, batchNumber) {
    return this.request(`/facilities/${facilityId}/inventory/${medicineId}`, {
      method: 'PUT',
      body: JSON.stringify({ status, quantity, unit_price: unitPrice, batch_number: batchNumber })
    });
  },

  async bulkUpdate(facilityId, payload) {
    return this.request(`/facilities/${facilityId}/inventory/bulk`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async importStockCsv(facilityId, rows) {
    return this.request(`/facilities/${facilityId}/inventory/import`, {
      method: 'POST',
      body: JSON.stringify({ rows })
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

  async deleteFacilityService(facilityId, serviceId) {
    return this.request(`/facilities/${facilityId}/services/${serviceId}`, {
      method: 'DELETE'
    });
  },

  async getFacilityHistory(facilityId) {
    return this.request(`/facilities/${facilityId}/history`);
  },

  async updateFacilityHours(facilityId, hours) {
    return this.request(`/facilities/${facilityId}/hours`, {
      method: 'PUT',
      body: JSON.stringify({ hours })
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

  async collectReservation(resId, code) {
    return this.request(`/reservations/${resId}/collect`, {
      method: 'POST',
      body: JSON.stringify({ code })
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

  async collectReservationByCode(code) {
    return this.request('/reservations/collect-by-code', {
      method: 'POST',
      body: JSON.stringify({ code })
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
  }
};
