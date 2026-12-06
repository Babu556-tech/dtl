const { Notification, StockAlert, User, Medicine, Facility } = require('../../db/mongo');

const Notifier = {
  // Direct SMS dispatch
  async sendSms(phone, message) {
    console.log(`[SMS GATEWAY] Sending SMS to ${phone}: "${message}"`);
    return { success: true, phone, dispatchedAt: new Date().toISOString() };
  },

  // Dispatch notification and record in MongoDB
  async send({ userId, type, channel = 'sms', payload }) {
    const id = 'notif-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);
    const sentAt = new Date();

    try {
      await Notification.create({
        id,
        user_id: userId,
        type,
        channel,
        payload,
        status: 'sent',
        sent_at: sentAt
      });
      console.log(`[NOTIFIER][${channel.toUpperCase()}][${type}] User: ${userId} =>`, payload);
      return { id, status: 'sent', sentAt };
    } catch (err) {
      console.error('[NOTIFIER] Error recording notification:', err.message);
      return null;
    }
  },

  // Broadcast back-in-stock notifications
  async notifyBackInStock(facilityId, medicineId) {
    try {
      const alerts = await StockAlert.find({
        medicine_id: medicineId,
        $or: [{ facility_id: null }, { facility_id: facilityId }],
        active: true
      }).lean();

      const med = await Medicine.findOne({ id: medicineId }).lean();
      const fac = await Facility.findOne({ id: facilityId }).lean();

      for (const alert of alerts) {
        await this.send({
          userId: alert.user_id,
          type: 'STOCK_RESTOCKED',
          channel: 'sms',
          payload: {
            title: 'Medicine Back In Stock!',
            message: `${med?.brand_name || 'Your medicine'} is now back in stock at ${fac?.name || 'facility'}. Reserve or visit now!`,
            facilityId,
            medicineId
          }
        });

        await StockAlert.updateOne({ id: alert.id }, { $set: { active: false } });
      }
    } catch (err) {
      console.error('[NOTIFIER] Back in stock error:', err.message);
    }
  }
};

module.exports = Notifier;
