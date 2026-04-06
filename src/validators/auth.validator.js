const Joi = require('joi');

const register = Joi.object({
  userName: Joi.string().min(2).max(40).required(),
  email: Joi.string().email().required(),
  password: Joi.string().min(6).required(),
  confirmPassword: Joi.string().valid(Joi.ref('password')).required().messages({
    'any.only': 'confirmPassword must match password',
  }),
});

const verifyEmail = Joi.object({
  email: Joi.string().email().required(),
  otp: Joi.string().length(6).pattern(/^\d+$/).required(),
});

const login = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
});

const loginVerify2fa = Joi.object({
  email: Joi.string().email().required(),
  otp: Joi.string().length(6).pattern(/^\d+$/).required(),
});

const refresh = Joi.object({
  refreshToken: Joi.string().required(),
});

const forgotPassword = Joi.object({
  email: Joi.string().email().required(),
});

const resetPassword = Joi.object({
  email: Joi.string().email().required(),
  token: Joi.string().min(10).required(),
  newPassword: Joi.string().min(6).required(),
  confirmPassword: Joi.string().valid(Joi.ref('newPassword')).required(),
});

const updatePassword = Joi.object({
  currentPassword: Joi.string().required(),
  newPassword: Joi.string().min(6).required(),
  confirmPassword: Joi.string().valid(Joi.ref('newPassword')).required(),
});

const twoFaConfirm = Joi.object({
  otp: Joi.string().length(6).pattern(/^\d+$/).required(),
});

const resendVerification = Joi.object({
  email: Joi.string().email().required(),
});

module.exports = {
  register,
  verifyEmail,
  login,
  loginVerify2fa,
  refresh,
  forgotPassword,
  resetPassword,
  updatePassword,
  twoFaConfirm,
  resendVerification,
};
