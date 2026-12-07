const crypto = require('crypto');
const {
  Service,
  FacilityService,
  Facility,
  DiagnosticAppointment,
  AuditLog,
  haversineDistance
} = require('../../db/mongo');
const {
  SERVICE_CATEGORIES,
  GENERAL_DISCLAIMER,
  CURATED_DIAGNOSTIC_SERVICES
} = require('./serviceCatalogData');
const { evaluateServiceAvailability } = require('./serviceAvailability');
const { hashAccessSecret, verifyAccessSecret } = require('../../services/reservationService');

const ALLOWED_AVAILABILITY_STATUSES = [
  'AVAILABLE',
  'LIMITED_AVAILABILITY',
  'APPOINTMENT_REQUIRED',
  'TEMPORARILY_UNAVAILABLE',
  'NOT_OFFERED',
  'UNVERIFIED'
];

const ALLOWED_APPOINTMENT_TRANSITIONS = [
  'PENDING_FACILITY_CONFIRMATION',
  'CONFIRMED',
  'REJECTED',
  'CANCELLED',
  'COMPLETED'
];

async function ensureMasterCatalogPresent() {
  const existingCount = await Service.countDocuments({});
  if (existingCount === 0) {
    await Service.insertMany(CURATED_DIAGNOSTIC_SERVICES);
  }
}

function serializeService(doc) {
  return {
    id: doc.id,
    name: doc.name,
    slug: doc.slug || doc.id,
    category: doc.category,
    shortDescription: doc.shortDescription || '',
    fullDescription: doc.fullDescription || '',
    whatItMeasures: Array.isArray(doc.whatItMeasures) ? doc.whatItMeasures : [],
    commonUses: Array.isArray(doc.commonUses) ? doc.commonUses : [],
    sampleOrProcedure: doc.sampleOrProcedure || '',
    howItWorks: doc.howItWorks || '',
    preparation: doc.preparation || '',
    fastingRequirement: doc.fastingRequirement || '',
    procedureDuration: doc.procedureDuration || null,
    reportingTimeInformation: doc.reportingTimeInformation || null,
    appointmentInformation: doc.appointmentInformation || '',
    importantNotes: Array.isArray(doc.importantNotes) ? doc.importantNotes : [],
    searchAliases: Array.isArray(doc.searchAliases) ? doc.searchAliases : [],
    educationalSources: Array.isArray(doc.educationalSources) ? doc.educationalSources : [],
    isActive: doc.isActive !== false,
    updatedAt: doc.updatedAt || null
  };
}

function scoreServiceMatch(service, qNorm) {
  if (!qNorm) return 1;
  const name = String(service.name || '').toLowerCase();
  const slug = String(service.slug || '').toLowerCase();
  const category = String(service.category || '').toLowerCase();
  const aliases = (service.searchAliases || []).map((a) => String(a).toLowerCase());
  const shortDesc = String(service.shortDescription || '').toLowerCase();

  if (name === qNorm || aliases.includes(qNorm) || slug === qNorm) return 100;
  if (name.startsWith(qNorm) || aliases.some((a) => a.startsWith(qNorm))) return 80;
  if (name.includes(qNorm) || aliases.some((a) => a.includes(qNorm))) return 60;
  if (category.includes(qNorm)) return 40;
  if (shortDesc.includes(qNorm)) return 25;
  return 0;
}

function serializeFacilityServiceRow(fsDoc, facility, userLat, userLng, now = new Date()) {
  const evalResult = evaluateServiceAvailability(fsDoc, facility, now);
  const hasDistance =
    Number.isFinite(userLat) &&
    Number.isFinite(userLng) &&
    typeof facility?.latitude === 'number' &&
    typeof facility?.longitude === 'number';
  const distanceKm = hasDistance
    ? parseFloat(haversineDistance(userLat, userLng, facility.latitude, facility.longitude).toFixed(2))
    : null;

  const hasVerifiedPrice = typeof fsDoc.price === 'number' && !Number.isNaN(fsDoc.price) && fsDoc.price >= 0;

  return {
    id: fsDoc.id || `${fsDoc.facility_id}_${fsDoc.service_id}`,
    facilityId: fsDoc.facility_id,
    serviceId: fsDoc.service_id,
    facility: facility
      ? {
          id: facility.id,
          name: facility.name,
          type: facility.type,
          address: facility.address,
          locality: facility.locality || '',
          phone: facility.phone || '',
          latitude: facility.latitude,
          longitude: facility.longitude,
          status: facility.status
        }
      : null,
    distanceKm,
    availabilityStatus: evalResult.effectiveStatus,
    rawAvailabilityStatus: evalResult.rawStatus,
    price: hasVerifiedPrice ? fsDoc.price : null,
    priceDisplay: hasVerifiedPrice
      ? fsDoc.price === 0
        ? 'Free (Govt/PHC)'
        : `₹${fsDoc.price}`
      : 'Price not provided by facility',
    currency: fsDoc.currency || 'INR',
    turnaroundTime: fsDoc.turnaround_time || null,
    appointmentRequired: Boolean(fsDoc.appointment_required || evalResult.effectiveStatus === 'APPOINTMENT_REQUIRED'),
    homeCollectionAvailable: Boolean(fsDoc.home_collection_available),
    supportsAppointmentRequest: fsDoc.supports_appointment_request !== false,
    freshness: evalResult.freshness,
    freshnessLabel: evalResult.freshnessLabel,
    isStale: evalResult.isStale,
    lastVerifiedAt: evalResult.lastVerifiedAt,
    verificationStatus: fsDoc.verification_status || 'unverified',
    canRequestAppointment: evalResult.canRequestAppointment,
    reasonCode: evalResult.reasonCode,
    notes: fsDoc.notes || null,
    updatedAt: fsDoc.updated_at || fsDoc.last_updated || null
  };
}

