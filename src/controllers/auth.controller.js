const bcrypt = require('bcryptjs');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/AppError');
const User = require('../models/user.model');
const {
  hashOtp,
  verifyOtp,
  generateNumericOtp,
  generateResetToken,
} = require('../utils/cryptoOtp');
const { signAccessToken, verifyRefreshToken } = require('../services/token.service');
const { validateRefreshJti, revokeRefreshJti } = require('../services/redis.service');
const { issueTokenPair } = require('../services/sessionTokens.service');
const {
  sendVerificationEmail,
  sendLoginOtpEmail,
  sendTwoFactorSetupEmail,
  sendPasswordResetEmail,
} = require('../services/email.service');
const { rateLimitAllowOnce } = require('../services/redis.service');

const EMAIL_OTP_MS = 5 * 60 * 1000;
const EMAIL_VERIFY_LINK_MS = () =>
  Number(process.env.EMAIL_VERIFY_LINK_HOURS || 24) * 60 * 60 * 1000;
const RESEND_VERIFY_COOLDOWN_SEC = () =>
  Number(process.env.RESEND_VERIFY_COOLDOWN_SEC || 60);
const LOGIN_OTP_MS = () =>
  Number(process.env.LOGIN_OTP_EXPIRES_MIN || 10) * 60 * 1000;
const SETUP_2FA_MS = () =>
  Number(process.env.TWOFA_SETUP_OTP_EXPIRES_MIN || 10) * 60 * 1000;
const RESET_MS = () =>
  Number(process.env.PASSWORD_RESET_EXPIRES_MIN || 60) * 60 * 1000;

function publicUser(u) {
  return {
    id: u._id,
    userName: u.userName,
    email: u.email,
    role: u.role,
    isEmailConfirmed: u.isEmailConfirmed,
    twoFactorEnabled: u.twoFactorEnabled,
    displayName: u.displayName,
    bio: u.bio,
    profileImagePath: u.profileImagePath,
    coverImagePaths: u.coverImagePaths,
  };
}

function buildVerifyEmailLink(email, linkToken) {
  const base = (process.env.APP_BASE_URL || 'http://localhost:5000').replace(/\/$/, '');
  return `${base}/api/auth/verify-email-link?email=${encodeURIComponent(
    email
  )}&token=${encodeURIComponent(linkToken)}`;
}

async function finalizeEmailVerification(user, res) {
  user.isEmailConfirmed = true;
  user.emailOtpHash = undefined;
  user.emailOtpExpires = undefined;
  user.emailVerifyLinkTokenHash = undefined;
  user.emailVerifyLinkExpires = undefined;
  await user.save();
  const tokens = await issueTokenPair(user);
  res.json({
    status: 'success',
    message: 'Email verified.',
    data: {
      user: publicUser(user),
      ...tokens,
    },
  });
}

exports.register = catchAsync(async (req, res) => {
  const { userName, email, password } = req.body;

  const exists = await User.findOne({ $or: [{ email }, { userName }] });
  if (exists) {
    throw new AppError('Email or userName already in use', 409);
  }

  const otp = generateNumericOtp(6);
  const emailOtpHash = hashOtp(otp);
  const emailOtpExpires = new Date(Date.now() + EMAIL_OTP_MS);
  const linkToken = generateResetToken();
  const emailVerifyLinkTokenHash = await bcrypt.hash(linkToken, 12);
  const emailVerifyLinkExpires = new Date(Date.now() + EMAIL_VERIFY_LINK_MS());

  await User.create({
    userName,
    email,
    password,
    isEmailConfirmed: false,
    emailOtpHash,
    emailOtpExpires,
    emailVerifyLinkTokenHash,
    emailVerifyLinkExpires,
  });

  const verifyUrl = buildVerifyEmailLink(email, linkToken);
  await sendVerificationEmail(email, otp, verifyUrl);

  res.status(201).json({
    status: 'success',
    message:
      'Account created. Check your email for a 6-digit code (5 minutes) and/or a one-time verification link.',
  });
});

