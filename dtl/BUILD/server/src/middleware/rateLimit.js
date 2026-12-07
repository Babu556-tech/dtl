const mongoose = require('mongoose');
const { RateLimitBucket } = require('../db/mongo');

/**
 * MongoDB-backed persistent sliding-window rate limiter safe across Vercel serverless invocations.
 * Falls back to an in-memory map only if DB connection is unavailable during isolated unit runs.
 */
function createRateLimiter({ windowMs = 60 * 1000, max = 12, keyGenerator, namespace = 'rl' } = {}) {
  const memoryBuckets = new Map();

  const limiter = async (req, res, next) => {
    const nowMs = Date.now();
    const now = new Date(nowMs);
    const cutoff = new Date(nowMs - windowMs);
    const expiresAt = new Date(nowMs + windowMs + 60_000);
    const rawKey = keyGenerator ? keyGenerator(req) : (req.user?.id || req.ip || 'anon');
    const bucketKey = `${namespace}:${rawKey}`;

    try {
      if (mongoose.connection.readyState === 1) {
        await RateLimitBucket.updateOne(
          { key: bucketKey },
          {
            $pull: { hits: { $lte: cutoff } },
            $setOnInsert: { key: bucketKey }
          },
          { upsert: true }
        );

        const bucket = await RateLimitBucket.findOneAndUpdate(
          {
            key: bucketKey,
            $expr: { $lt: [{ $size: { $ifNull: ['$hits', []] } }, max] }
          },
          {
            $push: { hits: now },
            $set: { expires_at: expiresAt }
          },
          { returnDocument: 'after' }
        ).lean();

        if (!bucket) {
          return res.status(429).json({
            error: {
              code: 'RATE_LIMITED',
              message: 'Too many attempts. Please wait a minute and try again.'
            }
          });
        }
        return next();
      }
    } catch (err) {
      console.warn('[RATE_LIMIT] DB fallback error:', err.message);
    }

    const history = (memoryBuckets.get(bucketKey) || []).filter(ts => ts > cutoff.getTime());
    if (history.length >= max) {
      return res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many attempts. Please wait a minute and try again.'
        }
      });
    }
    history.push(nowMs);
    memoryBuckets.set(bucketKey, history);
    next();
  };

  limiter.reset = async () => {
    memoryBuckets.clear();
    if (mongoose.connection.readyState === 1) {
      await RateLimitBucket.deleteMany({ key: new RegExp(`^${namespace}:`) }).catch(() => {});
    }
  };

  return limiter;
}

module.exports = { createRateLimiter };
