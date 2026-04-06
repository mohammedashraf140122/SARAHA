const Joi = require('joi');

const updateProfile = Joi.object({
  displayName: Joi.string().max(120).allow(''),
  bio: Joi.string().max(500).allow(''),
}).min(1);

module.exports = { updateProfile };
