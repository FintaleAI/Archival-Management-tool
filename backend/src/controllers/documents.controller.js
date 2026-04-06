const path   = require('path');
const fs     = require('fs');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const prisma  = require('../config/prisma');
const { logAudit } = require('../utils/dbUtils');

const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png', '.doc', '.docx'];

const uploadDir = path.join(__dirname, '../../uploads/documents');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename:    (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `doc_${uuidv4()}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (ALLOWED_EXTENSIONS.includes(ext)) cb(null, true);
  else cb(new Error('Only PDF, images (JPG/PNG), and Word documents are allowed.'), false);
};

const upload = multer({ storage, fileFilter, limits: { fileSize: 20 * 1024 * 1024 } });

function safeFilename(name) {
  return name.replace(/["\x00-\x1f\x7f]/g, '').trim() || 'download';
}

function formatDoc(doc) {
  return {
    id:               doc.id,
    master_record_id: doc.masterRecordId,
    filename:         doc.filename,
    original_name:    doc.originalName,
    file_size:        doc.fileSize,
    mime_type:        doc.mimeType,
    uploaded_by:      doc.uploadedBy,
    uploaded_by_name: doc.uploadedByName,
    uploaded_at:      doc.uploadedAt,
  };
}

// ─── GET /api/documents/:recordId ────────────────────────────────────────────
const getDocuments = async (req, res) => {
  try {
    const docs = await prisma.voucherDocument.findMany({
      where:   { masterRecordId: parseInt(req.params.recordId) },
      orderBy: { uploadedAt: 'desc' },
    });
    res.json({ success: true, data: { documents: docs.map(formatDoc) } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── POST /api/documents/:recordId ───────────────────────────────────────────
const uploadDocument = [
  upload.single('document'),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ success: false, message: 'No file uploaded.' });
      }
      const recordId = parseInt(req.params.recordId);
      const record   = await prisma.masterRecord.findUnique({ where: { id: recordId } });
      if (!record) {
        fs.unlinkSync(req.file.path);
        return res.status(404).json({ success: false, message: 'Record not found.' });
      }

      const doc = await prisma.voucherDocument.create({
        data: {
          masterRecordId: recordId,
          filename:        req.file.filename,
          originalName:    req.file.originalname,
          fileSize:        req.file.size,
          mimeType:        req.file.mimetype,
          uploadedBy:      req.user.id,
          uploadedByName:  req.user.full_name || req.user.username,
        },
      });

      logAudit(req.user.id, req.user.username, req.user.full_name, 'DOCUMENT_UPLOAD',
        'voucher_document', doc.id,
        { record_id: recordId, filename: req.file.originalname }, req.ip, req.headers['user-agent']);

      res.json({ success: true, message: 'Document uploaded.', data: { document: formatDoc(doc) } });
    } catch (err) {
      if (req.file?.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      res.status(500).json({ success: false, message: err.message });
    }
  },
];

// ─── GET /api/documents/file/:docId ──────────────────────────────────────────
const downloadDocument = async (req, res) => {
  try {
    const doc = await prisma.voucherDocument.findUnique({ where: { id: parseInt(req.params.docId) } });
    if (!doc) return res.status(404).json({ success: false, message: 'Document not found.' });

    const filePath = path.join(uploadDir, path.basename(doc.filename));
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: 'File not found on disk.' });
    }

    res.setHeader('Content-Disposition', `attachment; filename="${safeFilename(doc.originalName)}"`);
    res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
    res.sendFile(filePath);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── DELETE /api/documents/:docId ────────────────────────────────────────────
const deleteDocument = async (req, res) => {
  try {
    const doc = await prisma.voucherDocument.findUnique({ where: { id: parseInt(req.params.docId) } });
    if (!doc) return res.status(404).json({ success: false, message: 'Document not found.' });

    const filePath = path.join(uploadDir, path.basename(doc.filename));
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

    await prisma.voucherDocument.delete({ where: { id: doc.id } });

    logAudit(req.user.id, req.user.username, req.user.full_name, 'DOCUMENT_DELETE',
      'voucher_document', doc.id,
      { original_name: doc.originalName }, req.ip, req.headers['user-agent']);

    res.json({ success: true, message: 'Document deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { getDocuments, uploadDocument, downloadDocument, deleteDocument };
