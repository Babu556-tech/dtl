const crypto = require('crypto');
const { Reservation, PushSubscription } = require('../../db/mongo');
const { verifyAccessSecret } = require('../../services/reservationService');
const { getVapidPublicKey, isPushConfigured } = require('../../services/pushService');

const pushController = {
  getPublicKey(req, res) {
    const publicKey = getVapidPublicKey();
    return res.json({
      supported: isPushConfigured(),
      publicKey
    });
  },

  async subscribe(req, res) {
    try {
      const { reservation_id, secret, subscription } = req.body || {};
      if (!reservation_id || !subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Valid push subscription and reservation_id are required' } });
      }

      const reservation = await Reservation.findOne({ id: reservation_id }).lean();
      if (!reservation) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Reservation not found' } });
      }

      const isOwner = req.user && reservation.user_id === req.user.id;
      const isSecretValid = verifyAccessSecret(secret, reservation.access_secret_hash);
      if (!isOwner && !isSecretValid) {
        return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Valid reservation access secret required to subscribe' } });
      }

      await PushSubscription.findOneAndUpdate(
        { endpoint: subscription.endpoint },
        {
          $set: {
            id: 'ps-' + crypto.randomBytes(6).toString('hex'),
            reservation_id,
            endpoint: subscription.endpoint,
            keys: {
              p256dh: String(subscription.keys.p256dh),
              auth: String(subscription.keys.auth)
            },
            user_agent: String(req.headers['user-agent'] || '').slice(0, 160),
            created_at: new Date()
          }
        },
        { upsert: true, returnDocument: 'after' }
      );

      return res.status(201).json({
        success: true,
        supported: isPushConfigured(),
        message: isPushConfigured()
          ? 'Subscribed for reservation updates.'
          : 'Subscription saved locally on server (Web Push VAPID keys not configured on this environment).'
      });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  async unsubscribe(req, res) {
    try {
      const endpoint = req.body?.endpoint || req.query?.endpoint;
      if (!endpoint) {
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Subscription endpoint is required' } });
      }
      await PushSubscription.deleteOne({ endpoint });
      return res.json({ success: true, message: 'Unsubscribed from push notifications' });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  }
};

module.exports = pushController;

