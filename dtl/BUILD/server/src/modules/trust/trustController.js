const { Feedback, Report, StockAlert, Notification, Facility, Reservation } = require('../../db/mongo');

async function recomputeReliabilityScore(facilityId) {
  try {
    const feedbackList = await Feedback.find({ facility_id: facilityId }).lean();
    let feedbackScore = 90;
    if (feedbackList.length > 0) {
      const positiveCount = feedbackList.filter(f => f.was_available).length;
      const positivePct = (positiveCount / feedbackList.length) * 100;
      const avgRatingPct = (feedbackList.reduce((sum, f) => sum + (f.rating || 5), 0) / feedbackList.length) * 20;
      feedbackScore = (positivePct * 0.7) + (avgRatingPct * 0.3);
    }

    const reservations = await Reservation.find({ facility_id: facilityId }).lean();
    let resScore = 85;
    if (reservations.length > 0) {
      const rejectedCount = reservations.filter(r => r.status === 'rejected').length;
      resScore = Math.max(40, 100 - (rejectedCount / reservations.length) * 40);
    }

    const openReportsCount = await Report.countDocuments({ facility_id: facilityId, status: 'open' });
    const penalty = Math.min(40, openReportsCount * 10);

    const computedScore = Math.max(15, Math.min(100, Math.round((feedbackScore * 0.55) + (resScore * 0.25) + 20 - penalty)));

    await Facility.updateOne({ id: facilityId }, { $set: { reliability_score: computedScore } });
    return computedScore;
  } catch (err) {
    console.error('[TRUST] Error recomputing score:', err);
    return 85;
  }
}

/**
 * Compute patient-facing reliability tier + sample size summary for a list of facilities.
 * Tiers: <3 samples => 'insufficient', 3-9 => 'limited', >=10 => 'established'.
 */
async function getReliabilitySummaries(facilities) {
  const facIds = facilities.map(f => f.id);
  const [fbAgg, repAgg] = await Promise.all([
    Feedback.aggregate([
      { $match: { facility_id: { $in: facIds } } },
      { $group: { _id: '$facility_id', total: { $sum: 1 }, availableCount: { $sum: { $cond: ['$was_available', 1, 0] } } } }
    ]),
    Report.aggregate([
      { $match: { facility_id: { $in: facIds } } },
      { $group: { _id: '$facility_id', totalReports: { $sum: 1 }, openReports: { $sum: { $cond: [{ $eq: ['$status', 'open'] }, 1, 0] } } } }
    ])
  ]);

  const fbMap = new Map(fbAgg.map(r => [r._id, r]));
  const repMap = new Map(repAgg.map(r => [r._id, r]));
  const result = new Map();

  for (const f of facilities) {
    const fb = fbMap.get(f.id) || { total: 0, availableCount: 0 };
    const rep = repMap.get(f.id) || { totalReports: 0, openReports: 0 };
    const feedbackCount = fb.total;
    const positiveRate = feedbackCount > 0 ? Math.round((fb.availableCount / feedbackCount) * 100) : null;

    let tier = 'insufficient';
    let label = `Insufficient evidence (${feedbackCount} feedback)`;
    if (feedbackCount >= 10) {
      tier = 'established';
      label = `Established feedback (${positiveRate}% positive across ${feedbackCount} feedback)`;
    } else if (feedbackCount >= 3) {
      tier = 'limited';
      label = `Limited feedback (${positiveRate}% positive across ${feedbackCount} feedback)`;
    }

    result.set(f.id, {
      tier,
      sample_count: feedbackCount,
      feedback_count: feedbackCount,
      report_count: rep.totalReports,
      open_reports_count: rep.openReports,
      rate_percent: positiveRate,
      label
    });
  }

  return result;
}

const trustController = {
  // Submit feedback
  async submitFeedback(req, res) {
    try {
      const { facility_id, reservation_id, was_available, rating = 5, comment = '' } = req.body;
      const userId = req.user ? req.user.id : null;

      if (!facility_id || was_available === undefined) {
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Facility ID and availability status are required' } });
      }

      const feedbackId = 'fb-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
      await Feedback.create({
        id: feedbackId,
        user_id: userId,
        facility_id,
        reservation_id: reservation_id || null,
        was_available: Boolean(was_available),
        rating: Math.min(5, Math.max(1, parseInt(rating, 10) || 5)),
        comment: comment.trim()
      });

      const newScore = await recomputeReliabilityScore(facility_id);

      return res.status(201).json({
        success: true,
        message: 'Feedback submitted. Thank you for making healthcare data reliable!',
        new_facility_reliability: newScore
      });
    } catch (err) {
      console.error('[TRUST] Feedback error:', err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Submit report
  async submitReport(req, res) {
    try {
      const { facility_id, medicine_id, reason } = req.body;
      const userId = req.user ? req.user.id : null;

      if (!facility_id || !reason) {
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Facility ID and reason are required' } });
      }

      const reportId = 'rep-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
      await Report.create({
        id: reportId,
        user_id: userId,
        facility_id,
        medicine_id: medicine_id || null,
        reason: reason.trim(),
        status: 'open'
      });

      await recomputeReliabilityScore(facility_id);

      return res.status(201).json({
        success: true,
        message: 'Report submitted. Our moderation team will investigate and verify within 24 hours.'
      });
    } catch (err) {
      console.error('[TRUST] Report error:', err);
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Stock alert
  async createStockAlert(req, res) {
    try {
      const { medicine_id, facility_id } = req.body;
      const userId = req.user.id;

      if (!medicine_id) {
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Medicine ID is required' } });
      }

      const alertId = 'alt-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
      await StockAlert.create({
        id: alertId,
        user_id: userId,
        medicine_id,
        facility_id: facility_id || null,
        active: true
      });

      return res.status(201).json({
        success: true,
        message: 'Stock alert registered. You will be notified the moment this item is verified in stock!'
      });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Delete alert
  async deleteStockAlert(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;
      await StockAlert.deleteOne({ id, user_id: userId });
      return res.json({ success: true, message: 'Stock alert removed' });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  // Get notifications
  async getNotifications(req, res) {
    try {
      const userId = req.user.id;
      const notifications = await Notification.find({ user_id: userId })
        .sort({ sent_at: -1 })
        .limit(30)
        .lean();

      return res.json({ notifications });
    } catch (err) {
      return res.status(500).json({ error: { code: 'SERVER_ERROR', message: err.message } });
    }
  },

  recomputeReliabilityScore,
  getReliabilitySummaries
};

module.exports = trustController;