exports.verifyEmail = catchAsync(async (req, res) => {
  const { email, otp } = req.body;

  const user = await User.findOne({ email }).select('+emailOtpHash +emailOtpExpires');

  if (!user) {
    throw new AppError('Invalid email or code', 400);
  }
  if (user.isEmailConfirmed) {
    throw new AppError('Email already verified', 400);
  }
  if (!user.emailOtpExpires || user.emailOtpExpires < new Date()) {
    throw new AppError('Code expired. Request a new signup or resend flow.', 400);
  }
  if (!verifyOtp(otp, user.emailOtpHash)) {
    throw new AppError('Invalid email or code', 400);
  }

  await finalizeEmailVerification(user, res);
});

exports.verifyEmailLink = catchAsync(async (req, res) => {
  const email = req.query.email;
  const token = req.query.token;
  if (!email || !token) {
    throw new AppError('email and token query params are required', 400);
  }

  const user = await User.findOne({ email }).select(
    '+emailVerifyLinkTokenHash +emailVerifyLinkExpires'
  );

  if (!user) {
    throw new AppError('Invalid or expired verification link', 400);
  }
  if (user.isEmailConfirmed) {
    throw new AppError('Email already verified', 400);
  }
  if (!user.emailVerifyLinkExpires || user.emailVerifyLinkExpires < new Date()) {
    throw new AppError('Verification link expired. Use resend or OTP if still valid.', 400);
  }
  if (!user.emailVerifyLinkTokenHash) {
    throw new AppError('Invalid or expired verification link', 400);
  }

  const match = await bcrypt.compare(String(token), user.emailVerifyLinkTokenHash);
  if (!match) {
    throw new AppError('Invalid or expired verification link', 400);
  }

  await finalizeEmailVerification(user, res);
});

exports.resendVerification = catchAsync(async (req, res) => {
  const { email } = req.body;
  const cooldown = RESEND_VERIFY_COOLDOWN_SEC();
  const allowed = await rateLimitAllowOnce(
    `resend-verify:${email.toLowerCase()}`,
    cooldown
  );
  if (!allowed) {
    throw new AppError(`Please wait ${cooldown} seconds before resending.`, 429);
  }

  const user = await User.findOne({ email }).select(
    '+emailOtpHash +emailOtpExpires +emailVerifyLinkTokenHash +emailVerifyLinkExpires'
  );

  if (!user || user.isEmailConfirmed) {
    return res.json({
      status: 'success',
      message: 'If the account exists and is unverified, a new code and link were sent.',
    });
  }

  const otp = generateNumericOtp(6);
  user.emailOtpHash = hashOtp(otp);
  user.emailOtpExpires = new Date(Date.now() + EMAIL_OTP_MS);
  const linkToken = generateResetToken();
  user.emailVerifyLinkTokenHash = await bcrypt.hash(linkToken, 12);
  user.emailVerifyLinkExpires = new Date(Date.now() + EMAIL_VERIFY_LINK_MS());
  await user.save({ validateBeforeSave: false });

  const verifyUrl = buildVerifyEmailLink(email, linkToken);
  await sendVerificationEmail(email, otp, verifyUrl);

  res.json({
    status: 'success',
    message: 'If the account exists and is unverified, a new code and link were sent.',
  });
});

