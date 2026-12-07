# Diagnostic Services Data Model (`SERVICE_DATA_MODEL.md`)

## 1. Master Catalogue (`Service` / `DiagnosticService`)
Collection: `services` (14 curated records; strictly separated from medicines and facility availability).
- Core fields: `id`, `name`, `slug`, `category` (`Blood Tests`, `Organ Function`, `Urine`, `Cardiac`, `Imaging`), `shortDescription`, `fullDescription`, `whatItMeasures[]`, `commonUses[]`, `sampleOrProcedure`, `howItWorks`, `preparation`, `fastingRequirement`, `procedureDuration`, `reportingTimeInformation`, `appointmentInformation`, `importantNotes[]`, `searchAliases[]`, `educationalSources[]`, `isActive`, `createdAt`, `updatedAt`.

## 2. Facility-Service Availability (`FacilityService`)
Collection: `facilityservices` (unique compound index `{ facility_id: 1, service_id: 1 }`).
- Fields: `id`, `facility_id`, `service_id`, `availability_status` (`AVAILABLE`, `LIMITED_AVAILABILITY`, `APPOINTMENT_REQUIRED`, `TEMPORARILY_UNAVAILABLE`, `NOT_OFFERED`, `UNVERIFIED`), `price` (`null` when not provided by facility), `currency` (`INR`), `turnaround_time`, `appointment_required`, `home_collection_available`, `supports_appointment_request`, `last_verified_at`, `verified_by`, `verification_status` (`unverified`, `verified`, `suspended`), `notes`, `created_at`, `updated_at`.
- Freshness evaluation (`serviceAvailability.js`):
  - Facility `status !== 'verified'` or `verification_status !== 'verified'` or missing `last_verified_at` -> effective status `UNVERIFIED` (`canRequestAppointment: false`).
  - `last_verified_at` > `48h` ago -> effective status `STALE` (`canRequestAppointment: false`).

## 3. Diagnostic Appointment Requests (`DiagnosticAppointment`)
Collection: `diagnosticappointments` (separate from the 4-hour medicine hold lifecycle).
- Fields: `id`, `reference_number` (`DA-XXXXXX`), `access_secret_hash` (SHA-256 secret token hash), `idempotency_key` (unique sparse), `patient_name`, `patient_contact`, `service_id`, `facility_id`, `preferred_date`, `preferred_time`, `message`, `status` (`REQUESTED`, `PENDING_FACILITY_CONFIRMATION`, `CONFIRMED`, `REJECTED`, `CANCELLED`, `COMPLETED`), `status_history[]`, `facility_note`, `created_at`, `updated_at`.
- Security: Guest reads & cancellations require the SHA-256 `accessSecret` (or facility staff/admin RBAC); submitted requests are clearly labeled as requests pending facility confirmation.

