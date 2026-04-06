const express = require('express');
const admin = require('../controllers/admin.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const authorize = require('../middlewares/authorize.middleware');

const router = express.Router();

router.use(authenticate);
router.use(authorize('admin'));

router.get('/users/:userId/visit-count', admin.getVisitCount);

module.exports = router;
