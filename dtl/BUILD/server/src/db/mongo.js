const mongoose = require('mongoose');
const { DEFAULT_TIMEZONE } = require('../config/constants');

function getMongoUri() {
  return process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/medicine_platform';
}

// Connect to MongoDB
async function connectDB() {
  try {
    if (mongoose.connection.readyState === 1) {
      return mongoose.connection;
    }
    const uri = getMongoUri();
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`[MongoDB] Successfully connected to ${uri}`);
    return mongoose.connection;
  } catch (err) {
    console.error('[MongoDB] Connection error:', err.message);
    throw err;
  }
}

const DayHoursSchema = new mongoose.Schema({
  open: { type: String, default: '09:00' },
  close: { type: String, default: '21:00' },
  closed: { type: Boolean, default: false }
}, { _id: false });

const OpeningHoursSchema = new mongoose.Schema({
  timezone: { type: String, default: DEFAULT_TIMEZONE },
  is_24x7: { type: Boolean, default: false },
  mon: { type: DayHoursSchema, default: () => ({ open: '09:00', close: '21:00', closed: false }) },
  tue: { type: DayHoursSchema, default: () => ({ open: '09:00', close: '21:00', closed: false }) },
  wed: { type: DayHoursSchema, default: () => ({ open: '09:00', close: '21:00', closed: false }) },
  thu: { type: DayHoursSchema, default: () => ({ open: '09:00', close: '21:00', closed: false }) },
  fri: { type: DayHoursSchema, default: () => ({ open: '09:00', close: '21:00', closed: false }) },
  sat: { type: DayHoursSchema, default: () => ({ open: '09:00', close: '21:00', closed: false }) },
  sun: { type: DayHoursSchema, default: () => ({ open: '10:00', close: '14:00', closed: false }) }
}, { _id: false });

// 1. User Schema
const UserSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, index: true },
  username: { type: String, sparse: true, index: true, lowercase: true, trim: true },
  email: { type: String, sparse: true, index: true, lowercase: true, trim: true },
  password_hash: { type: String },
  name: { type: String, default: 'User' },
  phone: { type: String, default: '' },
  role: { type: String, enum: ['patient', 'staff', 'admin'], default: 'patient', index: true },
  language: { type: String, enum: ['en', 'kn', 'hi'], default: 'en' },
  created_at: { type: Date, default: Date.now }
});

// 2. Facility Schema
const FacilitySchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, index: true },
  name: { type: String, required: true, index: true },
  type: {
    type: String,
    enum: ['govt_hospital', 'phc', 'chc', 'jan_aushadhi', 'private_pharmacy', 'diagnostic_center'],
    required: true,
    index: true
  },
  address: { type: String, required: true },
  latitude: { type: Number, required: true },
  longitude: { type: Number, required: true },
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true } // [longitude, latitude]
  },
  phone: { type: String, required: true, default: '' },
  hours: { type: mongoose.Schema.Types.Mixed, default: {} },
  opening_hours: { type: OpeningHoursSchema, default: () => ({ timezone: DEFAULT_TIMEZONE, is_24x7: false }) },
  status: { type: String, enum: ['pending', 'verified', 'suspended'], default: 'verified', index: true },
  reliability_score: { type: Number, default: 90.0 },
  verified_at: { type: Date, default: Date.now },
  staff_members: [{
    user_id: { type: String, index: true },
    staff_role: { type: String, enum: ['owner', 'editor'], default: 'owner' }
  }]
});
FacilitySchema.index({ location: '2dsphere' });

// 3. Generic Group Schema
const GenericGroupSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, index: true },
  name: { type: String, required: true, index: true },
  description: { type: String, default: '' }
});

