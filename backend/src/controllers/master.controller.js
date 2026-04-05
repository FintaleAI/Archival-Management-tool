const { v4: uuidv4 } = require('uuid');
const path = require('path');
const fs = require('fs');
const { db, logAudit } = require('../config/database');
const { parseExcelFile } = require('../services/excel.service');

function getIp(req) {
  return req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || 'unknown';
}

// ─── Helper: enforce department scope ────────────────────────────────────────
// controller_admin and archival_user can only access their own department
function canAccessDepartment(user, departmentId) {
  if (user.role === 'super_admin') return true;
  return user.department_id === parseInt(departmentId);
}

// ─── POST /api/master/upload ──────────────────────────────────────────────────
const uploadMaster = (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded. Send file in "file" field.' });
    }

    const { department_id, financial_year } = req.body;

    if (!department_id || !financial_year) {
      // Clean up file
      fs.unlink(req.file.path, () => {});
      return res.status(400).json({ success: false, message: 'department_id and financial_year are required.' });
    }

    // Check department scope
    if (!canAccessDepartment(req.user, department_id)) {
      fs.unlink(req.file.path, () => {});
      return res.status(403).json({ success: false, message: 'Access denied to this department.' });
    }

    // Verify department exists
    const dept = db.prepare('SELECT id FROM departments WHERE id = ? AND is_active = 1').get(parseInt(department_id));
    if (!dept) {
      fs.unlink(req.file.path, () => {});
      return res.status(404).json({ success: false, message: 'Department not found or inactive.' });
    }

    // Parse the Excel file
    let parseResult;
    try {
      parseResult = parseExcelFile(req.file.path);
    } catch (parseErr) {
      fs.unlink(req.file.path, () => {});
      return res.status(422).json({ success: false, message: `Failed to parse Excel file: ${parseErr.message}` });
    }

    const { records, errors, unmappedHeaders, headerMapping } = parseResult;

    if (records.length === 0) {
      fs.unlink(req.file.path, () => {});
      return res.status(422).json({ success: false, message: 'No valid data rows found in the Excel file.' });
    }

    const batchId = uuidv4();
    let successCount = 0;
    let failedCount = 0;
    const rowErrors = [...errors];

    // Insert records in a single transaction for performance
    const insertRecord = db.prepare(`
      INSERT INTO master_records
        (department_id, financial_year, voucher_number, grn_number, invoice_number,
         invoice_date, vendor_name, vendor_code, po_number,
         amount, transaction_date, description, document_type,
         cost_center, gl_account, is_archived, is_flagged_for_review, uploaded_by, batch_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)
    `);

    const insertBatch = db.transaction((recs) => {
      for (let i = 0; i < recs.length; i++) {
        const r = recs[i];
        try {
          insertRecord.run(
            parseInt(department_id),
            financial_year.trim(),
            r.voucher_number || null,
            r.grn_number || null,
            r.invoice_number || null,
            r.invoice_date || null,
            r.vendor_name || null,
            r.vendor_code || null,
            r.po_number || null,
            r.amount !== undefined ? r.amount : null,
            r.transaction_date || null,
            r.description || null,
            r.document_type || null,
            r.cost_center || null,
            r.gl_account || null,
            req.user.id,
            batchId
          );
          successCount++;
        } catch (rowErr) {
          failedCount++;
          rowErrors.push(`Row ${i + 2}: ${rowErr.message}`);
        }
      }
    });

    insertBatch(records);

    // Create upload batch record
    db.prepare(`
      INSERT INTO upload_batches
        (batch_id, filename, department_id, financial_year, total_records,
         success_records, failed_records, uploaded_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      batchId,
      req.file.originalname,
      parseInt(department_id),
      financial_year.trim(),
      records.length,
      successCount,
      failedCount,
      req.user.id
    );

    // Audit log
    logAudit(req.user.id, req.user.username, req.user.full_name, 'MASTER_UPLOAD', 'upload_batch',
      batchId, {
        filename: req.file.originalname,
        totalRecords: records.length,
        successRecords: successCount,
        failedRecords: failedCount,
        financialYear: financial_year,
        departmentId: parseInt(department_id)
      }, getIp(req), req.headers['user-agent']);

    // Clean up uploaded file after processing
    fs.unlink(req.file.path, () => {});

    return res.status(201).json({
      success: true,
      message: `Upload complete. ${successCount} record(s) inserted, ${failedCount} failed.`,
      data: {
        batchId,
        totalRecords: records.length,
        successRecords: successCount,
        failedRecords: failedCount,
        errors: rowErrors.length > 0 ? rowErrors.slice(0, 20) : undefined,
        headerMapping,
        unmappedHeaders: unmappedHeaders.length > 0 ? unmappedHeaders : undefined
      }
    });
  } catch (err) {
    if (req.file) fs.unlink(req.file.path, () => {});
    next(err);
  }
};

// ─── GET /api/master/search ───────────────────────────────────────────────────
const searchRecords = (req, res, next) => {
  try {
    const {
      voucher_number, grn_number, invoice_number, vendor_name,
      vendor_code, po_number, cost_center, description,
      start_date, end_date, financial_year, department_id, document_type,
      is_archived, is_flagged_for_review, status,
      page = 1, limit = 20
    } = req.query;

    const offset = (parseInt(page) - 1) * parseInt(limit);
    const conditions = [];
    const params = [];

    // Department scoping:
    // hod_viewer → locked to their own department (read-only viewer)
    // archival_user / controller_admin / super_admin → can filter by any department
    if (req.user.role === 'hod_viewer') {
      conditions.push('m.department_id = ?');
      params.push(req.user.department_id);
    } else if (department_id) {
      conditions.push('m.department_id = ?');
      params.push(parseInt(department_id));
    }

    if (voucher_number) {
      conditions.push('m.voucher_number LIKE ?');
      params.push(`%${voucher_number}%`);
    }
    if (grn_number) {
      conditions.push('m.grn_number LIKE ?');
      params.push(`%${grn_number}%`);
    }
    if (invoice_number) {
      conditions.push('m.invoice_number LIKE ?');
      params.push(`%${invoice_number}%`);
    }
    if (vendor_name) {
      conditions.push('m.vendor_name LIKE ?');
      params.push(`%${vendor_name}%`);
    }
    if (vendor_code) {
      conditions.push('m.vendor_code LIKE ?');
      params.push(`%${vendor_code}%`);
    }
    if (po_number) {
      conditions.push('m.po_number LIKE ?');
      params.push(`%${po_number}%`);
    }
    if (cost_center) {
      conditions.push('m.cost_center LIKE ?');
      params.push(`%${cost_center}%`);
    }
    if (description) {
      conditions.push('m.description LIKE ?');
      params.push(`%${description}%`);
    }
    if (start_date) {
      conditions.push('m.transaction_date >= ?');
      params.push(start_date);
    }
    if (end_date) {
      conditions.push('m.transaction_date <= ?');
      params.push(end_date);
    }
    if (financial_year) {
      conditions.push('m.financial_year = ?');
      params.push(financial_year);
    }
    if (document_type) {
      conditions.push('m.document_type LIKE ?');
      params.push(`%${document_type}%`);
    }
    if (is_archived !== undefined && is_archived !== '') {
      conditions.push('m.is_archived = ?');
      params.push(parseInt(is_archived));
    }
    if (is_flagged_for_review !== undefined && is_flagged_for_review !== '') {
      conditions.push('m.is_flagged_for_review = ?');
      params.push(parseInt(is_flagged_for_review));
    }
    // status is a computed virtual field: pending / archived / under_review
    if (status === 'archived') {
      conditions.push('m.is_archived = 1');
    } else if (status === 'under_review') {
      conditions.push('m.is_flagged_for_review = 1 AND m.is_archived = 0');
    } else if (status === 'pending') {
      conditions.push('m.is_archived = 0 AND m.is_flagged_for_review = 0');
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const total = db.prepare(`
      SELECT COUNT(*) AS cnt FROM master_records m ${where}
    `).get(...params).cnt;

    const records = db.prepare(`
      SELECT m.*,
             CASE
               WHEN m.is_archived = 1 THEN 'archived'
               WHEN m.is_flagged_for_review = 1 THEN 'under_review'
               ELSE 'pending'
             END AS status,
             d.name AS department_name, d.code AS department_code,
             u.full_name AS uploaded_by_name
      FROM master_records m
      LEFT JOIN departments d ON d.id = m.department_id
      LEFT JOIN users u ON u.id = m.uploaded_by
      ${where}
      ORDER BY m.uploaded_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, parseInt(limit), offset);

    // Log search
    logAudit(req.user.id, req.user.username, req.user.full_name, 'SEARCH', 'master_records',
      null, { filters: req.query }, getIp(req), req.headers['user-agent']);

    return res.json({
      success: true,
      data: {
        records,
        pagination: {
          total,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(total / parseInt(limit))
        }
      }
    });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/master/batches ──────────────────────────────────────────────────
