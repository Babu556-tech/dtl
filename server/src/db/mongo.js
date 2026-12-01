const mongoose = require('mongoose');

function getMongoUri() {
  if (process.env.MONGODB_URI && process.env.MONGODB_URI.trim()) {
    return process.env.MONGODB_URI.trim();
  }
  const isVercel = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
  if (isVercel) {
    const err = new Error(
      'MONGODB_URI environment variable is not configured. Add MONGODB_URI (MongoDB Atlas connection string) in Vercel Project Settings -> Environment Variables.'
    );
    err.code = 'DATABASE_NOT_CONFIGURED';
    throw err;
  }
  return 'mongodb://127.0.0.1:27017/medicine_platform';
}

function redactMongoUri(uri) {
  return String(uri).replace(/\/\/([^:]+):([^@]+)@/, '//***:***@');
}

// Connect to MongoDB with serverless connection & promise caching across warm/cold starts
async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!global.__mongooseConnPromise) {
    const uri = getMongoUri();
    global.__mongooseConnPromise = mongoose
      .connect(uri, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
      })
      .then((conn) => {
        console.log(`[MongoDB] Connected to ${redactMongoUri(uri)}`);
        return conn;
      })
      .catch((err) => {
        global.__mongooseConnPromise = null;
        console.error('[MongoDB] Connection error:', err.message);
        throw err;
      });
  }

  await global.__mongooseConnPromise;

  // Initialize baseline clinical Service type definitions once if catalog is empty (never adds demo facilities/users/stock)
  if (!global.__refServicesChecked && models.Service) {
    global.__refServicesChecked = true;
    try {
      const count = await models.Service.estimatedDocumentCount();
      if (count === 0) {
        await models.Service.insertMany([
          { id: 'srv-cbc', name: 'Complete Blood Count (CBC)', category: 'Blood Test', department: 'Hematology', turnaround_hours: 4 },
          { id: 'srv-blood-sugar', name: 'Fasting Blood Sugar (FBS / PPBS)', category: 'Diabetes Screen', department: 'Biochemistry', turnaround_hours: 2 },
          { id: 'srv-lipid', name: 'Lipid Profile (Cholesterol)', category: 'Heart Screen', department: 'Biochemistry', turnaround_hours: 6 },
          { id: 'srv-xray', name: 'Digital Chest X-Ray', category: 'Radiology', department: 'Radiology', turnaround_hours: 1 },
          { id: 'srv-ecg', name: '12-Lead ECG Test', category: 'Cardiology', department: 'Cardiology', turnaround_hours: 0.5 },
          { id: 'srv-urine', name: 'Routine Urine Analysis', category: 'Pathology', department: 'Pathology', turnaround_hours: 2 }
        ]);
      }
    } catch (seedErr) {
      global.__refServicesChecked = false;
      console.warn('[MongoDB] Baseline service catalog init skipped:', seedErr.message);
    }
  }

  return mongoose.connection;
}

// 1. User Schema
const UserSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, index: true },
  username: { type: String, sparse: true, index: true, lowercase: true, trim: true },
  email: { type: String, sparse: true, index: true, lowercase: true, trim: true },
  password_hash: { type: String },
  clerk_id: { type: String, sparse: true, index: true },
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
  phone: { type: String, default: '' },
  hours: { type: mongoose.Schema.Types.Mixed, default: {} },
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
    enum: ['tablet', 'syrup', 'injection', 'ointment', 'capsule', 'inhaler', 'other'],
    default: 'tablet'
  },
  generic_group_id: { type: String, index: true },
  aliases: [{
    alias: { type: String, required: true, index: true },
    language: { type: String, default: 'en' }
  }]
});
MedicineSchema.index({ brand_name: 'text', generic_name: 'text', composition: 'text' });

// 5. Inventory Schema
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
  last_updated: { type: Date, default: Date.now, index: true }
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

// 7. Service Schema (Diagnostics)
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
const ReservationSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, index: true },
  code: { type: String, required: true, unique: true, index: true },
  user_id: { type: String, required: true, index: true },
  facility_id: { type: String, required: true, index: true },
  medicine_id: { type: String, required: true, index: true },
  patient_name: { type: String, default: '' },
  patient_phone: { type: String, default: '' },
  quantity: { type: Number, default: 1 },
  unit_price: { type: Number, default: null },
  total_amount: { type: Number, default: null },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'rejected', 'cancelled', 'expired', 'collected'],
    default: 'pending',
    index: true
  },
  reject_reason: { type: String },
  hold_expires_at: { type: Date, required: true, index: true },
  created_at: { type: Date, default: Date.now },
  confirmed_at: { type: Date },
  collected_at: { type: Date }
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

// Haversine geodesic distance in km
function haversineDistance(lat1, lon1, lat2, lon2) {
  const toRad = (x) => (x * Math.PI) / 180;
  const R = 6371; // Earth's radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Compile Mongoose models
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
  connectDB,
  haversineDistance
};

module.exports = models;
