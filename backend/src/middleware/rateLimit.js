function extractIpKey(req) {
  return `ip:${req.ip || req.socket?.remoteAddress || 'unknown'}`;
}

export function createRateLimiter({
  windowMs = 60000,
  maxRequests = 15,
  keyFn = extractIpKey,
  requireUser = false,
  limitMessage = 'Rate limit exceeded.',
} = {}) {
  const buckets = new Map();

  return function rateLimiter(req, res, next) {
    if (requireUser && !req.user?.id) {
      return res.status(401).json({
        error: 'AuthenticationError',
        message: 'Authentication is required.',
      });
    }

    const key = keyFn(req);
    const now = Date.now();
    const cutoff = now - windowMs;
    const timestamps = buckets.get(key) || [];
    const recent = timestamps.filter((ts) => ts > cutoff);

    if (recent.length >= maxRequests) {
      const oldestInWindow = recent[0];
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((oldestInWindow + windowMs - now) / 1000)
      );

      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', '0');

      return res.status(429).json({
        error: 'RateLimitError',
        message: `${limitMessage} Try again in ${retryAfterSeconds}s.`,
      });
    }

    recent.push(now);
    buckets.set(key, recent);

    if (buckets.size > 1000) {
      for (const [bucketKey, list] of buckets.entries()) {
        if (!list.some((ts) => ts > cutoff)) {
          buckets.delete(bucketKey);
        }
      }
    }

    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(maxRequests - recent.length));
    return next();
  };
}

export function createPerUserRateLimiter({
  windowMs = 60000,
  maxRequests = 15,
  limitMessage = 'Execution rate limit exceeded.',
} = {}) {
  return createRateLimiter({
    windowMs,
    maxRequests,
    requireUser: true,
    limitMessage,
    keyFn: (req) => `user:${req.user.id}`,
  });
}

export function createIpRateLimiter({
  windowMs = 60000,
  maxRequests = 15,
  limitMessage = 'Too many requests from this IP.',
} = {}) {
  return createRateLimiter({
    windowMs,
    maxRequests,
    limitMessage,
    keyFn: extractIpKey,
  });
}

export function createUserOrIpRateLimiter({
  windowMs = 60000,
  maxRequests = 20,
  limitMessage = 'AI request rate limit exceeded.',
} = {}) {
  return createRateLimiter({
    windowMs,
    maxRequests,
    limitMessage,
    keyFn: (req) =>
      req.user?.id ? `user:${req.user.id}` : extractIpKey(req),
  });
}
