const mongoose = require('mongoose');
const { DEFAULT_TIMEZONE, MONGODB_DB } = require('../config/constants');

function getMongoUri() {
  return process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/medicine_platform';
}

const cache = global.__swasthyaMongoCache || (global.__swasthyaMongoCache = {
  conn: null,
  promise: null,
  uri: null,
  isReplicaSet: null
});

async function detectReplicaSet(connection) {
  try {
    const client = connection?.getClient ? connection.getClient() : connection?.client;
    if (!client) return false;
    const hello = await client.db().admin().command({ hello: 1 });
    return Boolean(hello?.setName);
  } catch {
    return false;
  }
}

// Cached Mongoose connection safe for serverless Vercel and long-lived local Node processes
async function connectDB() {
  const uri = getMongoUri();
  const dbName = (process.env.MONGODB_DB || MONGODB_DB || '').trim() || undefined;

  if (mongoose.connection.readyState === 1 && cache.uri === uri) {
    if (cache.isReplicaSet === null) {
      cache.isReplicaSet = await detectReplicaSet(mongoose.connection);
    }
    return mongoose.connection;
  }

  if (mongoose.connection.readyState === 1 && cache.uri && cache.uri !== uri) {
    await mongoose.disconnect();
    cache.conn = null;
    cache.promise = null;
    cache.isReplicaSet = null;
  }

  if (!cache.promise || cache.uri !== uri) {
    cache.uri = uri;
    cache.promise = mongoose.connect(uri, {
      dbName,
      maxPoolSize: 5,
      minPoolSize: 1,
      serverSelectionTimeoutMS: 5000,
    }).then(async (m) => {
      cache.conn = m.connection;
      cache.isReplicaSet = await detectReplicaSet(m.connection);
      console.log(`[MongoDB] Connected (${uri}${dbName ? `/${dbName}` : ''}, replicaSet=${cache.isReplicaSet})`);
      return m.connection;
    }).catch((err) => {
      cache.promise = null;
      console.error('[MongoDB] Connection error:', err.message);
      throw err;
    });
  }

  return cache.promise;
}

function isReplicaSetActive() {
  return Boolean(cache.isReplicaSet);
}

/**
 * Run callback inside a real MongoDB transaction when running on a replica set (Atlas / single-node RS).
 * When running against standalone local mongod, invokes callback(null) so atomic single-doc updates proceed cleanly.
 */
async function withMongoTransaction(fn) {
  await connectDB();
  if (!isReplicaSetActive()) {
    return fn(null);
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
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
  status: { type: String, enum: ['active', 'pending_approval', 'suspended'], default: 'active', index: true },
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
  locality: { type: String, default: '' },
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
  category: {
    type: String,
    enum: ['fever_pain', 'diabetes', 'blood_pressure', 'allergy', 'antibiotics', 'ors_hydration', 'respiratory', 'gastro', 'cardiac', 'other'],
    default: 'other',
    index: true
  },
  is_generic: { type: Boolean, default: false },
  requires_prescription: { type: Boolean, default: false },
  pack_size: { type: String, default: '10 units' },
  price: { type: Number, default: null },
  manufacturer: { type: String, default: '' },
  manufacturer_verified: { type: Boolean, default: false },
  source_reference: { type: String, default: '' },
  price_basis: { type: String, default: 'Illustrative demo MRP' },
  generic_group_id: { type: String, index: true },
  aliases: [{
    alias: { type: String, required: true, index: true },
    language: { type: String, default: 'en' }
  }]
});
MedicineSchema.index({ brand_name: 'text', generic_name: 'text', composition: 'text' });

// 5. Inventory Schema (Freshness computed strictly from last_verified_at)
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

// 7. Diagnostic Service Master Catalogue Schema (curated 14 MVP services across 5 categories)
const ServiceSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, index: true },
  name: { type: String, required: true, index: true },
  slug: { type: String, unique: true, sparse: true, index: true },
  category: {
    type: String,
    enum: ['Blood Tests', 'Organ Function', 'Urine', 'Cardiac', 'Imaging'],
    required: true,
    index: true
  },
  shortDescription: { type: String, default: '' },
  fullDescription: { type: String, default: '' },
  whatItMeasures: [{ type: String }],
  commonUses: [{ type: String }],
  sampleOrProcedure: { type: String, default: '' },
  howItWorks: { type: String, default: '' },
  preparation: { type: String, default: '' },
  fastingRequirement: { type: String, default: '' },
  procedureDuration: { type: String, default: null },
  reportingTimeInformation: { type: String, default: null },
  appointmentInformation: { type: String, default: '' },
  importantNotes: [{ type: String }],
  searchAliases: [{ type: String }],
  educationalSources: [
    {
      title: String,
      organization: String,
      url: String
    }
  ],
  isActive: { type: Boolean, default: true, index: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// 8. Facility Service Relationship & Verified Availability
const FacilityServiceSchema = new mongoose.Schema({
  id: { type: String, index: true },
  facility_id: { type: String, required: true, index: true },
  service_id: { type: String, required: true, index: true },
  availability_status: {
    type: String,
    enum: [
      'AVAILABLE',
      'LIMITED_AVAILABILITY',
      'APPOINTMENT_REQUIRED',
      'TEMPORARILY_UNAVAILABLE',
      'NOT_OFFERED',
      'UNVERIFIED'
    ],
    default: 'UNVERIFIED',
    index: true
  },
  available: { type: Boolean, default: false },
  price: { type: Number, default: null },
  currency: { type: String, default: 'INR' },
  turnaround_time: { type: String, default: null },
  appointment_required: { type: Boolean, default: false },
  home_collection_available: { type: Boolean, default: false },
  supports_appointment_request: { type: Boolean, default: true },
  last_verified_at: { type: Date, default: null, index: true },
  last_updated: { type: Date, default: Date.now },
  verified_by: { type: String, default: null },
  verification_status: {
    type: String,
    enum: ['unverified', 'verified', 'suspended'],
    default: 'unverified',
    index: true
  },
  notes: { type: String, default: null },
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now }
});
FacilityServiceSchema.index({ facility_id: 1, service_id: 1 }, { unique: true });

