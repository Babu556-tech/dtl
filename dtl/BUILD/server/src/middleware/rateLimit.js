/**
 * In-memory rate limiting middleware for sensitive lookups (e.g. pickup code desk).
 */
function createRateLimiter({ windowMs = 60 * 1000, max = 12, keyGenerator } = {}) {
  const buckets = new Map();

  const limiter = (req, res, next) => {
    const now = Date.now();
    const key = keyGenerator ? keyGenerator(req) : (req.user?.id || req.ip || 'anon');
    const cutoff = now - windowMs;

    const history = (buckets.get(key) || []).filter(ts => ts > cutoff);
    if (history.length >= max) {
      return res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many lookup attempts. Please wait a minute and try again.'
        }
      });
    }

    history.push(now);
    buckets.set(key, history);
    next();
  };

  limiter.reset = () => buckets.clear();
  return limiter;
}

module.exports = { createRateLimiter };