async function resolveStaffFacility(user, requestedFacilityId) {
  if (!user) return null;
  if (requestedFacilityId) {
    const fac = await Facility.findOne({ id: String(requestedFacilityId).trim() }).lean();
    if (!fac) return { errorStatus: 404, errorCode: 'NOT_FOUND', errorMessage: 'Facility not found' };
    if (user.role === 'admin') return { facility: fac };
    const isMember = Array.isArray(fac.staff_members) && fac.staff_members.some((m) => m.user_id === user.id);
    if (!isMember) {
      return {
        errorStatus: 403,
        errorCode: 'FORBIDDEN_FACILITY_ACCESS',
        errorMessage: 'Staff members may only manage diagnostic services for their own assigned facility.'
      };
    }
    return { facility: fac };
  }

  const ownedFac = await Facility.findOne({ 'staff_members.user_id': user.id }).lean();
  if (!ownedFac) {
    return {
      errorStatus: 403,
      errorCode: 'NO_ASSIGNED_FACILITY',
      errorMessage: 'No facility assigned to this staff account.'
    };
  }
  return { facility: ownedFac };
}

const servicesController = {
  // ---------------- PUBLIC DISCOVERY ----------------

  async listCategories(req, res) {
    try {
      await ensureMasterCatalogPresent();
      const activeServices = await Service.find({ isActive: { $ne: false } }).lean();
      const counts = new Map();
      for (const c of SERVICE_CATEGORIES) counts.set(c, 0);
      for (const s of activeServices) {
        counts.set(s.category, (counts.get(s.category) || 0) + 1);
      }
      return res.json({
        categories: SERVICE_CATEGORIES.map((name) => ({
          name,
          count: counts.get(name) || 0
        }))
      });
    } catch (err) {
      console.error('[SERVICES] listCategories error:', err?.message || err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Unable to load diagnostic categories.' } });
    }
  },

  async listServices(req, res) {
    try {
      await ensureMasterCatalogPresent();
      const category = String(req.query.category || '').trim();
      const q = String(req.query.q || '').trim().toLowerCase();

      const filter = { isActive: { $ne: false } };
      if (category && SERVICE_CATEGORIES.includes(category)) {
        filter.category = category;
      }

      const docs = await Service.find(filter).lean();
      const now = new Date();
      const allFs = await FacilityService.find({}).lean();
      const verifiedFacilities = await Facility.find({ status: 'verified' }).lean();
      const facMap = new Map(verifiedFacilities.map((f) => [f.id, f]));

      const availCountByService = new Map();
      for (const fsRow of allFs) {
        const fac = facMap.get(fsRow.facility_id);
        const evalRes = evaluateServiceAvailability(fsRow, fac, now);
        if (['AVAILABLE', 'LIMITED_AVAILABILITY', 'APPOINTMENT_REQUIRED'].includes(evalRes.effectiveStatus)) {
          availCountByService.set(fsRow.service_id, (availCountByService.get(fsRow.service_id) || 0) + 1);
        }
      }

      let mapped = docs.map((d) => ({
        ...serializeService(d),
        verifiedFacilityCount: availCountByService.get(d.id) || 0,
        _score: scoreServiceMatch(d, q)
      }));

      if (q) {
        mapped = mapped.filter((m) => m._score > 0).sort((a, b) => b._score - a._score);
      }

      return res.json({
        disclaimer: GENERAL_DISCLAIMER,
        categories: SERVICE_CATEGORIES,
        services: mapped.map(({ _score, ...rest }) => rest)
      });
    } catch (err) {
      console.error('[SERVICES] listServices error:', err?.message || err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Unable to load diagnostic services.' } });
    }
  },

  async searchServices(req, res) {
    return servicesController.listServices(req, res);
  },

  async getServiceById(req, res) {
    try {
      await ensureMasterCatalogPresent();
      const key = String(req.params.id || '').trim();
      const service = await Service.findOne({
        $or: [{ id: key }, { slug: key }]
      }).lean();

      if (!service) {
        return res.status(404).json({ error: { code: 'SERVICE_NOT_FOUND', message: 'Diagnostic service not found.' } });
      }

      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      const userLat = Number.isFinite(lat) ? lat : 12.9298;
      const userLng = Number.isFinite(lng) ? lng : 77.5838;
      const now = new Date();

      const fsRows = await FacilityService.find({ service_id: service.id }).lean();
      const facIds = [...new Set(fsRows.map((r) => r.facility_id))];
      const facilities = await Facility.find({ id: { $in: facIds }, status: 'verified' }).lean();
      const facMap = new Map(facilities.map((f) => [f.id, f]));

      const facilityAvailability = fsRows
        .filter((r) => facMap.has(r.facility_id))
        .map((r) => serializeFacilityServiceRow(r, facMap.get(r.facility_id), userLat, userLng, now))
        .filter((r) => r.availabilityStatus !== 'NOT_OFFERED')
        .sort((a, b) => {
          const rank = (s) =>
            s === 'AVAILABLE' ? 0 : s === 'LIMITED_AVAILABILITY' ? 1 : s === 'APPOINTMENT_REQUIRED' ? 2 : s === 'TEMPORARILY_UNAVAILABLE' ? 3 : 4;
          const diff = rank(a.availabilityStatus) - rank(b.availabilityStatus);
          if (diff !== 0) return diff;
          return (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999);
        });

      return res.json({
        disclaimer: GENERAL_DISCLAIMER,
        service: serializeService(service),
        facilities: facilityAvailability
      });
    } catch (err) {
      console.error('[SERVICES] getServiceById error:', err?.message || err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Unable to load diagnostic service details.' } });
    }
  },

  async getServiceFacilities(req, res) {
    return servicesController.getServiceById(req, res);
  },

  async getPublicFacilityServices(req, res) {
    try {
      await ensureMasterCatalogPresent();
      const facilityId = String(req.params.id || '').trim();
      const facility = await Facility.findOne({ id: facilityId, status: 'verified' }).lean();
      if (!facility) {
        return res.status(404).json({ error: { code: 'FACILITY_NOT_FOUND', message: 'Verified facility not found.' } });
      }
      const fsRows = await FacilityService.find({ facility_id: facilityId }).lean();
      const allServices = await Service.find({ isActive: { $ne: false } }).lean();
      const srvMap = new Map(allServices.map((s) => [s.id, s]));
      const now = new Date();

      const services = fsRows
        .map((r) => {
          const srv = srvMap.get(r.service_id);
          if (!srv) return null;
          return {
            ...serializeFacilityServiceRow(r, facility, NaN, NaN, now),
            serviceName: srv.name,
            serviceSlug: srv.slug,
            category: srv.category
          };
        })
        .filter(Boolean);

      return res.json({ facility, services });
    } catch (err) {
      console.error('[SERVICES] getPublicFacilityServices error:', err?.message || err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Unable to fetch facility diagnostic services.' } });
    }
  },

  // ---------------- DIAGNOSTIC APPOINTMENT REQUESTS ----------------

  async createAppointment(req, res) {
    try {
      const {
        patientName,
        patientContact,
        serviceId,
        facilityId,
        preferredDate,
        preferredTime = null,
        message = null,
        idempotency_key: bodyIdemKey
      } = req.body || {};

      const idempotencyKey =
        String(req.headers['idempotency-key'] || bodyIdemKey || '').trim() || null;

      if (idempotencyKey) {
        const existingIdem = await DiagnosticAppointment.findOne({ idempotency_key: idempotencyKey }).lean();
        if (existingIdem) {
          return res.status(200).json({
            duplicate: true,
            appointment: {
              id: existingIdem.id,
              referenceNumber: existingIdem.reference_number,
              status: existingIdem.status,
              serviceId: existingIdem.service_id,
              facilityId: existingIdem.facility_id,
              preferredDate: existingIdem.preferred_date,
              preferredTime: existingIdem.preferred_time
            },
            note: 'Duplicate submission prevented via idempotency key.'
          });
        }
      }

      const cleanName = String(patientName || '').trim();
      const cleanContact = String(patientContact || '').trim();
      const cleanDate = String(preferredDate || '').trim();
      const cleanServiceId = String(serviceId || '').trim();
      const cleanFacilityId = String(facilityId || '').trim();

      if (!cleanName || cleanName.length < 2) {
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Patient name is required.' } });
      }
      if (!cleanContact || cleanContact.length < 6 || cleanContact.length > 40) {
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Valid phone number or contact is required.' } });
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
        return res.status(400).json({ error: { code: 'INVALID_DATE', message: 'Preferred date must use YYYY-MM-DD format.' } });
      }

      const service = await Service.findOne({ id: cleanServiceId, isActive: { $ne: false } }).lean();
      if (!service) {
        return res.status(404).json({ error: { code: 'SERVICE_NOT_FOUND', message: 'Selected diagnostic service was not found.' } });
      }

      const facility = await Facility.findOne({ id: cleanFacilityId }).lean();
      if (!facility || facility.status !== 'verified') {
        return res.status(400).json({
          error: { code: 'FACILITY_UNVERIFIED', message: 'Cannot submit appointment requests to unverified facilities.' }
        });
      }

      const fsRow = await FacilityService.findOne({
        facility_id: cleanFacilityId,
        service_id: cleanServiceId
      }).lean();
      const evalRes = evaluateServiceAvailability(fsRow, facility, new Date());

      if (!evalRes.canRequestAppointment) {
        return res.status(409).json({
          error: {
            code: 'APPOINTMENT_NOT_ELIGIBLE',
            message:
              evalRes.effectiveStatus === 'STALE' || evalRes.effectiveStatus === 'UNVERIFIED'
                ? `This facility’s availability for ${service.name} has not been recently verified. Please contact the facility directly${facility.phone ? ` at ${facility.phone}` : ''}.`
                : `Online appointment requests are unavailable for ${service.name} at this facility (${evalRes.effectiveStatus}). Please contact the facility directly${facility.phone ? ` at ${facility.phone}` : ''}.`,
            facilityPhone: facility.phone || null,
            effectiveStatus: evalRes.effectiveStatus
          }
        });
      }

      // Guard against accidental duplicate submissions for the same patient/service/facility/date
      const activeDup = await DiagnosticAppointment.findOne({
        patient_contact: cleanContact,
        service_id: cleanServiceId,
        facility_id: cleanFacilityId,
        preferred_date: cleanDate,
        status: { $in: ['REQUESTED', 'PENDING_FACILITY_CONFIRMATION', 'CONFIRMED'] }
      }).lean();

      if (activeDup) {
        return res.status(409).json({
          error: {
            code: 'DUPLICATE_APPOINTMENT_REQUEST',
            message: `An active appointment request (${activeDup.reference_number}) already exists for this date.`
          }
        });
      }

      const apptId = `dapp-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
      const referenceNumber = `DA-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const accessSecret = crypto.randomBytes(24).toString('hex');
      const now = new Date();

      const doc = await DiagnosticAppointment.create({
        id: apptId,
        reference_number: referenceNumber,
        access_secret_hash: hashAccessSecret(accessSecret),
        idempotency_key: idempotencyKey || undefined,
        patient_name: cleanName.slice(0, 80),
        patient_contact: cleanContact,
        service_id: service.id,
        facility_id: facility.id,
        preferred_date: cleanDate,
        preferred_time: preferredTime ? String(preferredTime).trim().slice(0, 40) : null,
        message: message ? String(message).trim().slice(0, 300) : null,
        status: 'REQUESTED',
        status_history: [{ status: 'REQUESTED', at: now, by: 'patient', reason: 'Submitted by patient' }],
        created_at: now,
        updated_at: now
      });

      return res.status(201).json({
        success: true,
        notice: 'This is a request only, not a confirmed appointment. The diagnostic facility must confirm availability and timing.',
        accessSecret,
        appointment: {
          id: doc.id,
          referenceNumber: doc.reference_number,
          status: doc.status,
          serviceId: doc.service_id,
          serviceName: service.name,
          facilityId: doc.facility_id,
          facilityName: facility.name,
          facilityPhone: facility.phone || null,
          facilityAddress: facility.address,
          preferredDate: doc.preferred_date,
          preferredTime: doc.preferred_time,
          message: doc.message,
          createdAt: doc.created_at
        }
      });
    } catch (err) {
      console.error('[SERVICES] createAppointment error:', err?.message || err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Unable to submit appointment request.' } });
    }
  },

  async getAppointmentById(req, res) {
    try {
      const key = String(req.params.id || '').trim();
      const appt = await DiagnosticAppointment.findOne({
        $or: [{ id: key }, { reference_number: key }]
      }).lean();

      if (!appt) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Appointment request not found.' } });
      }

      const secret = String(req.query.secret || req.headers['x-appointment-secret'] || '').trim();
      let authorized = Boolean(secret && verifyAccessSecret(secret, appt.access_secret_hash));

      if (!authorized && req.user) {
        if (req.user.role === 'admin') {
          authorized = true;
        } else if (req.user.role === 'staff') {
          const fac = await Facility.findOne({ id: appt.facility_id }).lean();
          authorized = Boolean(fac?.staff_members?.some((m) => m.user_id === req.user.id));
        }
      }

      if (!authorized) {
        return res.status(403).json({
          error: { code: 'FORBIDDEN', message: 'Valid secret pass or facility staff authorization is required to view this request.' }
        });
      }

      const [service, facility] = await Promise.all([
        Service.findOne({ id: appt.service_id }).lean(),
        Facility.findOne({ id: appt.facility_id }).lean()
      ]);

      return res.json({
        appointment: {
          id: appt.id,
          referenceNumber: appt.reference_number,
          status: appt.status,
          patientName: appt.patient_name,
          patientContact: appt.patient_contact,
          serviceId: appt.service_id,
          serviceName: service?.name || appt.service_id,
          facilityId: appt.facility_id,
          facilityName: facility?.name || appt.facility_id,
          facilityAddress: facility?.address || '',
          facilityPhone: facility?.phone || '',
          preferredDate: appt.preferred_date,
          preferredTime: appt.preferred_time,
          message: appt.message,
          facilityNote: appt.facility_note,
          statusHistory: appt.status_history || [],
          createdAt: appt.created_at,
          updatedAt: appt.updated_at
        }
      });
    } catch (err) {
      console.error('[SERVICES] getAppointmentById error:', err?.message || err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Unable to fetch appointment request.' } });
    }
  },

  async cancelAppointment(req, res) {
    try {
      const key = String(req.params.id || '').trim();
      const appt = await DiagnosticAppointment.findOne({
        $or: [{ id: key }, { reference_number: key }]
      });

      if (!appt) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Appointment request not found.' } });
      }

      const secret = String(req.body?.secret || req.query.secret || req.headers['x-appointment-secret'] || '').trim();
      let authorized = Boolean(secret && verifyAccessSecret(secret, appt.access_secret_hash));

      if (!authorized && req.user) {
        if (req.user.role === 'admin') authorized = true;
        else if (req.user.role === 'staff') {
          const fac = await Facility.findOne({ id: appt.facility_id }).lean();
          authorized = Boolean(fac?.staff_members?.some((m) => m.user_id === req.user.id));
        }
      }

      if (!authorized) {
        return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Not authorized to cancel this appointment request.' } });
      }

      if (['CANCELLED', 'COMPLETED', 'REJECTED'].includes(appt.status)) {
        return res.status(409).json({
          error: { code: 'ALREADY_TERMINAL', message: `Appointment request is already ${appt.status}.` }
        });
      }

      const reason = String(req.body?.reason || 'Cancelled by patient').trim().slice(0, 200);
      appt.status = 'CANCELLED';
      appt.updated_at = new Date();
      appt.status_history.push({ status: 'CANCELLED', at: appt.updated_at, by: req.user?.id || 'patient', reason });
      await appt.save();

      return res.json({
        success: true,
        appointment: {
          id: appt.id,
          referenceNumber: appt.reference_number,
          status: appt.status
        }
      });
    } catch (err) {
      console.error('[SERVICES] cancelAppointment error:', err?.message || err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Unable to cancel appointment request.' } });
    }
  },

  // ---------------- STAFF PORTAL MANAGEMENT ----------------

  async getStaffServices(req, res) {
    try {
      await ensureMasterCatalogPresent();
      const resolved = await resolveStaffFacility(req.user, req.query.facilityId);
      if (resolved?.errorStatus) {
        return res.status(resolved.errorStatus).json({ error: { code: resolved.errorCode, message: resolved.errorMessage } });
      }
      const facility = resolved.facility;

      const [catalog, existingRows] = await Promise.all([
        Service.find({ isActive: { $ne: false } }).lean(),
        FacilityService.find({ facility_id: facility.id }).lean()
      ]);

      const fsMap = new Map(existingRows.map((r) => [r.service_id, r]));
      const now = new Date();

      const offered = existingRows.map((row) => {
        const srv = catalog.find((c) => c.id === row.service_id);
        return {
          ...serializeFacilityServiceRow(row, facility, NaN, NaN, now),
          serviceName: srv?.name || row.service_id,
          category: srv?.category || 'General'
        };
      });

      const unconfigured = catalog
        .filter((c) => !fsMap.has(c.id))
        .map((c) => ({
          id: c.id,
          name: c.name,
          category: c.category,
          shortDescription: c.shortDescription
        }));

      return res.json({
        facility: {
          id: facility.id,
          name: facility.name,
          status: facility.status
        },
        services: offered,
        catalogOptions: unconfigured
      });
    } catch (err) {
      console.error('[STAFF SERVICES] getStaffServices error:', err?.message || err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Unable to load facility diagnostic services.' } });
    }
  },

  async upsertStaffService(req, res) {
    try {
      await ensureMasterCatalogPresent();
      const {
        facilityId,
        serviceId,
        availabilityStatus = 'AVAILABLE',
        price = null,
        turnaroundTime = null,
        appointmentRequired = false,
        homeCollectionAvailable = false,
        supportsAppointmentRequest = true,
        notes = null,
        markVerified = false
      } = req.body || {};

      const resolved = await resolveStaffFacility(req.user, facilityId);
      if (resolved?.errorStatus) {
        return res.status(resolved.errorStatus).json({ error: { code: resolved.errorCode, message: resolved.errorMessage } });
      }
      const facility = resolved.facility;

      const cleanServiceId = String(serviceId || req.params.id || '').trim();
      const service = await Service.findOne({ id: cleanServiceId, isActive: { $ne: false } }).lean();
      if (!service) {
        return res.status(404).json({ error: { code: 'SERVICE_NOT_FOUND', message: 'Diagnostic service not found in master catalogue.' } });
      }

      if (!ALLOWED_AVAILABILITY_STATUSES.includes(availabilityStatus)) {
        return res.status(400).json({ error: { code: 'INVALID_STATUS', message: 'Invalid availabilityStatus.' } });
      }

      let parsedPrice = null;
      if (price !== null && price !== undefined && price !== '') {
        parsedPrice = Number(price);
        if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > 500000) {
          return res.status(400).json({ error: { code: 'INVALID_PRICE', message: 'Price must be zero or positive.' } });
        }
      }

      const now = new Date();
      const canPublishVerified = facility.status === 'verified' && Boolean(markVerified);
      const existing = await FacilityService.findOne({ facility_id: facility.id, service_id: service.id }).lean();

      const updateFields = {
        id: existing?.id || `fs-${facility.id}-${service.id}`,
        facility_id: facility.id,
        service_id: service.id,
        availability_status: availabilityStatus,
        available: ['AVAILABLE', 'LIMITED_AVAILABILITY', 'APPOINTMENT_REQUIRED'].includes(availabilityStatus),
        price: parsedPrice,
        turnaround_time: turnaroundTime ? String(turnaroundTime).trim().slice(0, 80) : null,
        appointment_required: Boolean(appointmentRequired || availabilityStatus === 'APPOINTMENT_REQUIRED'),
        home_collection_available: Boolean(homeCollectionAvailable),
        supports_appointment_request: supportsAppointmentRequest !== false,
        notes: notes ? String(notes).trim().slice(0, 240) : null,
        last_updated: now,
        updated_at: now
      };

      if (canPublishVerified) {
        updateFields.last_verified_at = now;
        updateFields.verified_by = req.user.id;
        updateFields.verification_status = 'verified';
      } else if (!existing) {
        updateFields.verification_status = 'unverified';
        updateFields.last_verified_at = null;
      }

      const saved = await FacilityService.findOneAndUpdate(
        { facility_id: facility.id, service_id: service.id },
        { $set: updateFields, $setOnInsert: { created_at: now } },
        { upsert: true, new: true }
      ).lean();

      await AuditLog.create({
        id: `aud-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        actor_id: req.user.id,
        action: existing ? 'STAFF_SERVICE_UPDATED' : 'STAFF_SERVICE_ADDED',
        target_id: saved.id,
        details: {
          facility_id: facility.id,
          service_id: service.id,
          availability_status: availabilityStatus,
          price: parsedPrice,
          verified: canPublishVerified
        }
      }).catch(() => {});

      return res.json({
        success: true,
        service: {
          ...serializeFacilityServiceRow(saved, facility, NaN, NaN, now),
          serviceName: service.name,
          category: service.category
        }
      });
    } catch (err) {
      console.error('[STAFF SERVICES] upsertStaffService error:', err?.message || err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Unable to save diagnostic service.' } });
    }
  },

  async updateStaffService(req, res) {
    req.body = { ...(req.body || {}), serviceId: req.params.id };
    return servicesController.upsertStaffService(req, res);
  },

  async verifyStaffService(req, res) {
    try {
      const resolved = await resolveStaffFacility(req.user, req.body?.facilityId || req.query.facilityId);
      if (resolved?.errorStatus) {
        return res.status(resolved.errorStatus).json({ error: { code: resolved.errorCode, message: resolved.errorMessage } });
      }
      const facility = resolved.facility;
      if (facility.status !== 'verified') {
        return res.status(403).json({
          error: { code: 'FACILITY_PENDING_APPROVAL', message: 'Facility must be verified by admin before publishing verified availability.' }
        });
      }

      const serviceId = String(req.params.id || '').trim();
      const existing = await FacilityService.findOne({ facility_id: facility.id, service_id: serviceId });
      if (!existing) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Facility service record not found.' } });
      }

      const now = new Date();
      existing.last_verified_at = now;
      existing.last_updated = now;
      existing.updated_at = now;
      existing.verified_by = req.user.id;
      if (existing.verification_status !== 'suspended') {
        existing.verification_status = 'verified';
      }
      await existing.save();

      await AuditLog.create({
        id: `aud-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        actor_id: req.user.id,
        action: 'STAFF_SERVICE_VERIFIED',
        target_id: existing.id || `${facility.id}_${serviceId}`,
        details: { facility_id: facility.id, service_id: serviceId, verified_at: now }
      }).catch(() => {});

      const service = await Service.findOne({ id: serviceId }).lean();
      return res.json({
        success: true,
        service: {
          ...serializeFacilityServiceRow(existing.toObject(), facility, NaN, NaN, now),
          serviceName: service?.name || serviceId,
          category: service?.category || ''
        }
      });
    } catch (err) {
      console.error('[STAFF SERVICES] verifyStaffService error:', err?.message || err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Unable to verify diagnostic service.' } });
    }
  },

  async deleteStaffService(req, res) {
    try {
      const resolved = await resolveStaffFacility(req.user, req.body?.facilityId || req.query.facilityId);
      if (resolved?.errorStatus) {
        return res.status(resolved.errorStatus).json({ error: { code: resolved.errorCode, message: resolved.errorMessage } });
      }
      const facility = resolved.facility;
      const serviceId = String(req.params.id || '').trim();
      const deleted = await FacilityService.findOneAndDelete({ facility_id: facility.id, service_id: serviceId }).lean();
      if (!deleted) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Facility service record not found.' } });
      }

      await AuditLog.create({
        id: `aud-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        actor_id: req.user.id,
        action: 'STAFF_SERVICE_REMOVED',
        target_id: deleted.id || `${facility.id}_${serviceId}`,
        details: { facility_id: facility.id, service_id: serviceId }
      }).catch(() => {});

      return res.json({ success: true, removedServiceId: serviceId });
    } catch (err) {
      console.error('[STAFF SERVICES] deleteStaffService error:', err?.message || err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Unable to remove diagnostic service.' } });
    }
  },

  async getStaffAppointments(req, res) {
    try {
      const resolved = await resolveStaffFacility(req.user, req.query.facilityId);
      if (resolved?.errorStatus) {
        return res.status(resolved.errorStatus).json({ error: { code: resolved.errorCode, message: resolved.errorMessage } });
      }
      const facility = resolved.facility;
      const appts = await DiagnosticAppointment.find({ facility_id: facility.id })
        .sort({ created_at: -1 })
        .limit(50)
        .lean();
      const srvIds = [...new Set(appts.map((a) => a.service_id))];
      const services = await Service.find({ id: { $in: srvIds } }).lean();
      const srvMap = new Map(services.map((s) => [s.id, s.name]));

      return res.json({
        appointments: appts.map((a) => ({
          id: a.id,
          referenceNumber: a.reference_number,
          patientName: a.patient_name,
          patientContact: a.patient_contact,
          serviceId: a.service_id,
          serviceName: srvMap.get(a.service_id) || a.service_id,
          preferredDate: a.preferred_date,
          preferredTime: a.preferred_time,
          message: a.message,
          status: a.status,
          facilityNote: a.facility_note,
          createdAt: a.created_at
        }))
      });
    } catch (err) {
      console.error('[STAFF SERVICES] getStaffAppointments error:', err?.message || err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Unable to load facility diagnostic appointments.' } });
    }
  },

  async updateStaffAppointment(req, res) {
    try {
      const key = String(req.params.id || '').trim();
      const appt = await DiagnosticAppointment.findOne({ $or: [{ id: key }, { reference_number: key }] });
      if (!appt) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Appointment request not found.' } });
      }

      const resolved = await resolveStaffFacility(req.user, appt.facility_id);
      if (resolved?.errorStatus) {
        return res.status(resolved.errorStatus).json({ error: { code: resolved.errorCode, message: resolved.errorMessage } });
      }

      const { status, facilityNote = null } = req.body || {};
      if (!ALLOWED_APPOINTMENT_TRANSITIONS.includes(status)) {
        return res.status(400).json({ error: { code: 'INVALID_STATUS', message: 'Invalid appointment status transition.' } });
      }

      const now = new Date();
      appt.status = status;
      appt.facility_note = facilityNote ? String(facilityNote).trim().slice(0, 240) : appt.facility_note;
      appt.updated_at = now;
      appt.status_history.push({ status, at: now, by: req.user.id, reason: appt.facility_note });
      await appt.save();

      await AuditLog.create({
        id: `aud-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        actor_id: req.user.id,
        action: `DIAGNOSTIC_APPOINTMENT_${status}`,
        target_id: appt.id,
        details: { facility_id: appt.facility_id, service_id: appt.service_id, status }
      }).catch(() => {});

      return res.json({
        success: true,
        appointment: {
          id: appt.id,
          referenceNumber: appt.reference_number,
          status: appt.status,
          facilityNote: appt.facility_note
        }
      });
    } catch (err) {
      console.error('[STAFF SERVICES] updateStaffAppointment error:', err?.message || err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Unable to update appointment status.' } });
    }
  },

  // ---------------- ADMIN PORTAL MANAGEMENT ----------------

  async getAdminServices(req, res) {
    try {
      await ensureMasterCatalogPresent();
      const [services, facilityServices, facilities] = await Promise.all([
        Service.find({}).lean(),
        FacilityService.find({}).lean(),
        Facility.find({}).lean()
      ]);
      const facMap = new Map(facilities.map((f) => [f.id, f]));
      const srvMap = new Map(services.map((s) => [s.id, s]));
      const now = new Date();

      const mappings = facilityServices.map((row) => ({
        ...serializeFacilityServiceRow(row, facMap.get(row.facility_id), NaN, NaN, now),
        serviceName: srvMap.get(row.service_id)?.name || row.service_id,
        category: srvMap.get(row.service_id)?.category || ''
      }));

      return res.json({
        services: services.map(serializeService),
        facilityServices: mappings,
        categories: SERVICE_CATEGORIES
      });
    } catch (err) {
      console.error('[ADMIN SERVICES] getAdminServices error:', err?.message || err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Unable to load admin diagnostic services.' } });
    }
  },

  async createAdminService(req, res) {
    try {
      const body = req.body || {};
      const name = String(body.name || '').trim();
      const category = String(body.category || '').trim();
      if (!name || !SERVICE_CATEGORIES.includes(category)) {
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Valid name and category are required.' } });
      }
      const id = String(body.id || `srv-${Date.now().toString(36)}`).trim();
      const slug = String(body.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')).trim();
      const now = new Date();

      const doc = await Service.create({
        id,
        name,
        slug,
        category,
        shortDescription: String(body.shortDescription || '').trim(),
        fullDescription: String(body.fullDescription || '').trim(),
        whatItMeasures: Array.isArray(body.whatItMeasures) ? body.whatItMeasures : [],
        commonUses: Array.isArray(body.commonUses) ? body.commonUses : [],
        sampleOrProcedure: String(body.sampleOrProcedure || '').trim(),
        howItWorks: String(body.howItWorks || '').trim(),
        preparation: String(body.preparation || '').trim(),
        fastingRequirement: String(body.fastingRequirement || '').trim(),
        procedureDuration: body.procedureDuration ? String(body.procedureDuration).trim() : null,
        reportingTimeInformation: body.reportingTimeInformation ? String(body.reportingTimeInformation).trim() : null,
        appointmentInformation: String(body.appointmentInformation || '').trim(),
        importantNotes: Array.isArray(body.importantNotes) ? body.importantNotes : [],
        searchAliases: Array.isArray(body.searchAliases) ? body.searchAliases : [name.toLowerCase()],
        educationalSources: Array.isArray(body.educationalSources) ? body.educationalSources : [],
        isActive: body.isActive !== false,
        createdAt: now,
        updatedAt: now
      });

      await AuditLog.create({
        id: `aud-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        actor_id: req.user.id,
        action: 'ADMIN_SERVICE_CREATED',
        target_id: doc.id,
        details: { name: doc.name, category: doc.category }
      }).catch(() => {});

      return res.status(201).json({ success: true, service: serializeService(doc) });
    } catch (err) {
      console.error('[ADMIN SERVICES] createAdminService error:', err?.message || err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Unable to create service entry.' } });
    }
  },

  async updateAdminService(req, res) {
    try {
      const id = String(req.params.id || '').trim();
      const service = await Service.findOne({ $or: [{ id }, { slug: id }] });
      if (!service) {
        return res.status(404).json({ error: { code: 'SERVICE_NOT_FOUND', message: 'Diagnostic service not found.' } });
      }

      const allowedFields = [
        'name', 'category', 'shortDescription', 'fullDescription',
        'whatItMeasures', 'commonUses', 'sampleOrProcedure', 'howItWorks',
        'preparation', 'fastingRequirement', 'procedureDuration',
        'reportingTimeInformation', 'appointmentInformation',
        'importantNotes', 'searchAliases', 'educationalSources', 'isActive'
      ];
      for (const field of allowedFields) {
        if (req.body?.[field] !== undefined) {
          if (field === 'category' && !SERVICE_CATEGORIES.includes(req.body.category)) {
            return res.status(400).json({ error: { code: 'INVALID_CATEGORY', message: 'Unsupported service category.' } });
          }
          service[field] = req.body[field];
        }
      }
      service.updatedAt = new Date();
      await service.save();

      await AuditLog.create({
        id: `aud-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        actor_id: req.user.id,
        action: 'ADMIN_SERVICE_UPDATED',
        target_id: service.id,
        details: { name: service.name, category: service.category, isActive: service.isActive }
      }).catch(() => {});

      return res.json({ success: true, service: serializeService(service) });
    } catch (err) {
      console.error('[ADMIN SERVICES] updateAdminService error:', err?.message || err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Unable to update service entry.' } });
    }
  },

  async moderateFacilityService(req, res) {
    try {
      const targetId = String(req.params.id || '').trim();
      const { verificationStatus, notes = null } = req.body || {};
      if (!['verified', 'unverified', 'suspended'].includes(verificationStatus)) {
        return res.status(400).json({ error: { code: 'INVALID_STATUS', message: 'Invalid verificationStatus.' } });
      }

      const row = await FacilityService.findOne({ id: targetId });
      if (!row) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Facility service record not found.' } });
      }

      row.verification_status = verificationStatus;
      if (notes !== null) row.notes = String(notes).trim().slice(0, 240);
      row.updated_at = new Date();
      await row.save();

      await AuditLog.create({
        id: `aud-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        actor_id: req.user.id,
        action: `ADMIN_FACILITY_SERVICE_${verificationStatus.toUpperCase()}`,
        target_id: row.id,
        details: { facility_id: row.facility_id, service_id: row.service_id, notes: row.notes }
      }).catch(() => {});

      return res.json({ success: true, id: row.id, verificationStatus: row.verification_status });
    } catch (err) {
      console.error('[ADMIN SERVICES] moderateFacilityService error:', err?.message || err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Unable to moderate facility service record.' } });
    }
  },

  async getAdminServiceReports(req, res) {
    try {
      await ensureMasterCatalogPresent();
      const [services, facilityServices, facilities, serviceAuditLogs] = await Promise.all([
        Service.find({}).lean(),
        FacilityService.find({}).lean(),
        Facility.find({}).lean(),
        AuditLog.find({
          action: { $regex: 'SERVICE|DIAGNOSTIC_APPOINTMENT' }
        })
          .sort({ timestamp: -1 })
          .limit(30)
          .lean()
      ]);

      const facMap = new Map(facilities.map((f) => [f.id, f]));
      const srvMap = new Map(services.map((s) => [s.id, s]));
      const now = new Date();

      const allEvaluated = facilityServices.map((row) => ({
        ...serializeFacilityServiceRow(row, facMap.get(row.facility_id), NaN, NaN, now),
        serviceName: srvMap.get(row.service_id)?.name || row.service_id,
        category: srvMap.get(row.service_id)?.category || ''
      }));

      return res.json({
        summary: {
          totalCatalogServices: services.length,
          totalFacilityServiceLinks: allEvaluated.length,
          staleCount: allEvaluated.filter((r) => r.availabilityStatus === 'STALE').length,
          unverifiedCount: allEvaluated.filter((r) => r.availabilityStatus === 'UNVERIFIED').length,
          suspendedCount: allEvaluated.filter((r) => r.verificationStatus === 'suspended').length
        },
        staleRecords: allEvaluated.filter((r) => r.availabilityStatus === 'STALE'),
        unverifiedRecords: allEvaluated.filter((r) => r.availabilityStatus === 'UNVERIFIED'),
        pricingReview: allEvaluated.filter((r) => r.price !== null),
        auditLogs: serviceAuditLogs
      });
    } catch (err) {
      console.error('[ADMIN SERVICES] getAdminServiceReports error:', err?.message || err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Unable to load diagnostic service reports.' } });
    }
  }
};

module.exports = servicesController;

