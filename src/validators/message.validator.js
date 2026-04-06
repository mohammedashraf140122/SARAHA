const Joi = require('joi');

const createMessage = Joi.object({
  receiverUserName: Joi.string().min(2).max(40),
  receiverId: Joi.string().hex().length(24),
  content: Joi.string().min(1).max(5000).required(),
})
  .xor('receiverUserName', 'receiverId')
  .messages({
    'object.missing': 'Provide either receiverUserName or receiverId',
    'object.xor': 'Provide only one of receiverUserName or receiverId',
  });

module.exports = { createMessage };
