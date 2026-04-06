const express = require('express');
const validate = require('../middlewares/validate.middleware');
const demo = require('../controllers/demoCrypto.controller');
const Joi = require('joi');

const router = express.Router();

const decryptBody = Joi.object({
  ciphertextBase64: Joi.string().required(),
});

router.get('/asymmetric/public-key', demo.getPublicKey);
router.post('/asymmetric/decrypt', validate(decryptBody), demo.decryptDemo);

module.exports = router;
