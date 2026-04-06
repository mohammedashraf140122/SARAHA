const rateLimit = require('express-rate-limit');

function skipHealth(req) {
  const p = req.path || '';
  return p === '/health' || p === '/api/health';
}

const globalApiLimiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
  max: Number(process.env.RATE_LIMIT_MAX || 300),
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipHealth,
  message: { status: 'error', message: 'Too many requests, please try again later.' },
});

const authStrictLimiter = rateLimit({
  windowMs: Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
  max: Number(process.env.AUTH_RATE_LIMIT_MAX || 60),
  standardHeaders: true,
  legacyHeaders: false,
  message: { status: 'error', message: 'Too many auth attempts, please try again later.' },
});

module.exports = { globalApiLimiter, authStrictLimiter };
