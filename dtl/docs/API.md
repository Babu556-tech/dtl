# Swasthya 2.0 REST API Specification

**Base URL:** `/api/v1` (backwards-compatible alias `/api`)

---

## 1. Standard Response Envelope

All `/api/v1/*` responses follow a deterministic envelope:

### Success (`2xx`)
```json
{
  "success": true,
  "message": "Optional human-readable summary",
  "data": { ... }
}
```
*(Note: For backwards-compatible route migration, top-level keys of `data` are preserved cleanly alongside `data` during transition.)*

### Error (`4xx` / `5xx`)
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error description",
    "details": []
  }
}
```

---

## 2. Canonical Error Codes

| HTTP Status | Error Code | Meaning & Frontend Behaviour |
|---|---|---|
| `400` | `INVALID_INPUT` | Missing/malformed input (e.g. missing phone or `opening_hours` at staff registration, bad 6-digit code) |
| `400` | `IDEMPOTENCY_KEY_REQUIRED` | Reservation create called without `idempotency_key` |
| `400` | `INVALID_QUANTITY` | Requested quantity outside `1..20` integer range |
| `401` | `UNAUTHORIZED` / `INVALID_TOKEN` | Missing, expired, or invalid JWT |
| `403` | `FORBIDDEN` / `FORBIDDEN_ROLE` | Role lacks permission (e.g. non-admin hitting `/admin/*` or attempting admin registration) |
| `403` | `FORBIDDEN_FACILITY` | Authenticated staff member does not manage the target facility |
| `404` | `INVENTORY_NOT_FOUND` | Medicine has no inventory row at the requested facility (`unknown` availability) |
| `404` | `FACILITY_NOT_FOUND` / `MEDICINE_NOT_FOUND` / `NOT_FOUND` | Resource missing or facility unverified |
| `404` | `FEATURE_DISABLED` | Diagnostics endpoint disabled (`ENABLE_DIAGNOSTICS=false`) |
| `409` | `INSUFFICIENT_STOCK` | `available = quantity - reserved_quantity < requested` or `out_of_stock` or inconsistent count |
| `409` | `STOCK_NOT_FRESH` | Inventory `last_verified_at` is aging (>24h), stale (>48h), or unverified |
| `409` | `CLOSING_SOON` | Pharmacy closes within 60 minutes (`CLOSING_SOON_MINUTES`); holds blocked for today |
| `409` | `PHARMACY_CLOSED` | Pharmacy is currently closed (`Asia/Kolkata`) |
| `409` | `INVALID_STATE_TRANSITION` | Hold transition disallowed from current terminal/incompatible status |
| `429` | `RATE_LIMITED` | Too many pickup code lookup attempts (wait 60 seconds) |

---

## 3. Mapped Endpoints (`BUILD/server/src/routes/api.js`)

### Health & Metadata
- `GET /health` — Service health check + `{ demo_mode }`
- `GET /meta` — `{ demo_mode, diagnostics_enabled }`
- `GET /geocode?q=` — OpenStreetMap Nominatim address lookup (Bengaluru fallback)

### Auth & User
- `POST /auth/login` — Staff/admin username or email + password sign-in
- `POST /auth/register` — Staff onboarding (requires `facilityPhone` + structured `opening_hours`, sets facility `status: 'pending'`; rejects `role: 'admin'`)
- `POST /auth/refresh` — Refresh JWT access token
- `GET /me` — Authenticated user profile + managed facilities (`authenticate`)
- `GET /me/reservations` — Authenticated user holds (`authenticate`)
- `GET /me/notifications` — User notifications (`authenticate`)

### Public Search & Discovery
- `GET /medicines` — Catalog listing / filter
- `GET /search/medicines` — Medicine availability search (only verified facilities, `last_verified_at`-based freshness, logs `SearchEvent`)
- `GET /medicines/suggest` — Typeahead suggestions
- `GET /medicines/:id/alternatives` — Generic & same-medicine alternatives
- `GET /facilities/nearby` — Nearby verified pharmacies (`2dsphere` / Haversine)
- `GET /facilities/:id` — Verified facility details

### Facility Inventory & Hours (Staff RBAC: `authenticate` + `requireFacilityStaff`)
- `GET /facilities/:id/inventory` — Inventory + freshness from `last_verified_at`
- `POST /facilities/:id/inventory` — Add/update item (`verification_method: 'manual'`)
- `PUT /facilities/:id/inventory/:medicineId` — Update stock (`last_verified_at = now`)
- `DELETE /facilities/:id/inventory/:medicineId` — Delete inventory item
- `POST /facilities/:id/inventory/bulk` — Batch unchanged/changed verification update
- `POST /facilities/:id/inventory/import` — Excel/CSV import (sets `last_verified_at` **only** when `verified_physically: true`)
- `PUT /facilities/:id/hours` — Update structured `opening_hours`
- `GET /facilities/:id/history` — Recent `InventoryHistory` audit rows

### Reservations
- `POST /reservations` — Create hold (`idempotency_key` required; atomic fresh/open check; closing cap; returns one-time `access_secret` & `secret_link: "/r/:id#secret"`)
- `GET /reservations/:id` — View hold via `X-Reservation-Secret` / `?secret=` or staff/owner auth (includes `alternatives` when rejected/expired)
- `POST /reservations/:id/cancel` — Idempotent patient cancel via secret/owner auth
- `GET /facilities/:id/reservations` — Facility queue sorted by earliest `hold_expires_at` (`requireFacilityStaff`)
- `GET /facilities/:id/reservations/lookup?code=XXXXXX` — Facility-scoped, rate-limited pickup code lookup
- `POST /reservations/lookup` — Facility-scoped, rate-limited pickup code lookup (uses staff's managed facility)
- `POST /reservations/:id/confirm` — `pending -> confirmed` (does not alter `hold_expires_at`)
- `POST /reservations/:id/reject` — `pending|confirmed -> rejected` (releases stock once + returns up to 3 alternative pharmacies)
- `POST /reservations/code/collect` — Dispense by 6-digit code scoped to staff facility (rate-limited)
- `POST /reservations/:id/collect` — Dispense by reservation ID (`quantity` and `reserved_quantity` decremented together)

### Trust & Admin
- `POST /feedback`, `POST /reports`, `POST /alerts`, `DELETE /alerts/:id`
- `GET /admin/facilities`, `POST /admin/facilities/:id/verify`, `POST /admin/facilities/:id/suspend`
- `GET /admin/reports`, `POST /admin/reports/:id/resolve`, `GET /admin/stale-facilities`
- `POST /admin/sweep-stale`, `GET /admin/metrics`, `POST /admin/medicines`, `GET /admin/audit-logs`

### Diagnostics (Disabled by Flag `ENABLE_DIAGNOSTICS=false`)
- `GET /search/services`, `GET/POST/PUT /facilities/:id/services*` -> returns `404 FEATURE_DISABLED` when flag is false.