exports.login = catchAsync(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select(
    '+password +loginOtpHash +loginOtpExpires +twoFactorSetupOtpHash +twoFactorSetupOtpExpires'
  );

  if (!user) {
    throw new AppError('Invalid email or password', 401);
  }

  if (user.lockUntil && user.lockUntil > new Date()) {
    const secs = Math.ceil((user.lockUntil - new Date()) / 1000);
    throw new AppError(
      `Account temporarily locked. Try again in ${secs} seconds.`,
      423
    );
  }

  const ok = await user.comparePassword(password);
  if (!ok) {
    user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
    if (user.failedLoginAttempts >= 5) {
      user.lockUntil = new Date(Date.now() + 5 * 60 * 1000);
      user.failedLoginAttempts = 0;
    }
    await user.save();
    throw new AppError('Invalid email or password', 401);
  }

  user.failedLoginAttempts = 0;
  user.lockUntil = null;

  if (!user.isEmailConfirmed) {
    await user.save();
    throw new AppError('Confirm your email before logging in.', 403);
  }

  if (user.twoFactorEnabled) {
    const otp = generateNumericOtp(6);
    user.loginOtpHash = hashOtp(otp);
    user.loginOtpExpires = new Date(Date.now() + LOGIN_OTP_MS());
    await user.save();
    await sendLoginOtpEmail(user.email, otp);
    return res.json({
      status: 'success',
      requiresTwoFactor: true,
      message: 'Enter the code sent to your email to finish login.',
    });
  }

  await user.save();

  const tokens = await issueTokenPair(user);
  res.json({
    status: 'success',
    data: {
      user: publicUser(user),
      ...tokens,
    },
  });
});

exports.loginVerify2fa = catchAsync(async (req, res) => {
  const { email, otp } = req.body;

  const user = await User.findOne({ email }).select('+loginOtpHash +loginOtpExpires');

  if (!user || !user.twoFactorEnabled) {
    throw new AppError('Two-step verification not required for this account.', 400);
  }

  if (!user.loginOtpExpires || user.loginOtpExpires < new Date()) {
    throw new AppError('Login code expired. Log in again.', 400);
  }
  if (!verifyOtp(otp, user.loginOtpHash)) {
    throw new AppError('Invalid login code', 400);
  }

  user.loginOtpHash = undefined;
  user.loginOtpExpires = undefined;
  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  await user.save();

  const tokens = await issueTokenPair(user);
  res.json({
    status: 'success',
    data: {
      user: publicUser(user),
      ...tokens,
    },
  });
});

exports.refresh = catchAsync(async (req, res) => {
  const { refreshToken } = req.body;
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new AppError('Invalid refresh token', 401);
  }
  if (payload.typ !== 'refresh' || !payload.sub) {
    throw new AppError('Invalid refresh token', 401);
  }
  if (payload.jti == null || payload.tv == null) {
    throw new AppError('Session expired. Please sign in again.', 401);
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    throw new AppError('User no longer exists', 401);
  }
  if ((user.refreshTokenVersion ?? 0) !== payload.tv) {
    throw new AppError('Session revoked. Please sign in again.', 401);
  }

  const sessionOk = await validateRefreshJti(user._id.toString(), payload.jti);
  if (!sessionOk) {
    throw new AppError('Session revoked. Please sign in again.', 401);
  }

  const accessToken = signAccessToken(user._id.toString());
  res.json({
    status: 'success',
    data: { accessToken },
  });
});

exports.revokeRefresh = catchAsync(async (req, res) => {
  const { refreshToken } = req.body;
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new AppError('Invalid refresh token', 400);
  }
  if (payload.typ !== 'refresh' || !payload.sub || payload.jti == null) {
    throw new AppError('Invalid refresh token', 400);
  }
  await revokeRefreshJti(payload.jti);
  res.json({ status: 'success', message: 'Refresh token revoked (this device/session).' });
});

exports.logoutAll = catchAsync(async (req, res) => {
  const user = await User.findById(req.user._id);
  user.refreshTokenVersion = (user.refreshTokenVersion ?? 0) + 1;
  await user.save();
  res.json({ status: 'success', message: 'Signed out from all devices.' });
});

exports.forgotPassword = catchAsync(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email });
  if (!user) {
    return res.json({
      status: 'success',
      message: 'If an account exists, a reset link has been sent.',
    });
  }

  const rawToken = generateResetToken();
  user.passwordResetTokenHash = await bcrypt.hash(rawToken, 12);
  user.passwordResetExpires = new Date(Date.now() + RESET_MS());
  await user.save({ validateBeforeSave: false });

  const base = (process.env.APP_BASE_URL || 'http://localhost:5000').replace(/\/$/, '');
  const resetUrl = `${base}/api/auth/reset-password?email=${encodeURIComponent(
    email
  )}&token=${encodeURIComponent(rawToken)}`;

  await sendPasswordResetEmail(user.email, resetUrl);

  res.json({
    status: 'success',
    message: 'If an account exists, a reset link has been sent.',
  });
});

