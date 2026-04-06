const mongoose = require('mongoose');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/AppError');
const User = require('../models/user.model');

exports.getVisitCount = catchAsync(async (req, res) => {
  const { userId } = req.params;
  if (!mongoose.isValidObjectId(userId)) {
    throw new AppError('Invalid userId', 400);
  }
  const user = await User.findById(userId).select('userName profileVisitCount');
  if (!user) {
    throw new AppError('User not found', 404);
  }
  res.json({
    status: 'success',
    data: {
      userId: user._id,
      userName: user.userName,
      profileVisitCount: user.profileVisitCount,
    },
  });
});
