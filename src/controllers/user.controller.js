const path = require('path');
const fs = require('fs');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/AppError');
const User = require('../models/user.model');
const Message = require('../models/message.model');
const { uploadsRoot } = require('../middlewares/upload.middleware');

function toPublicProfile(user) {
  return {
    id: user._id,
    userName: user.userName,
    displayName: user.displayName,
    bio: user.bio,
    profileImagePath: user.profileImagePath,
    coverImagePaths: user.coverImagePaths,
  };
}

function safeUnlink(relativePath) {
  if (!relativePath || typeof relativePath !== 'string') return;
  const normRel = relativePath.replace(/\\/g, '/');
  if (!normRel.startsWith('uploads/')) return;
  const projectRoot = path.join(uploadsRoot, '..');
  const abs = path.resolve(projectRoot, normRel);
  const uploadsResolved = path.resolve(uploadsRoot);
  if (!abs.startsWith(uploadsResolved)) return;
  fs.promises.unlink(abs).catch(() => {});
}

exports.getMe = catchAsync(async (req, res) => {
  const user = await User.findById(req.user._id);
  res.json({
    status: 'success',
    data: {
      user: {
        id: user._id,
        userName: user.userName,
        email: user.email,
        role: user.role,
        isEmailConfirmed: user.isEmailConfirmed,
        twoFactorEnabled: user.twoFactorEnabled,
        displayName: user.displayName,
        bio: user.bio,
        profileImagePath: user.profileImagePath,
        coverImagePaths: user.coverImagePaths,
        galleryImagePaths: user.galleryImagePaths,
      },
    },
  });
});

exports.updateMe = catchAsync(async (req, res) => {
  const { displayName, bio } = req.body;
  const user = await User.findById(req.user._id);
  if (displayName !== undefined) user.displayName = displayName;
  if (bio !== undefined) user.bio = bio;
  await user.save();
  res.json({ status: 'success', data: { user: toPublicProfile(user) } });
});

exports.deleteMe = catchAsync(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (user.profileImagePath) await safeUnlink(user.profileImagePath);
  for (const p of user.coverImagePaths || []) await safeUnlink(p);
  for (const p of user.galleryImagePaths || []) await safeUnlink(p);
  await Message.deleteMany({ receiver: user._id });
  await user.deleteOne();
  res.status(204).send();
});

exports.getPublicProfile = catchAsync(async (req, res) => {
  const { userName } = req.params;
  const viewerId = req.user?._id?.toString();

  const user = await User.findOne({ userName });
  if (!user) {
    throw new AppError('User not found', 404);
  }

  if (!viewerId || viewerId !== user._id.toString()) {
    await User.updateOne({ _id: user._id }, { $inc: { profileVisitCount: 1 } });
    user.profileVisitCount = (user.profileVisitCount || 0) + 1;
  }

  res.json({
    status: 'success',
    data: { profile: toPublicProfile(user) },
  });
});

exports.uploadProfilePicture = catchAsync(async (req, res) => {
  if (!req.file) {
    throw new AppError('profileImage file is required', 400);
  }
  const relative = path.join('uploads', 'profiles', req.file.filename).replace(/\\/g, '/');
  const user = await User.findById(req.user._id);

  if (user.profileImagePath) {
    user.galleryImagePaths = user.galleryImagePaths || [];
    user.galleryImagePaths.push(user.profileImagePath);
  }
  user.profileImagePath = relative;
  await user.save();

  res.json({
    status: 'success',
    data: { profileImagePath: user.profileImagePath, galleryImagePaths: user.galleryImagePaths },
  });
});

exports.removeProfilePicture = catchAsync(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user.profileImagePath) {
    throw new AppError('No profile image to remove', 400);
  }
  await safeUnlink(user.profileImagePath);
  user.profileImagePath = null;
  await user.save();
  res.json({ status: 'success', message: 'Profile image removed.' });
});

exports.uploadCoverPictures = catchAsync(async (req, res) => {
  const files = req.files || [];
  const user = await User.findById(req.user._id);
  const existing = (user.coverImagePaths || []).length;
  if (existing + files.length !== 2) {
    for (const f of files) {
      const rel = path.join('uploads', 'covers', f.filename).replace(/\\/g, '/');
      await safeUnlink(rel);
    }
    throw new AppError(
      `Cover images must total exactly 2. Existing: ${existing}, uploaded: ${files.length}.`,
      400
    );
  }

  const newPaths = files.map((f) =>
    path.join('uploads', 'covers', f.filename).replace(/\\/g, '/')
  );
  user.coverImagePaths = [...(user.coverImagePaths || []), ...newPaths];
  await user.save();

  res.json({
    status: 'success',
    data: { coverImagePaths: user.coverImagePaths },
  });
});