// 4. Medicine Schema
const MedicineSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, index: true },
  brand_name: { type: String, required: true, index: true },
  generic_name: { type: String, required: true, index: true },
  composition: { type: String, required: true, index: true },
  strength: { type: String, default: '' },
  form: {
    type: String,
    enum: ['tablet', 'syrup', 'injection', 'ointment', 'capsule', 'inhaler', 'powder', 'drops', 'solution', 'other'],
    lowercase: true,
    default: 'tablet'
  },
  is_generic: { type: Boolean, default: false },
  requires_prescription: { type: Boolean, default: false },
  pack_size: { type: String, default: '10 units' },
  price: { type: Number, default: null },
  manufacturer: { type: String, default: '' },
  generic_group_id: { type: String, index: true },
  aliases: [{
    alias: { type: String, required: true, index: true },
    language: { type: String, default: 'en' }
  }]
});
MedicineSchema.index({ brand_name: 'text', generic_name: 'text', composition: 'text' });

// 5. Inventory Schema (Freshness is computed strictly from last_verified_at)
const InventorySchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, index: true },
  facility_id: { type: String, required: true, index: true },
  medicine_id: { type: String, required: true, index: true },
  status: { type: String, enum: ['in_stock', 'low', 'out_of_stock'], required: true, index: true },
  quantity: { type: Number, default: null },
  reserved_quantity: { type: Number, default: 0 },
  unit_price: { type: Number, default: null },
  batch_number: { type: String, default: null },
  updated_by: { type: String, default: null },
  last_updated: { type: Date, default: Date.now, index: true },
  last_verified_at: { type: Date, default: null, index: true },
  verification_method: {
    type: String,
    enum: ['manual', 'bulk_unchanged', 'csv_verified', 'csv_unverified', 'dispense', 'seed', 'migration', null],
    default: null
  },
  verified_by: { type: String, default: null },
  version: { type: Number, default: 1 }
});
InventorySchema.index({ facility_id: 1, medicine_id: 1 }, { unique: true });

// 6. Inventory History Schema
const InventoryHistorySchema = new mongoose.Schema({
  inventory_id: { type: String, required: true, index: true },
  facility_id: { type: String, required: true, index: true },
  medicine_id: { type: String, required: true, index: true },
  old_status: { type: String },
  new_status: { type: String, required: true },
  changed_by: { type: String },
  source: { type: String, enum: ['dashboard', 'csv', 'system', 'sms'], default: 'dashboard' },
  changed_at: { type: Date, default: Date.now }
});

// 7. Service Schema (Diagnostics - disabled behind flag)
const ServiceSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, index: true },
  name: { type: String, required: true, index: true },
  category: { type: String, required: true }
});

// 8. Facility Service Mapping
const FacilityServiceSchema = new mongoose.Schema({
  facility_id: { type: String, required: true, index: true },
  service_id: { type: String, required: true, index: true },
  available: { type: Boolean, default: true },
  price: { type: Number, default: 0 },
  last_updated: { type: Date, default: Date.now }
});
FacilityServiceSchema.index({ facility_id: 1, service_id: 1 }, { unique: true });

// 9. Reservation Schema
const StatusHistoryEntrySchema = new mongoose.Schema({
  status: { type: String, required: true },
  at: { type: Date, default: Date.now },
  by: { type: String, default: 'system' },
  reason: { type: String, default: null }
}, { _id: false });

const ReservationSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, index: true },
  code: { type: String, required: true, unique: true, index: true },
  idempotency_key: { type: String, unique: true, sparse: true, index: true },
  access_secret_hash: { type: String, required: true },
  user_id: { type: String, required: true, index: true },
  patient_nickname: { type: String, default: null },
  facility_id: { type: String, required: true, index: true },
  medicine_id: { type: String, required: true, index: true },
  quantity: { type: Number, default: 1 },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'rejected', 'cancelled', 'expired', 'collected'],
    default: 'pending',
    index: true
  },
  status_history: { type: [StatusHistoryEntrySchema], default: [] },
  reject_reason: { type: String },
  hold_expires_at: { type: Date, required: true, index: true },
  created_at: { type: Date, default: Date.now },
  confirmed_at: { type: Date, default: null },
  collected_at: { type: Date, default: null },
  rejected_at: { type: Date, default: null },
  cancelled_at: { type: Date, default: null },
  expired_at: { type: Date, default: null },
  anonymised_at: { type: Date, default: null }
});

