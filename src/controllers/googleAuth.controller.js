const passport = require('passport');
const catchAsync = require('../utils/catchAsync');
const { issueTokenPair } = require('../services/sessionTokens.service');
const { isGoogleAuthConfigured } = require('../config/passport.google');

function publicUser(u) {
  return {
    id: u._id,
    userName: u.userName,
    email: u.email,
    role: u.role,
    isEmailConfirmed: u.isEmailConfirmed,
    twoFactorEnabled: u.twoFactorEnabled,
  };
}

exports.googleStart = (req, res, next) => {
  if (!isGoogleAuthConfigured()) {
    return res.status(503).json({
      status: 'fail',
      message: 'Google login is not configured (set GOOGLE_CLIENT_* env vars).',
    });
  }
  return passport.authenticate('google', { scope: ['profile', 'email'], session: false })(
    req,
    res,
    next
  );
};

exports.googleCallback = (req, res, next) => {
  if (!isGoogleAuthConfigured()) {
    return res.status(503).json({ status: 'fail', message: 'Google login not configured.' });
  }
  passport.authenticate('google', { session: false }, (err, user) => {
    if (err || !user) {
      return res.status(401).json({ status: 'fail', message: 'Google authentication failed.' });
    }
    req.user = user;
    next();
  })(req, res, next);
};

exports.googleCallbackSuccess = catchAsync(async (req, res) => {
  const user = req.user;
  if (user.twoFactorEnabled) {
    return res.status(403).json({
      status: 'fail',
      message:
        'This account has two-step verification. Sign in with email and password, then complete 2FA.',
    });
  }

  const tokens = await issueTokenPair(user);

  res.json({
    status: 'success',
    data: {
      user: publicUser(user),
      ...tokens,
    },
  });
});
