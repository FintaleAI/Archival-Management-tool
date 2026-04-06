const { body, param, validationResult } = require('express-validator');
const { ROLES } = require('../constants');

/**
 * validate - Runs an array of express-validator chains and returns 400 if any fail.
 * Usage: router.post('/path', validate([...chains]), controller)
 */
const validate = (chains) => async (req, res, next) => {
  for (const chain of chains) {
    await chain.run(req);
  }
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed.',
      errors: errors.array().map(e => ({ field: e.path, message: e.msg }))
    });
  }
  next();
};

// ─── Auth ────────────────────────────────────────────────────────────────────
const loginValidation = [
  body('username')
    .trim().notEmpty().withMessage('Username is required.')
    .isLength({ max: 50 }).withMessage('Username must be 50 characters or fewer.'),
  body('password')
    .notEmpty().withMessage('Password is required.')
    .isLength({ max: 128 }).withMessage('Password must be 128 characters or fewer.')
];

// ─── Users ───────────────────────────────────────────────────────────────────
const createUserValidation = [
  body('username')
    .trim().notEmpty().withMessage('Username is required.')
    .isLength({ min: 3, max: 50 }).withMessage('Username must be 3–50 characters.')
    .matches(/^[a-z0-9_]+$/).withMessage('Username may only contain lowercase letters, numbers, and underscores.'),
  body('email')
    .trim().notEmpty().withMessage('Email is required.')
    .isEmail().withMessage('Must be a valid email address.')
    .isLength({ max: 120 }).withMessage('Email must be 120 characters or fewer.')
    .normalizeEmail(),
  body('password')
    .notEmpty().withMessage('Password is required.')
    .isLength({ min: 6, max: 128 }).withMessage('Password must be 6–128 characters.'),
  body('full_name')
    .trim().notEmpty().withMessage('Full name is required.')
    .isLength({ max: 100 }).withMessage('Full name must be 100 characters or fewer.'),
  body('role')
    .notEmpty().withMessage('Role is required.')
    .isIn(Object.values(ROLES)).withMessage(`Role must be one of: ${Object.values(ROLES).join(', ')}.`),
  body('department_id')
    .optional({ nullable: true })
    .isInt({ min: 1 }).withMessage('department_id must be a positive integer.')
];

const updateUserValidation = [
  param('id').isInt({ min: 1 }).withMessage('User ID must be a positive integer.'),
  body('email')
    .optional()
    .trim().isEmail().withMessage('Must be a valid email address.')
    .isLength({ max: 120 }).withMessage('Email must be 120 characters or fewer.')
    .normalizeEmail(),
  body('full_name')
    .optional()
    .trim().isLength({ min: 1, max: 100 }).withMessage('Full name must be 1–100 characters.'),
  body('role')
    .optional()
    .isIn(Object.values(ROLES)).withMessage(`Role must be one of: ${Object.values(ROLES).join(', ')}.`),
  body('password')
    .optional()
    .isLength({ min: 6, max: 128 }).withMessage('Password must be 6–128 characters.'),
  body('department_id')
    .optional({ nullable: true })
    .isInt({ min: 1 }).withMessage('department_id must be a positive integer.')
];

const resetPasswordValidation = [
  param('id').isInt({ min: 1 }).withMessage('User ID must be a positive integer.'),
  body('new_password')
    .notEmpty().withMessage('New password is required.')
    .isLength({ min: 8, max: 128 }).withMessage('Password must be 8–128 characters.')
    .matches(/[A-Z]/).withMessage('Password must contain at least one uppercase letter.')
    .matches(/[0-9]/).withMessage('Password must contain at least one number.')
    .matches(/[^A-Za-z0-9]/).withMessage('Password must contain at least one special character.'),
];

// ─── Departments ─────────────────────────────────────────────────────────────
const createDepartmentValidation = [
  body('name')
    .trim().notEmpty().withMessage('Department name is required.')
    .isLength({ max: 100 }).withMessage('Name must be 100 characters or fewer.'),
  body('code')
    .trim().notEmpty().withMessage('Department code is required.')
    .matches(/^[A-Za-z0-9_-]+$/).withMessage('Code may only contain letters, numbers, hyphens, and underscores.')
    .isLength({ max: 20 }).withMessage('Code must be 20 characters or fewer.'),
  body('description')
    .optional()
    .trim().isLength({ max: 500 }).withMessage('Description must be 500 characters or fewer.')
];

const updateDepartmentValidation = [
  param('id').isInt({ min: 1 }).withMessage('Department ID must be a positive integer.'),
  body('name')
    .optional()
    .trim().isLength({ min: 1, max: 100 }).withMessage('Name must be 1–100 characters.'),
  body('code')
    .optional()
    .trim().matches(/^[A-Za-z0-9_-]+$/).withMessage('Code may only contain letters, numbers, hyphens, and underscores.')
    .isLength({ max: 20 }).withMessage('Code must be 20 characters or fewer.'),
  body('description')
    .optional()
    .trim().isLength({ max: 500 }).withMessage('Description must be 500 characters or fewer.')
];

// ─── Archive ──────────────────────────────────────────────────────────────────
const submitArchiveValidation = [
  body('master_record_id')
    .notEmpty().withMessage('master_record_id is required.')
    .isInt({ min: 1 }).withMessage('master_record_id must be a positive integer.'),
  body('remarks')
    .trim().notEmpty().withMessage('Remarks are required.')
    .isLength({ max: 1000 }).withMessage('Remarks must be 1000 characters or fewer.'),
  body('archival_room_number')
    .optional()
    .trim().isLength({ max: 100 }).withMessage('Room number must be 100 characters or fewer.'),
  body('file_number')
    .optional()
    .trim().isLength({ max: 100 }).withMessage('File number must be 100 characters or fewer.'),
  body('store_rack_details')
    .optional()
    .trim().isLength({ max: 200 }).withMessage('Rack details must be 200 characters or fewer.')
];

const flagReviewValidation = [
  body('master_record_id')
    .notEmpty().withMessage('master_record_id is required.')
    .isInt({ min: 1 }).withMessage('master_record_id must be a positive integer.'),
  body('remarks')
    .optional()
    .trim().isLength({ max: 500 }).withMessage('Remarks must be 500 characters or fewer.')
];

const updateLocationValidation = [
  param('id').isInt({ min: 1 }).withMessage('Archive log ID must be a positive integer.'),
  body('archival_room_number')
    .optional()
    .trim().isLength({ max: 100 }).withMessage('Room number must be 100 characters or fewer.'),
  body('file_number')
    .optional()
    .trim().isLength({ max: 100 }).withMessage('File number must be 100 characters or fewer.'),
  body('store_rack_details')
    .optional()
    .trim().isLength({ max: 200 }).withMessage('Rack details must be 200 characters or fewer.')
];

module.exports = {
  validate,
  loginValidation,
  createUserValidation,
  updateUserValidation,
  resetPasswordValidation,
  createDepartmentValidation,
  updateDepartmentValidation,
  submitArchiveValidation,
  flagReviewValidation,
  updateLocationValidation
};
