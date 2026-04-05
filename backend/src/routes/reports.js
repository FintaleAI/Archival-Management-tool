const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middleware/auth');
const {
  getMonthlyReport,
  getPendingReport,
  getRemarksReport,
  getUserActivityReport,
  exportToExcel,
  exportToPdf,
  generateMonthlyReport,
  getEmployeePerformance,
  exportEmployeePerformancePdf
} = require('../controllers/reports.controller');

// All report routes require authentication
router.use(authenticate);

// Roles that can access reports: super_admin, controller_admin, hod_viewer
// hod_viewer is allowed to read but will be scoped to their department in the controller
const reportRoles = ['super_admin', 'controller_admin', 'hod_viewer'];

// GET /api/reports/monthly  - monthly archive stats
router.get('/monthly', requireRole(...reportRoles), getMonthlyReport);

// GET /api/reports/pending  - pending archival records
router.get('/pending', requireRole(...reportRoles), getPendingReport);

// GET /api/reports/remarks  - remarks / activity report
router.get('/remarks', requireRole(...reportRoles), getRemarksReport);

// GET /api/reports/user-activity  - user performance report
router.get('/user-activity', requireRole('super_admin', 'controller_admin'), getUserActivityReport);

// GET /api/reports/export/excel  - export archive log as .xlsx
router.get('/export/excel', requireRole('super_admin', 'controller_admin'), exportToExcel);

// GET /api/reports/export/pdf  - export archive log as .pdf
router.get('/export/pdf', requireRole('super_admin', 'controller_admin'), exportToPdf);

// GET /api/reports/generate-monthly-report  - full monthly archival report PDF
router.get('/generate-monthly-report', requireRole('super_admin', 'controller_admin'), generateMonthlyReport);

// GET /api/reports/employee-performance  - employee perf data (JSON)
router.get('/employee-performance', requireRole('super_admin', 'controller_admin'), getEmployeePerformance);

// GET /api/reports/employee-performance/pdf  - employee performance PDF
router.get('/employee-performance/pdf', requireRole('super_admin', 'controller_admin'), exportEmployeePerformancePdf);

module.exports = router;
