const express = require('express');
const auth = require('../controllers/auth.controller');
const googleAuth = require('../controllers/googleAuth.controller');
const validate = require('../middlewares/validate.middleware');
const { authenticate } = require('../middlewares/auth.middleware');
const v = require('../validators/auth.validator');

const router = express.Router();

router.get('/reset-password', auth.getResetPasswordInfo);

router.post('/register', validate(v.register), auth.register);
router.get('/verify-email-link', auth.verifyEmailLink);
router.post('/verify-email', validate(v.verifyEmail), auth.verifyEmail);
router.post('/resend-verification', validate(v.resendVerification), auth.resendVerification);
router.post('/login', validate(v.login), auth.login);
router.post('/login/verify-2fa', validate(v.loginVerify2fa), auth.loginVerify2fa);
router.post('/refresh-token', validate(v.refresh), auth.refresh);
router.post('/revoke-refresh', validate(v.refresh), auth.revokeRefresh);
router.post('/logout-all', authenticate, auth.logoutAll);
router.post('/forgot-password', validate(v.forgotPassword), auth.forgotPassword);
router.post('/reset-password', validate(v.resetPassword), auth.resetPassword);

router.patch('/password', authenticate, validate(v.updatePassword), auth.updatePassword);

router.post(
  '/2fa/request-enable',
  authenticate,
  auth.requestTwoFactorEnable
);
router.post(
  '/2fa/confirm-enable',
  authenticate,
  validate(v.twoFaConfirm),
  auth.confirmTwoFactorEnable
);

router.get('/google', googleAuth.googleStart);
router.get('/google/callback', googleAuth.googleCallback, googleAuth.googleCallbackSuccess);

module.exports = router;
