const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { getDocuments, uploadDocument, downloadDocument, deleteDocument } = require('../controllers/documents.controller');

router.get('/file/:docId', authenticate, downloadDocument);
router.get('/:recordId', authenticate, getDocuments);
router.post('/:recordId', authenticate, uploadDocument);
router.delete('/:docId', authenticate, deleteDocument);

module.exports = router;
