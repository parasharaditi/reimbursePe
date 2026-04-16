const { getRedisClient } = require('../config/redis');
const { CACHE_TTL, RATE_LIMIT } = require('../config/constants');
const { createError } = require('./errorHandler');

/**
 * Redis-backed sliding-window rate limiter for claim submission.
 * Allows at most RATE_LIMIT.SUBMIT_MAX requests per CACHE_TTL.RATE_LIMIT seconds.
 */
const submitRateLimiter = async (req, res, next) => {
  const redis = getRedisClient();
  const userId = req.user?._id?.toString();
  if (!userId) return next(createError(401, 'Not authenticated', 'UNAUTHORIZED'));

  const key = `ratelimit:submit:${userId}`;

  try {
    const current = await redis.incr(key);
    if (current === 1) {
      await redis.expire(key, CACHE_TTL.RATE_LIMIT);
    }
    if (current > RATE_LIMIT.SUBMIT_MAX) {
      const ttl = await redis.ttl(key);
      res.set('Retry-After', String(ttl));
      return next(
        createError(429, 'Too many submissions. Please wait.', 'RATE_LIMITED'),
      );
    }
    next();
  } catch (err) {
    // Fail open — don't block user if Redis is down
    next();
  }
};

module.exports = { submitRateLimiter };
