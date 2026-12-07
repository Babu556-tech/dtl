const webpush = require('web-push');
const { PushSubscription } = require('../db/mongo');
const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = require('../config/constants');

let vapidConfigured = false;
if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
  try {
    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
    vapidConfigured = true;
  } catch (err) {
    console.warn('[PUSH] Invalid VAPID config, Web Push disabled:', err.message);
  }
}

function isPushConfigured() {
  return vapidConfigured;
}

function getVapidPublicKey() {
  return vapidConfigured ? VAPID_PUBLIC_KEY : null;
}

async function sendReservationPush(reservationId, payload) {
  if (!vapidConfigured || !reservationId) {
    return { sent: 0, skipped: true };
  }

  const subs = await PushSubscription.find({ reservation_id: reservationId }).lean();
  if (!subs.length) return { sent: 0 };

  let sent = 0;
  for (const sub of subs) {
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: sub.keys },
        JSON.stringify(payload),
        { TTL: 3600 }
      );
      sent++;
    } catch (err) {
      // Remove gone/unsubscribed endpoints automatically
      if (err?.statusCode === 404 || err?.statusCode === 410) {
        await PushSubscription.deleteOne({ endpoint: sub.endpoint }).catch(() => {});
      }
    }
  }
  return { sent };
}

module.exports = {
  isPushConfigured,
  getVapidPublicKey,
  sendReservationPush
};

