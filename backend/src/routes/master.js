const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { authenticate, requireRole } = require('../middleware/auth');
const {
  uploadMaster,
  searchRecords,
  getBatches,
  deleteBatch,
  getRecord,
  lockBatch,
  inspectHeaders,
  getBatchRecords,
  deleteRecord
} = require('../controllers/master.controller');

// ─── Multer Configuration ─────────────────────────────────────────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadsDir = path.join(__dirname, '..', '..', 'uploads');
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const safeName = `${uuidv4()}${ext}`;
    cb(null, safeName);
  }
});

const fileFilter = (req, file, cb) => {
  const allowed = [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
    'application/vnd.ms-excel', // .xls
    'application/octet-stream'  // generic, some clients send this for .xlsx
  ];
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowed.includes(file.mimetype) || ext === '.xlsx' || ext === '.xls') {
    cb(null, true);
  } else {
    cb(new Error('Only Excel files (.xlsx, .xls) are allowed.'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 } // 10 MB
});

// All master routes require authentication
router.use(authenticate);

// POST /api/master/upload  - upload Excel (archival_user, controller_admin, super_admin)
router.post(
  '/upload',
  requireRole('super_admin', 'controller_admin', 'archival_user'),
  upload.single('file'),
  uploadMaster
);

// POST /api/master/inspect-headers  - upload file and get header→field mapping (no data saved)
router.post(
  '/inspect-headers',
  requireRole('super_admin', 'controller_admin', 'archival_user'),
  upload.single('file'),
  inspectHeaders
);

// GET /api/master/search  - search records
router.get('/search', searchRecords);

// GET /api/master/batches  - list upload batches
router.get('/batches', getBatches);

// DELETE /api/master/batch/:batchId  - delete a batch (super_admin only, if no archived records)
router.delete('/batch/:batchId', requireRole('super_admin'), deleteBatch);

// PUT /api/master/batches/:batchId/lock  - lock a fully-archived batch
router.put('/batches/:batchId/lock', requireRole('super_admin', 'controller_admin'), lockBatch);

// GET /api/master/batch/:batchId/records  - list all records in a batch (super_admin)
router.get('/batch/:batchId/records', requireRole('super_admin'), getBatchRecords);

// DELETE /api/master/:id  - delete individual master record (super_admin only)
router.delete('/:id', requireRole('super_admin'), deleteRecord);

// GET /api/master/:id  - single record
router.get('/:id', getRecord);

module.exports = router;
