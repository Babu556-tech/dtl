const { SearchEvent, Reservation } = require('../db/mongo');
const { RETENTION_DAYS } = require('../config/constants');

/**
 * 90-day privacy retention job:
 * Anonymizes SearchEvent raw queries and old terminal Reservation records after retentionDays.
 */
async function runRetentionSweep({ retentionDays = RETENTION_DAYS || 90, now = new Date() } = {}) {
  const cutoff = new Date(now.getTime() - retentionDays * 24 * 60 * 60 * 1000);

  const seResult = await SearchEvent.updateMany(
    { timestamp: { $lt: cutoff }, anonymised_at: null },
    { $set: { raw_query_redacted: null, anonymised_at: now } }
  );

  const resResult = await Reservation.updateMany(
    {
      created_at: { $lt: cutoff },
      anonymised_at: null,
      status: { $in: ['collected', 'rejected', 'cancelled', 'expired'] }
    },
    {
      $set: {
        patient_nickname: null,
        user_id: 'anonymised-90d',
        anonymised_at: now
      }
    }
  );

  const summary = {
    searchEventsAnonymised: seResult.modifiedCount || 0,
    reservationsAnonymised: resResult.modifiedCount || 0
  };
  if (summary.searchEventsAnonymised > 0 || summary.reservationsAnonymised > 0) {
    console.log('[RETENTION] 90-day anonymisation summary:', summary);
  }
  return summary;
}

module.exports = { runRetentionSweep };

