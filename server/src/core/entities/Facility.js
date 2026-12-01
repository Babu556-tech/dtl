/**
 * Facility Entity
 */
class Facility {
  constructor({ id, name, type, address, latitude, longitude, phone, hours, status, reliability_score, verified_at }) {
    this.id = id;
    this.name = name;
    this.type = type;
    this.address = address;
    this.latitude = latitude;
    this.longitude = longitude;
    this.phone = phone;
    this.hours = typeof hours === 'string' ? JSON.parse(hours || '{}') : (hours || {});
    this.status = status;
    this.reliability_score = reliability_score ?? 85.0;
    this.verified_at = verified_at;
  }
}

module.exports = Facility;
