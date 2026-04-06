const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');
const User = require('../models/user.model');
const { verifyAccessToken } = require('../services/token.service');

const authenticate = catchAsync(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const [type, token] = header.split(' ');
  if (type !== 'Bearer' || !token) {
    throw new AppError('Authentication required', 401);
  }
  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    throw new AppError('Invalid or expired access token', 401);
  }
  if (payload.typ !== 'access' || !payload.sub) {
    throw new AppError('Invalid access token', 401);
  }
  const user = await User.findById(payload.sub);
  if (!user) {
    throw new AppError('User no longer exists', 401);
  }
  req.user = user;
  next();
});

module.exports = { authenticate };
