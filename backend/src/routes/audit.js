const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middleware/auth');
const { getAuditLogs, getAuditActions, getAuditLogEntry } = require('../controllers/audit.controller');

// All audit routes require authentication
router.use(authenticate);

// Audit log is read-only and accessible by super_admin and controller_admin only
const auditRoles = ['super_admin', 'controller_admin'];

// GET /api/audit  - paginated audit log with filters
router.get('/', requireRole(...auditRoles), getAuditLogs);

// GET /api/audit/actions  - distinct action types for dropdowns
router.get('/actions', requireRole(...auditRoles), getAuditActions);

// GET /api/audit/:id  - single audit log entry
router.get('/:id', requireRole(...auditRoles), getAuditLogEntry);

module.exports = router;