const getBatches = (req, res, next) => {
  try {
    const { department_id, financial_year, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const conditions = [];
    const params = [];

    if (req.user.role !== 'super_admin') {
      conditions.push('b.department_id = ?');
      params.push(req.user.department_id);
    } else if (department_id) {
      conditions.push('b.department_id = ?');
      params.push(parseInt(department_id));
    }

    if (financial_year) {
      conditions.push('b.financial_year = ?');
      params.push(financial_year);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const total = db.prepare(`SELECT COUNT(*) AS cnt FROM upload_batches b ${where}`).get(...params).cnt;

    const batches = db.prepare(`
      SELECT b.*,
             d.name AS department_name,
             u.full_name AS uploaded_by_name,
             (SELECT COUNT(*) FROM master_records mr
              WHERE mr.batch_id = b.batch_id AND mr.is_archived = 1) AS archived_count
      FROM upload_batches b
      LEFT JOIN departments d ON d.id = b.department_id
      LEFT JOIN users u ON u.id = b.uploaded_by
      ${where}
      ORDER BY b.uploaded_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, parseInt(limit), offset);

    return res.json({
      success: true,
      data: {
        batches,
        pagination: {
          total,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(total / parseInt(limit))
        }
      }
    });
  } catch (err) {
    next(err);
  }
};

// ─── DELETE /api/master/batch/:batchId ────────────────────────────────────────
const deleteBatch = (req, res, next) => {
  try {
    const { batchId } = req.params;

    const batch = db.prepare('SELECT * FROM upload_batches WHERE batch_id = ?').get(batchId);
    if (!batch) {
      return res.status(404).json({ success: false, message: 'Batch not found.' });
    }

    // Check that no records in this batch have been archived
    const archivedCount = db.prepare(
      'SELECT COUNT(*) AS cnt FROM master_records WHERE batch_id = ? AND is_archived = 1'
    ).get(batchId).cnt;

    if (archivedCount > 0) {
      return res.status(409).json({
        success: false,
        message: `Cannot delete batch: ${archivedCount} record(s) in this batch have already been archived.`
      });
    }

    // Delete records then the batch
    const deleteTx = db.transaction(() => {
      db.prepare('DELETE FROM master_records WHERE batch_id = ?').run(batchId);
      db.prepare('DELETE FROM upload_batches WHERE batch_id = ?').run(batchId);
    });
    deleteTx();

    logAudit(req.user.id, req.user.username, req.user.full_name, 'BATCH_DELETE', 'upload_batch',
      batchId, { filename: batch.filename }, getIp(req), req.headers['user-agent']);

    return res.json({ success: true, message: 'Batch and associated records deleted successfully.' });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/master/:id ──────────────────────────────────────────────────────
const getRecord = (req, res, next) => {
  try {
    const record = db.prepare(`
      SELECT m.*,
             CASE
               WHEN m.is_archived = 1 THEN 'archived'
               WHEN m.is_flagged_for_review = 1 THEN 'under_review'
               ELSE 'pending'
             END AS status,
             d.name AS department_name, d.code AS department_code,
             u.full_name AS uploaded_by_name
      FROM master_records m
      LEFT JOIN departments d ON d.id = m.department_id
      LEFT JOIN users u ON u.id = m.uploaded_by
      WHERE m.id = ?
    `).get(parseInt(req.params.id));

    if (!record) {
      return res.status(404).json({ success: false, message: 'Record not found.' });
    }

    if (!canAccessDepartment(req.user, record.department_id)) {
      return res.status(403).json({ success: false, message: 'Access denied to this record.' });
    }

    return res.json({ success: true, data: { record } });
  } catch (err) {
    next(err);
  }
};

// ─── PUT /api/master/batches/:batchId/lock ────────────────────────────────────
const lockBatch = (req, res, next) => {
  try {
    const { batchId } = req.params;

    const batch = db.prepare(
      'SELECT * FROM upload_batches WHERE batch_id = ?'
    ).get(batchId);
    if (!batch) {
      return res.status(404).json({ success: false, message: 'Batch not found.' });
    }

    if (!canAccessDepartment(req.user, batch.department_id)) {
      return res.status(403).json({ success: false, message: 'Access denied to this batch.' });
    }

    if (batch.is_locked === 1) {
      return res.status(409).json({ success: false, message: 'Batch is already locked.' });
    }

    // All records must be archived before locking
    const pendingCount = db.prepare(
      'SELECT COUNT(*) AS cnt FROM master_records WHERE batch_id = ? AND is_archived = 0'
    ).get(batchId).cnt;

    if (pendingCount > 0) {
      return res.status(409).json({
        success: false,
        message: `Cannot lock batch: ${pendingCount} record(s) are not yet archived.`
      });
    }

    db.prepare('UPDATE upload_batches SET is_locked = 1 WHERE batch_id = ?').run(batchId);

    logAudit(req.user.id, req.user.username, req.user.full_name, 'BATCH_LOCK', 'upload_batch',
      batchId, { filename: batch.filename }, getIp(req), req.headers['user-agent']);

    return res.json({ success: true, message: 'Batch locked successfully.' });
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/master/inspect-headers ────────────────────────────────────────
// Upload an Excel file and get back a header→field mapping WITHOUT saving data
const inspectHeaders = (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded.' });
    }

    let parseResult;
    try {
      parseResult = parseExcelFile(req.file.path);
    } catch (parseErr) {
      fs.unlink(req.file.path, () => {});
      return res.status(422).json({ success: false, message: `Failed to parse Excel file: ${parseErr.message}` });
    }

    fs.unlink(req.file.path, () => {});

    const { records, headerMapping, unmappedHeaders } = parseResult;

    return res.json({
      success: true,
      data: {
        totalRows: records.length,
        headerMapping,        // { "Column Header": "mapped_field" | null }
        unmappedHeaders,      // headers with no mapping
        sampleRow: records[0] || null
      }
    });
  } catch (err) {
    if (req.file) fs.unlink(req.file.path, () => {});
    next(err);
  }
};

// ─── GET /api/master/batch/:batchId/records ───────────────────────────────────
// List all master records in a batch (super_admin only, for individual deletion UI)
const getBatchRecords = (req, res, next) => {
  try {
    const { batchId } = req.params;

    const batch = db.prepare('SELECT * FROM upload_batches WHERE batch_id = ?').get(batchId);
    if (!batch) {
      return res.status(404).json({ success: false, message: 'Batch not found.' });
    }

    if (!canAccessDepartment(req.user, batch.department_id)) {
      return res.status(403).json({ success: false, message: 'Access denied to this batch.' });
    }

    const records = db.prepare(`
      SELECT m.id, m.voucher_number, m.invoice_number, m.vendor_name,
             m.grn_number, m.amount, m.transaction_date, m.is_archived,
             m.is_flagged_for_review,
             CASE
               WHEN m.is_archived = 1 THEN 'archived'
               WHEN m.is_flagged_for_review = 1 THEN 'under_review'
               ELSE 'pending'
             END AS status
      FROM master_records m
      WHERE m.batch_id = ?
      ORDER BY m.id ASC
    `).all(batchId);

    return res.json({ success: true, data: { records, batch } });
  } catch (err) {
    next(err);
  }
};

// ─── DELETE /api/master/:id ───────────────────────────────────────────────────
// Delete a single master record (super_admin only)
// Archive log entries are retained as immutable audit trail
const deleteRecord = (req, res, next) => {
  try {
    const { id } = req.params;

    const record = db.prepare('SELECT * FROM master_records WHERE id = ?').get(parseInt(id));
    if (!record) {
      return res.status(404).json({ success: false, message: 'Record not found.' });
    }

    const deleteTx = db.transaction(() => {
      // Remove review flags linked to this record
      db.prepare('DELETE FROM review_flags WHERE master_record_id = ?').run(record.id);
      // Delete the master record (archive_log kept as audit trail)
      db.prepare('DELETE FROM master_records WHERE id = ?').run(record.id);
      // If batch is now empty, delete the batch too
      const remaining = db.prepare(
        'SELECT COUNT(*) AS cnt FROM master_records WHERE batch_id = ?'
      ).get(record.batch_id).cnt;
      if (remaining === 0) {
        db.prepare('DELETE FROM upload_batches WHERE batch_id = ?').run(record.batch_id);
      }
    });

    deleteTx();

    logAudit(req.user.id, req.user.username, req.user.full_name, 'RECORD_DELETE', 'master_record',
      String(record.id), {
        voucherNumber: record.voucher_number,
        batchId: record.batch_id,
        wasArchived: record.is_archived === 1
      }, getIp(req), req.headers['user-agent']);

    return res.json({ success: true, message: 'Record deleted successfully.' });
  } catch (err) {
    next(err);
  }
};

module.exports = { uploadMaster, searchRecords, getBatches, deleteBatch, getRecord, lockBatch, inspectHeaders, getBatchRecords, deleteRecord };
