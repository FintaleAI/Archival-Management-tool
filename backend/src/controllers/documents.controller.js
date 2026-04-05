const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const { db, logAudit } = require('../config/database');

const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png', '.doc', '.docx'];

// Ensure uploads/documents directory exists
const uploadDir = path.join(__dirname, '../../uploads/documents');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    // Use UUID so the stored filename is never derived from user input
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `doc_${uuidv4()}${ext}`);
  }
});

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (ALLOWED_EXTENSIONS.includes(ext)) cb(null, true);
  else cb(new Error('Only PDF, images (JPG/PNG), and Word documents are allowed.'), false);
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 20 * 1024 * 1024 } // 20 MB
});

/**
 * Sanitizes a filename for use in Content-Disposition header.
 * Strips control characters and double-quotes to prevent header injection.
 */
function safeFilename(name) {
  return name.replace(/["\x00-\x1f\x7f]/g, '').trim() || 'download';
}

// GET /api/documents/:recordId
const getDocuments = (req, res) => {
  try {
    const { recordId } = req.params;
    const docs = db.prepare(`
      SELECT vd.*, u.full_name AS uploader_name
      FROM voucher_documents vd
      LEFT JOIN users u ON u.id = vd.uploaded_by
      WHERE vd.master_record_id = ?
      ORDER BY vd.uploaded_at DESC
    `).all(recordId);
    res.json({ success: true, data: { documents: docs } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/documents/:recordId
const uploadDocument = [
  upload.single('document'),
  (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ success: false, message: 'No file uploaded.' });
      }
      const { recordId } = req.params;
      const record = db.prepare('SELECT id FROM master_records WHERE id = ?').get(recordId);
      if (!record) {
        fs.unlinkSync(req.file.path);
        return res.status(404).json({ success: false, message: 'Record not found.' });
      }
      const doc = db.prepare(`
        INSERT INTO voucher_documents (master_record_id, filename, original_name, file_size, mime_type, uploaded_by, uploaded_by_name)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        recordId,
        req.file.filename,
        req.file.originalname,
        req.file.size,
        req.file.mimetype,
        req.user.id,
        req.user.full_name || req.user.username
      );
      logAudit(req.user.id, req.user.username, req.user.full_name, 'DOCUMENT_UPLOAD',
        'voucher_document', doc.lastInsertRowid,
        { record_id: recordId, filename: req.file.originalname }, req.ip, req.headers['user-agent']);
      const inserted = db.prepare('SELECT * FROM voucher_documents WHERE id = ?').get(doc.lastInsertRowid);
      res.json({ success: true, message: 'Document uploaded.', data: { document: inserted } });
    } catch (err) {
      if (req.file?.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      res.status(500).json({ success: false, message: err.message });
    }
  }
];

// GET /api/documents/file/:docId
const downloadDocument = (req, res) => {
  try {
    const { docId } = req.params;
    const doc = db.prepare('SELECT * FROM voucher_documents WHERE id = ?').get(docId);
    if (!doc) return res.status(404).json({ success: false, message: 'Document not found.' });

    // Build the path from the stored UUID-based filename (never from user input)
    const filePath = path.join(uploadDir, path.basename(doc.filename));
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: 'File not found on disk.' });
    }

    // Sanitize original name before putting it in the header
    const safeName = safeFilename(doc.original_name);
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    res.setHeader('Content-Type', doc.mime_type || 'application/octet-stream');
    res.sendFile(filePath);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/documents/:docId
const deleteDocument = (req, res) => {
  try {
    const { docId } = req.params;
    const doc = db.prepare('SELECT * FROM voucher_documents WHERE id = ?').get(docId);
    if (!doc) return res.status(404).json({ success: false, message: 'Document not found.' });

    const filePath = path.join(uploadDir, path.basename(doc.filename));
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

    db.prepare('DELETE FROM voucher_documents WHERE id = ?').run(docId);
    logAudit(req.user.id, req.user.username, req.user.full_name, 'DOCUMENT_DELETE',
      'voucher_document', docId,
      { original_name: doc.original_name }, req.ip, req.headers['user-agent']);
    res.json({ success: true, message: 'Document deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { getDocuments, uploadDocument, downloadDocument, deleteDocument };
