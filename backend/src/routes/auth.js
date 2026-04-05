const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { validate, loginValidation } = require('../middleware/validate');
const { login, logout, me } = require('../controllers/auth.controller');

router.post('/login', validate(loginValidation), login);
router.post('/logout', authenticate, logout);
router.get('/me', authenticate, me);

module.exports = router;
