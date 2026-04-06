const mongoose = require('mongoose');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/AppError');
const User = require('../models/user.model');
const Message = require('../models/message.model');

exports.sendMessage = catchAsync(async (req, res) => {
  const { receiverUserName, receiverId, content } = req.body;

  let receiver;
  if (receiverId) {
    if (!mongoose.isValidObjectId(receiverId)) {
      throw new AppError('Invalid receiverId', 400);
    }
    receiver = await User.findById(receiverId);
  } else {
    receiver = await User.findOne({ userName: receiverUserName });
  }

  if (!receiver) {
    throw new AppError('Receiver not found', 404);
  }

  const message = await Message.create({
    receiver: receiver._id,
    content,
    isAnonymous: true,
  });

  res.status(201).json({
    status: 'success',
    data: {
      message: {
        id: message._id,
        receiver: message.receiver,
        content: message.content,
        createdAt: message.createdAt,
      },
    },
  });
});

exports.listMessages = catchAsync(async (req, res) => {
  const messages = await Message.find({ receiver: req.user._id })
    .sort({ createdAt: -1 })
    .lean();

  res.json({
    status: 'success',
    results: messages.length,
    data: { messages },
  });
});

exports.getMessage = catchAsync(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError('Invalid message id', 400);
  }
  const message = await Message.findOne({
    _id: id,
    receiver: req.user._id,
  });
  if (!message) {
    throw new AppError('Message not found', 404);
  }
  res.json({ status: 'success', data: { message } });
});