// 8b. Diagnostic Appointment Request Lifecycle (separate from 4-hour medicine reservations)
const DiagnosticAppointmentSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, index: true },
  reference_number: { type: String, required: true, unique: true, index: true },
  access_secret_hash: { type: String, required: true },
  idempotency_key: { type: String, unique: true, sparse: true, index: true },
  patient_name: { type: String, required: true },
  patient_contact: { type: String, required: true },
  service_id: { type: String, required: true, index: true },
  facility_id: { type: String, required: true, index: true },
  preferred_date: { type: String, required: true },
  preferred_time: { type: String, default: null },
  message: { type: String, default: null },
  status: {
    type: String,
    enum: [
      'REQUESTED',
      'PENDING_FACILITY_CONFIRMATION',
      'CONFIRMED',
      'REJECTED',
      'CANCELLED',
      'COMPLETED'
    ],
    default: 'REQUESTED',
    index: true
  },
  status_history: [
    {
      status: { type: String, required: true },
      at: { type: Date, default: Date.now },
      by: { type: String, default: 'patient' },
      reason: { type: String, default: null }
    }
  ],
  facility_note: { type: String, default: null },
  created_at: { type: Date, default: Date.now, index: true },
  updated_at: { type: Date, default: Date.now }
});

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
ReservationSchema.index({ status: 1, hold_expires_at: 1 });
ReservationSchema.index({ facility_id: 1, medicine_id: 1, status: 1 });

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

// 16. RateLimitBucket Schema (Persistent DB-backed rate limiter for serverless)
const RateLimitBucketSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, index: true },
  hits: { type: [Date], default: [] },
  expires_at: { type: Date, required: true }
});
RateLimitBucketSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });

// 17. StaffJoinRequest Schema (Admin-gated pharmacy staff onboarding)
const StaffJoinRequestSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, index: true },
  user_id: { type: String, required: true, index: true },
  facility_id: { type: String, required: true, index: true },
  username: { type: String, required: true },
  email: { type: String, default: '' },
  name: { type: String, default: '' },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
  reviewed_by: { type: String, default: null },
  reviewed_at: { type: Date, default: null },
  created_at: { type: Date, default: Date.now }
});

// 18. PushSubscription Schema (VAPID Web Push for reservation status alerts)
const PushSubscriptionSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, index: true },
  reservation_id: { type: String, required: true, index: true },
  endpoint: { type: String, required: true, unique: true },
  keys: {
    p256dh: { type: String, required: true },
    auth: { type: String, required: true }
  },
  user_agent: { type: String, default: '' },
  created_at: { type: Date, default: Date.now }
});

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

const ServiceModel = mongoose.models.Service || mongoose.model('Service', ServiceSchema);

const models = {
  User: mongoose.models.User || mongoose.model('User', UserSchema),
  Facility: mongoose.models.Facility || mongoose.model('Facility', FacilitySchema),
  GenericGroup: mongoose.models.GenericGroup || mongoose.model('GenericGroup', GenericGroupSchema),
  Medicine: mongoose.models.Medicine || mongoose.model('Medicine', MedicineSchema),
  Inventory: mongoose.models.Inventory || mongoose.model('Inventory', InventorySchema),
  InventoryHistory: mongoose.models.InventoryHistory || mongoose.model('InventoryHistory', InventoryHistorySchema),
  Service: ServiceModel,
  DiagnosticService: ServiceModel,
  FacilityService: mongoose.models.FacilityService || mongoose.model('FacilityService', FacilityServiceSchema),
  DiagnosticAppointment: mongoose.models.DiagnosticAppointment || mongoose.model('DiagnosticAppointment', DiagnosticAppointmentSchema),
  Reservation: mongoose.models.Reservation || mongoose.model('Reservation', ReservationSchema),
  Feedback: mongoose.models.Feedback || mongoose.model('Feedback', FeedbackSchema),
  Report: mongoose.models.Report || mongoose.model('Report', ReportSchema),
  StockAlert: mongoose.models.StockAlert || mongoose.model('StockAlert', StockAlertSchema),
  AuditLog: mongoose.models.AuditLog || mongoose.model('AuditLog', AuditLogSchema),
  Notification: mongoose.models.Notification || mongoose.model('Notification', NotificationSchema),
  SearchEvent: mongoose.models.SearchEvent || mongoose.model('SearchEvent', SearchEventSchema),
  RateLimitBucket: mongoose.models.RateLimitBucket || mongoose.model('RateLimitBucket', RateLimitBucketSchema),
  StaffJoinRequest: mongoose.models.StaffJoinRequest || mongoose.model('StaffJoinRequest', StaffJoinRequestSchema),
  PushSubscription: mongoose.models.PushSubscription || mongoose.model('PushSubscription', PushSubscriptionSchema),
  connectDB,
  isReplicaSetActive,
  withMongoTransaction,
  haversineDistance
};

module.exports = models;
