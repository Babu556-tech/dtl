const { PushSubscription } = require('../db/mongo');
const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = require('../config/constants');

let webPushPromise = null;
let vapidFailed = false;

async function getWebPush() {
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || vapidFailed) {
    return null;
  }
  if (!webPushPromise) {
    webPushPromise = import('web-push')
      .then((mod) => {
        const wp = mod.default || mod;
        wp.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
        return wp;
      })
      .catch((err) => {
        vapidFailed = true;
        console.warn('[PUSH] Web Push init disabled:', err?.message || err);
        return null;
      });
  }
  return webPushPromise;
}

function isPushConfigured() {
  return Boolean(VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY && !vapidFailed);
}

function getVapidPublicKey() {
  return isPushConfigured() ? VAPID_PUBLIC_KEY : null;
}

async function sendReservationPush(reservationId, payload) {
  if (!isPushConfigured() || !reservationId) {
    return { sent: 0, skipped: true };
  }

  const webpush = await getWebPush();
  if (!webpush) {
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
