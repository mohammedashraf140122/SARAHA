const crypto = require('crypto');

function getPepper() {
  return process.env.OTP_PEPPER || 'dev-pepper-change-in-env';
}

function hashOtp(otp) {
  return crypto.createHmac('sha256', getPepper()).update(String(otp).trim()).digest('hex');
}

function verifyOtp(plain, hash) {
  if (!plain || !hash) return false;
  const candidate = hashOtp(plain);
  try {
    return crypto.timingSafeEqual(Buffer.from(candidate, 'hex'), Buffer.from(hash, 'hex'));
  } catch {
    return false;
  }
}

function generateNumericOtp(length = 6) {
  const n = 10 ** length;
  const code = crypto.randomInt(0, n).toString().padStart(length, '0');
  return code;
}

function generateResetToken() {
  return crypto.randomBytes(32).toString('hex');
}

module.exports = {
  hashOtp,
  verifyOtp,
  generateNumericOtp,
  generateResetToken,
};
