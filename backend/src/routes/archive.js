const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middleware/auth');
const { validate, submitArchiveValidation, flagReviewValidation, updateLocationValidation } = require('../middleware/validate');
const {
  submitArchive,
  getArchiveLog,
  getArchiveLogEntry,
  flagForReview,
  getReviewFlags,
  resolveReviewFlag,
  updateLocation,
  deleteArchiveEntry
} = require('../controllers/archive.controller');

router.use(authenticate);

router.post('/submit', requireRole('super_admin', 'controller_admin', 'archival_user'), validate(submitArchiveValidation), submitArchive);
router.get('/log', getArchiveLog);
router.get('/log/:id', getArchiveLogEntry);
router.delete('/log/:id', requireRole('super_admin'), deleteArchiveEntry);
router.post('/flag-review', requireRole('super_admin', 'controller_admin', 'archival_user'), validate(flagReviewValidation), flagForReview);
router.get('/review-flags', requireRole('super_admin', 'controller_admin'), getReviewFlags);
router.put('/review-flags/:id/resolve', requireRole('super_admin', 'controller_admin'), resolveReviewFlag);
router.patch('/log/:id/location', requireRole('super_admin', 'controller_admin', 'archival_user'), validate(updateLocationValidation), updateLocation);

module.exports = router;
