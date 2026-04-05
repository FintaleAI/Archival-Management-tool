const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middleware/auth');
const { validate, createDepartmentValidation, updateDepartmentValidation } = require('../middleware/validate');
const {
  getDepartments,
  getDepartment,
  createDepartment,
  updateDepartment,
  deleteDepartment
} = require('../controllers/departments.controller');

router.use(authenticate);

router.get('/', getDepartments);
router.get('/:id', getDepartment);
router.post('/', requireRole('super_admin', 'controller_admin'), validate(createDepartmentValidation), createDepartment);
router.put('/:id', requireRole('super_admin', 'controller_admin'), validate(updateDepartmentValidation), updateDepartment);
router.delete('/:id', requireRole('super_admin'), deleteDepartment);

module.exports = router;
