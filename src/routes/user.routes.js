const express = require('express');
const user = require('../controllers/user.controller');
const validate = require('../middlewares/validate.middleware');
const { authenticate } = require('../middlewares/auth.middleware');
const { uploadProfileImage, uploadCoverImages } = require('../middlewares/upload.middleware');
const v = require('../validators/user.validator');
const AppError = require('../utils/AppError');

const router = express.Router();

function handleUpload(mw) {
  return (req, res, next) => {
    mw(req, res, (err) => {
      if (err) {
        const message = err.message || 'Upload failed';
        return next(err.code === 'LIMIT_FILE_SIZE' ? new AppError('File too large', 400) : new AppError(message, 400));
      }
      next();
    });
  };
}

router.use(authenticate);

router.get('/me', user.getMe);
router.patch('/me', validate(v.updateProfile), user.updateMe);
router.delete('/me', user.deleteMe);

router.post(
  '/me/profile-picture',
  handleUpload(uploadProfileImage),
  user.uploadProfilePicture
);
router.delete('/me/profile-picture', user.removeProfilePicture);
router.post('/me/cover-pictures', handleUpload(uploadCoverImages), user.uploadCoverPictures);

module.exports = router;
