const crypto = require('crypto');
const { signAccessToken, signRefreshToken, refreshTtlSeconds } = require('./token.service');
const { registerRefreshJti } = require('./redis.service');

async function issueTokenPair(user) {
  const userId = user._id.toString();
  const tv = user.refreshTokenVersion ?? 0;
  const jti = crypto.randomUUID();
  await registerRefreshJti(userId, jti, refreshTtlSeconds());
  return {
    accessToken: signAccessToken(userId),
    refreshToken: signRefreshToken(userId, tv, jti),
  };
}

module.exports = { issueTokenPair };