exports.resetPassword = catchAsync(async (req, res) => {
  const { email, token, newPassword } = req.body;

  const user = await User.findOne({ email }).select(
    '+password +passwordResetTokenHash +passwordResetExpires'
  );

  if (!user || !user.passwordResetTokenHash || !user.passwordResetExpires) {
    throw new AppError('Invalid or expired reset link', 400);
  }
  if (user.passwordResetExpires < new Date()) {
    throw new AppError('Reset link expired', 400);
  }

  const match = await bcrypt.compare(token, user.passwordResetTokenHash);
  if (!match) {
    throw new AppError('Invalid or expired reset link', 400);
  }

  user.password = newPassword;
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpires = undefined;
  await user.save();

  res.json({
    status: 'success',
    message: 'Password updated. You can log in with your new password.',
  });
});

exports.getResetPasswordInfo = catchAsync(async (req, res) => {
  const email = req.query.email;
  const token = req.query.token;
  if (!email || !token) {
    throw new AppError('email and token query params are required', 400);
  }
  res.type('html').send(
    `<!DOCTYPE html><html><body style="font-family:sans-serif;max-width:560px;margin:2rem auto">
    <h1>Reset password</h1>
    <p>Use Postman or your client to POST <code>/api/auth/reset-password</code> with JSON body:</p>
    <pre style="background:#f4f4f4;padding:1rem;">{
  "email": ${JSON.stringify(String(email))},
  "token": ${JSON.stringify(String(token).slice(0, 8) + '...')},
  "newPassword": "your-new-password",
  "confirmPassword": "your-new-password"
}</pre>
    <p>Copy the full <strong>token</strong> from your email URL into the JSON (not the shortened preview above).</p>
    </body></html>`
  );
});

exports.updatePassword = catchAsync(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');
  const ok = await user.comparePassword(currentPassword);
  if (!ok) {
    throw new AppError('Current password is incorrect', 400);
  }
  user.password = newPassword;
  await user.save();
  res.json({ status: 'success', message: 'Password updated.' });
});

exports.requestTwoFactorEnable = catchAsync(async (req, res) => {
  if (req.user.twoFactorEnabled) {
    throw new AppError('Two-step verification is already enabled', 400);
  }
  const otp = generateNumericOtp(6);
  const user = await User.findById(req.user._id).select(
    '+twoFactorSetupOtpHash +twoFactorSetupOtpExpires'
  );
  user.twoFactorSetupOtpHash = hashOtp(otp);
  user.twoFactorSetupOtpExpires = new Date(Date.now() + SETUP_2FA_MS());
  await user.save();
  await sendTwoFactorSetupEmail(user.email, otp);
  res.json({
    status: 'success',
    message: 'Verification code sent to your email.',
  });
});

exports.confirmTwoFactorEnable = catchAsync(async (req, res) => {
  const { otp } = req.body;
  const user = await User.findById(req.user._id).select(
    '+twoFactorSetupOtpHash +twoFactorSetupOtpExpires'
  );
  if (user.twoFactorEnabled) {
    throw new AppError('Two-step verification is already enabled', 400);
  }
  if (!user.twoFactorSetupOtpExpires || user.twoFactorSetupOtpExpires < new Date()) {
    throw new AppError('Code expired. Request a new code.', 400);
  }
  if (!verifyOtp(otp, user.twoFactorSetupOtpHash)) {
    throw new AppError('Invalid code', 400);
  }
  user.twoFactorEnabled = true;
  user.twoFactorSetupOtpHash = undefined;
  user.twoFactorSetupOtpExpires = undefined;
  await user.save();
  res.json({ status: 'success', message: 'Two-step verification enabled.' });
});
