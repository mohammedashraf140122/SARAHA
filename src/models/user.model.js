const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    userName: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 2,
      maxlength: 40,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
      select: false,
    },
    googleId: {
      type: String,
      sparse: true,
      unique: true,
    },
    isEmailConfirmed: {
      type: Boolean,
      default: false,
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },

    refreshTokenVersion: { type: Number, default: 0 },

    emailOtpHash: { type: String, select: false },
    emailOtpExpires: { type: Date, select: false },

    emailVerifyLinkTokenHash: { type: String, select: false },
    emailVerifyLinkExpires: { type: Date, select: false },

    failedLoginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date, default: null },

    twoFactorEnabled: { type: Boolean, default: false },
    twoFactorSetupOtpHash: { type: String, select: false },
    twoFactorSetupOtpExpires: { type: Date, select: false },

    loginOtpHash: { type: String, select: false },
    loginOtpExpires: { type: Date, select: false },

    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },

    profileImagePath: { type: String, default: null },
    coverImagePaths: { type: [String], default: [] },
    galleryImagePaths: { type: [String], default: [] },

    displayName: { type: String, trim: true, default: '' },
    bio: { type: String, trim: true, maxlength: 500, default: '' },

    profileVisitCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

module.exports = mongoose.model('User', userSchema);
