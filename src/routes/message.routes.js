const express = require('express');
const message = require('../controllers/message.controller');
const validate = require('../middlewares/validate.middleware');
const { authenticate } = require('../middlewares/auth.middleware');
const v = require('../validators/message.validator');

const router = express.Router();

router.post('/', validate(v.createMessage), message.sendMessage);

router.use(authenticate);
router.get('/', message.listMessages);
router.get('/:id', message.getMessage);

module.exports = router;
