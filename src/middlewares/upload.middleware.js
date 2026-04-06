const path = require('path');
const fs = require('fs');
const multer = require('multer');
const AppError = require('../utils/AppError');

const uploadsRoot = path.join(__dirname, '..', '..', 'uploads');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

const profileStorage = multer.diskStorage({
  destination(req, file, cb) {
    const dir = path.join(uploadsRoot, 'profiles');
    ensureDir(dir);
    cb(null, dir);
  },
  filename(req, file, cb) {
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `${req.user.id}-${Date.now()}${ext}`);
  },
});

const coverStorage = multer.diskStorage({
  destination(req, file, cb) {
    const dir = path.join(uploadsRoot, 'covers');
    ensureDir(dir);
    cb(null, dir);
  },
  filename(req, file, cb) {
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `${req.user.id}-${Date.now()}-${Math.random().toString(16).slice(2)}${ext}`);
  },
});

function imageFileFilter(req, file, cb) {
  const allowed = /jpeg|jpg|png|gif|webp/i;
  const ext = path.extname(file.originalname).slice(1);
  const mimeOk = file.mimetype && file.mimetype.startsWith('image/');
  if (mimeOk && allowed.test(ext)) {
    return cb(null, true);
  }
  cb(new AppError('Only image files are allowed', 400));
}

const uploadProfileImage = multer({
  storage: profileStorage,
  fileFilter: imageFileFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
}).single('profileImage');

const uploadCoverImages = multer({
  storage: coverStorage,
  fileFilter: imageFileFilter,
  limits: { fileSize: 5 * 1024 * 1024, files: 2 },
}).array('covers', 2);

module.exports = {
  uploadProfileImage,
  uploadCoverImages,
  uploadsRoot,
};
