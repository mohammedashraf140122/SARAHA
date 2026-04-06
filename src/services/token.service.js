const jwt = require('jsonwebtoken');

function refreshTtlSeconds() {
  const v = process.env.JWT_REFRESH_EXPIRES || '7d';
  const m = String(v).match(/^(\d+)([smhd])$/i);
  if (!m) return 7 * 24 * 60 * 60;
  const n = Number(m[1]);
  const u = m[2].toLowerCase();
  if (u === 's') return n;
  if (u === 'm') return n * 60;
  if (u === 'h') return n * 3600;
  if (u === 'd') return n * 86400;
  return 7 * 24 * 60 * 60;
}

function signAccessToken(userId) {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (!secret) throw new Error('JWT_ACCESS_SECRET is not set');
  const expiresIn = process.env.JWT_ACCESS_EXPIRES || '15m';
  return jwt.sign({ sub: userId, typ: 'access' }, secret, { expiresIn });
}

function signRefreshToken(userId, tokenVersion, jti) {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret) throw new Error('JWT_REFRESH_SECRET is not set');
  const expiresIn = process.env.JWT_REFRESH_EXPIRES || '7d';
  return jwt.sign(
    { sub: userId, typ: 'refresh', tv: tokenVersion, jti },
    secret,
    { expiresIn }
  );
}

function verifyAccessToken(token) {
  return jwt.verify(token, process.env.JWT_ACCESS_SECRET);
}

function verifyRefreshToken(token) {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET);
}

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  refreshTtlSeconds,
};
