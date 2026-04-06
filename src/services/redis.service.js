const Redis = require('ioredis');

let redis = null;
let redisDisabled = false;
const memoryExpiry = new Map();
const memoryRefreshJti = new Map();

const RF_JTI_PREFIX = 'rf:jti:';

function redisUrl() {
  return process.env.REDIS_URL && String(process.env.REDIS_URL).trim();
}

function getRedis() {
  const url = redisUrl();
  if (!url || redisDisabled) return null;
  if (!redis) {
    redis = new Redis(url, {
      maxRetriesPerRequest: 2,
      enableOfflineQueue: false,
    });
    redis.on('error', () => {});
  }
  return redis;
}

async function connectRedis() {
  const url = redisUrl();
  if (!url) {
    return false;
  }
  const r = getRedis();
  if (!r) return false;
  try {
    await r.ping();
    // eslint-disable-next-line no-console
    console.log('[redis] connected');
    return true;
  } catch {
    // eslint-disable-next-line no-console
    console.warn('[redis] unavailable; rate limiting uses in-memory fallback');
    redisDisabled = true;
    try {
      r.disconnect();
    } catch (_) {
      /* ignore */
    }
    redis = null;
    return false;
  }
}

async function rateLimitAllowOnce(key, ttlSeconds) {
  const r = getRedis();
  if (r && !redisDisabled) {
    try {
      const ok = await r.set(key, '1', 'EX', ttlSeconds, 'NX');
      return ok === 'OK';
    } catch {
      /* fall through to memory */
    }
  }
  const now = Date.now();
  const until = memoryExpiry.get(key);
  if (until && until > now) return false;
  memoryExpiry.set(key, now + ttlSeconds * 1000);
  return true;
}

function isRedisConfigured() {
  return Boolean(redisUrl());
}

async function registerRefreshJti(userId, jti, ttlSec) {
  const key = RF_JTI_PREFIX + jti;
  const r = getRedis();
  if (r && !redisDisabled) {
    try {
      await r.set(key, userId, 'EX', ttlSec);
      return;
    } catch {
      /* fall through */
    }
  }
  memoryRefreshJti.set(jti, { userId, exp: Date.now() + ttlSec * 1000 });
}

async function validateRefreshJti(userId, jti) {
  const key = RF_JTI_PREFIX + jti;
  const r = getRedis();
  if (r && !redisDisabled) {
    try {
      const v = await r.get(key);
      return v === userId;
    } catch {
      /* fall through */
    }
  }
  const rec = memoryRefreshJti.get(jti);
  if (!rec) return false;
  if (rec.exp < Date.now()) {
    memoryRefreshJti.delete(jti);
    return false;
  }
  return rec.userId === userId;
}

async function revokeRefreshJti(jti) {
  const key = RF_JTI_PREFIX + jti;
  const r = getRedis();
  if (r && !redisDisabled) {
    try {
      await r.del(key);
      return;
    } catch {
      /* fall through */
    }
  }
  memoryRefreshJti.delete(jti);
}

module.exports = {
  getRedis,
  connectRedis,
  rateLimitAllowOnce,
  isRedisConfigured,
  registerRefreshJti,
  validateRefreshJti,
  revokeRefreshJti,
};
