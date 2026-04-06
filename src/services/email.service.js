const nodemailer = require('nodemailer');

function createTransport() {
  const host = process.env.SMTP_HOST;
  if (!host) return null;
  return nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth:
      process.env.SMTP_USER && process.env.SMTP_PASS
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
  });
}

async function sendEmail({ to, subject, text, html }) {
  const transporter = createTransport();
  const from = process.env.EMAIL_FROM || 'Saraha <noreply@localhost>';

  if (!transporter) {
    // eslint-disable-next-line no-console
    console.log('[email:dev]', { to, subject, text: text || html });
    return { dev: true };
  }

  await transporter.sendMail({ from, to, subject, text, html });
  return { sent: true };
}

async function sendVerificationOtpEmail(to, otp) {
  return sendEmail({
    to,
    subject: 'Verify your Saraha account',
    text: `Your verification code is ${otp}. It expires in 5 minutes.`,
    html: `<p>Your verification code is <strong>${otp}</strong>.</p><p>It expires in 5 minutes.</p>`,
  });
}

/** OTP (5 min) + one-time email verification link (longer TTL). */
async function sendVerificationEmail(to, otp, verifyLinkUrl) {
  const linkHours = process.env.EMAIL_VERIFY_LINK_HOURS || '24';
  return sendEmail({
    to,
    subject: 'Verify your Saraha account',
    text: `Your verification code is ${otp} (expires in 5 minutes).\n\nOr open this one-time link (expires in ${linkHours} hours):\n${verifyLinkUrl}`,
    html: `<p>Your verification code is <strong>${otp}</strong> (expires in 5 minutes).</p>
<p>Or verify by opening this one-time link (expires in ${linkHours} hours):</p>
<p><a href="${verifyLinkUrl}">${verifyLinkUrl}</a></p>`,
  });
}

async function sendLoginOtpEmail(to, otp) {
  return sendEmail({
    to,
    subject: 'Your Saraha login code',
    text: `Your login code is ${otp}. It expires in ${process.env.LOGIN_OTP_EXPIRES_MIN || 10} minutes.`,
    html: `<p>Your login code is <strong>${otp}</strong>.</p>`,
  });
}

async function sendTwoFactorSetupEmail(to, otp) {
  return sendEmail({
    to,
    subject: 'Enable two-step verification',
    text: `Your code to enable 2FA is ${otp}.`,
    html: `<p>Your code to enable 2FA is <strong>${otp}</strong>.</p>`,
  });
}

async function sendPasswordResetEmail(to, resetUrl) {
  return sendEmail({
    to,
    subject: 'Reset your Saraha password',
    text: `Use this one-time link to reset your password (valid limited time):\n${resetUrl}`,
    html: `<p>Use this one-time link to reset your password:</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
  });
}

module.exports = {
  sendEmail,
  sendVerificationOtpEmail,
  sendVerificationEmail,
  sendLoginOtpEmail,
  sendTwoFactorSetupEmail,
  sendPasswordResetEmail,
};