// 10. Feedback Schema
const FeedbackSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, index: true },
  user_id: { type: String, index: true },
  facility_id: { type: String, required: true, index: true },
  reservation_id: { type: String },
  was_available: { type: Boolean, required: true },
  rating: { type: Number, min: 1, max: 5 },
  comment: { type: String },
  created_at: { type: Date, default: Date.now }
});

// 11. Report Schema
const ReportSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, index: true },
  user_id: { type: String, index: true },
  facility_id: { type: String, required: true, index: true },
  medicine_id: { type: String },
  reason: { type: String, required: true },
  status: { type: String, enum: ['open', 'resolved', 'dismissed'], default: 'open', index: true },
  created_at: { type: Date, default: Date.now }
});

// 12. Stock Alert Schema
const StockAlertSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, index: true },
  user_id: { type: String, required: true, index: true },
  medicine_id: { type: String, required: true, index: true },
  facility_id: { type: String, index: true },
  active: { type: Boolean, default: true },
  created_at: { type: Date, default: Date.now }
});

// 13. Audit Log Schema
const AuditLogSchema = new mongoose.Schema({
  actor_id: { type: String, index: true },
  action: { type: String, required: true },
  entity: { type: String, required: true },
  entity_id: { type: String },
  details: { type: mongoose.Schema.Types.Mixed, default: {} },
  created_at: { type: Date, default: Date.now }
});

// 14. Notification Schema
const NotificationSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, index: true },
  user_id: { type: String, required: true, index: true },
  type: { type: String, required: true },
  channel: { type: String, enum: ['sms', 'push', 'whatsapp'], default: 'sms' },
  payload: { type: mongoose.Schema.Types.Mixed, default: {} },
  status: { type: String, default: 'sent' },
  sent_at: { type: Date, default: Date.now }
});

// 15. SearchEvent Schema (privacy-safe search intent telemetry, zero PII)
const SearchEventSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, index: true },
  normalized_query: { type: String, required: true, index: true },
  raw_query_redacted: { type: String, default: null },
  result_count: { type: Number, required: true, default: 0 },
  selected_medicine: { type: String, default: null },
  is_symptom_intent: { type: Boolean, default: false, index: true },
  language: { type: String, enum: ['en', 'kn', 'hi'], default: 'en', index: true },
  timestamp: { type: Date, default: Date.now, index: true },
  anonymised_at: { type: Date, default: null }
});

// Haversine geodesic distance in km
function haversineDistance(lat1, lon1, lat2, lon2) {
  const toRad = (x) => (x * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

const models = {
  User: mongoose.models.User || mongoose.model('User', UserSchema),
  Facility: mongoose.models.Facility || mongoose.model('Facility', FacilitySchema),
  GenericGroup: mongoose.models.GenericGroup || mongoose.model('GenericGroup', GenericGroupSchema),
  Medicine: mongoose.models.Medicine || mongoose.model('Medicine', MedicineSchema),
  Inventory: mongoose.models.Inventory || mongoose.model('Inventory', InventorySchema),
  InventoryHistory: mongoose.models.InventoryHistory || mongoose.model('InventoryHistory', InventoryHistorySchema),
  Service: mongoose.models.Service || mongoose.model('Service', ServiceSchema),
  FacilityService: mongoose.models.FacilityService || mongoose.model('FacilityService', FacilityServiceSchema),
  Reservation: mongoose.models.Reservation || mongoose.model('Reservation', ReservationSchema),
  Feedback: mongoose.models.Feedback || mongoose.model('Feedback', FeedbackSchema),
  Report: mongoose.models.Report || mongoose.model('Report', ReportSchema),
  StockAlert: mongoose.models.StockAlert || mongoose.model('StockAlert', StockAlertSchema),
  AuditLog: mongoose.models.AuditLog || mongoose.model('AuditLog', AuditLogSchema),
  Notification: mongoose.models.Notification || mongoose.model('Notification', NotificationSchema),
  SearchEvent: mongoose.models.SearchEvent || mongoose.model('SearchEvent', SearchEventSchema),
  connectDB,
  haversineDistance
};

module.exports = models;
