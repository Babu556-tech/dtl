/**
 * NotificationAdapter - Dispatches SMS/Push notifications and logs to Trust Repository
 */
class NotificationAdapter {
  constructor(trustRepository) {
    this.trustRepository = trustRepository;
  }

  async sendSms(phone, message) {
    console.log(`[SMS GATEWAY] Sending SMS to ${phone}: "${message}"`);
    return { success: true, phone, dispatchedAt: new Date().toISOString() };
  }

  async send({ userId, type, channel = 'sms', payload }) {
    const id = 'notif-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);
    const sentAt = new Date().toISOString();

    try {
      this.trustRepository.saveNotification({
        id,
        userId,
        type,
        channel,
        payload,
        status: 'sent',
        sentAt
      });
      console.log(`[NOTIFIER][${channel.toUpperCase()}][${type}] User: ${userId} =>`, payload);
      return { id, status: 'sent', sentAt };
    } catch (err) {
      console.error('[NOTIFIER] Error recording notification:', err);
      return null;
    }
  }

  async notifyBackInStock(facilityId, medicineId) {
    const alerts = this.trustRepository.getWaitingAlerts(facilityId, medicineId);

    for (const alert of alerts) {
      await this.send({
        userId: alert.user_id,
        type: 'STOCK_RESTOCKED',
        channel: 'sms',
        payload: {
          title: 'Medicine Back In Stock!',
          message: `${alert.brand_name} is now back in stock at ${alert.facility_name}. Reserve or visit now!`,
          facilityId,
          medicineId
        }
      });

      this.trustRepository.fulfillAlert(alert.id);
    }
  }
}

module.exports = NotificationAdapter;
