const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middleware/auth');
const { validate, createUserValidation, updateUserValidation } = require('../middleware/validate');
const {
  getUsers,
  createUser,
  updateUser,
  deleteUser,
  toggleStatus,
  toggleArchiveEdit
} = require('../controllers/users.controller');

router.use(authenticate);

router.get('/', requireRole('super_admin', 'controller_admin'), getUsers);
router.post('/', requireRole('super_admin'), validate(createUserValidation), createUser);
router.put('/:id', requireRole('super_admin'), validate(updateUserValidation), updateUser);
router.delete('/:id', requireRole('super_admin'), deleteUser);
router.put('/:id/toggle-status', requireRole('super_admin'), toggleStatus);
router.put('/:id/toggle-archive-edit', requireRole('super_admin'), toggleArchiveEdit);

module.exports = router;
