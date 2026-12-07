# Swasthya 2.0 Data Migration & Rollback Guide

## Forward Migration (`npm run migrate`)
Executes [migrate-v2.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/db/migrate-v2.js) idempotently against the active `MONGODB_URI`:
1. **Inventory:** Backfills `last_verified_at = last_updated` for legacy documents missing `last_verified_at`, sets `verification_method = 'migration'`, and initializes `version = 1`.
2. **Facility:** Normalizes legacy `hours` maps into structured `opening_hours` (`mon`–`sun`, `is_24x7`, `timezone: 'Asia/Kolkata'`).
3. **Reservation:** Computes `access_secret_hash = sha256(access_secret)` and `$unset`s plaintext `access_secret`; initializes `status_history` and missing terminal timestamps (`rejected_at`, `cancelled_at`, `expired_at`).
4. **SearchEvent:** Syncs indexes for privacy-safe search intent logging.

## Rollback (`npm run migrate:rollback`)
Executes [rollback-v2.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/db/rollback-v2.js):
- Removes v2-only fields (`last_verified_at`, `verification_method`, `verified_by`, `version`, `opening_hours`, `null` `idempotency_key`) cleanly while preserving all core facilities, inventories, medicines, and reservations.
- **Irreversibility Note:** Plaintext `access_secret` values removed during v2 migration cannot be regenerated from SHA-256 hashes; rollback does not restore plaintext secrets on old reservations.

