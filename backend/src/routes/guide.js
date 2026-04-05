const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { downloadGuidePdf } = require('../controllers/guide.controller');

// All roles can download the guide — just needs to be authenticated
router.get('/pdf', authenticate, downloadGuidePdf);

module.exports = router;
