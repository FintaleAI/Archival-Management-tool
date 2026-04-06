const { v4: uuidv4 } = require('uuid');
const path   = require('path');
const fs     = require('fs');
const prisma  = require('../config/prisma');
const { logAudit, formatRecord } = require('../utils/dbUtils');
const { parseExcelFile } = require('../services/excel.service');

function getIp(req) {
  return req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || 'unknown';
}

function canAccessDepartment(user, departmentId) {
  if (user.role === 'super_admin') return true;
  return user.department_id === parseInt(departmentId);
}

const RECORD_INCLUDE = {
  department: { select: { name: true, code: true } },
  uploader:   { select: { fullName: true } },
};

// ─── POST /api/master/upload ──────────────────────────────────────────────────
const uploadMaster = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded. Send file in "file" field.' });
    }

    const { department_id, financial_year } = req.body;
    if (!department_id || !financial_year) {
      fs.unlink(req.file.path, () => {});
      return res.status(400).json({ success: false, message: 'department_id and financial_year are required.' });
    }

    if (!canAccessDepartment(req.user, department_id)) {
      fs.unlink(req.file.path, () => {});
      return res.status(403).json({ success: false, message: 'Access denied to this department.' });
    }

    const dept = await prisma.department.findFirst({
      where: { id: parseInt(department_id), isActive: true },
    });
    if (!dept) {
      fs.unlink(req.file.path, () => {});
      return res.status(404).json({ success: false, message: 'Department not found or inactive.' });
    }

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
    const rowErrors = [...errors];

    // Insert all records + batch row in a single transaction
    const { successCount, failedCount } = await prisma.$transaction(async (tx) => {
      let successCount = 0;
      let failedCount  = 0;

      for (let i = 0; i < records.length; i++) {
        const r = records[i];
        try {
          await tx.masterRecord.create({
            data: {
              departmentId:    parseInt(department_id),
              financialYear:   financial_year.trim(),
              voucherNumber:   r.voucher_number   || null,
              grnNumber:       r.grn_number       || null,
              invoiceNumber:   r.invoice_number   || null,
              invoiceDate:     r.invoice_date     || null,
              vendorName:      r.vendor_name      || null,
              vendorCode:      r.vendor_code      || null,
              poNumber:        r.po_number        || null,
              amount:          r.amount           != null ? r.amount : null,
              transactionDate: r.transaction_date || null,
              description:     r.description      || null,
              documentType:    r.document_type    || null,
              costCenter:      r.cost_center      || null,
              glAccount:       r.gl_account       || null,
              uploadedBy:      req.user.id,
              batchId,
            },
          });
          successCount++;
        } catch (rowErr) {
          failedCount++;
          rowErrors.push(`Row ${i + 2}: ${rowErr.message}`);
        }
      }

      await tx.uploadBatch.create({
        data: {
          batchId,
          filename:       req.file.originalname,
          departmentId:   parseInt(department_id),
          financialYear:  financial_year.trim(),
          totalRecords:   records.length,
          successRecords: successCount,
          failedRecords:  failedCount,
          uploadedBy:     req.user.id,
        },
      });

      return { successCount, failedCount };
    });

    logAudit(req.user.id, req.user.username, req.user.full_name, 'MASTER_UPLOAD', 'upload_batch',
      batchId, {
        filename: req.file.originalname,
        totalRecords: records.length,
        successRecords: successCount,
        failedRecords: failedCount,
        financialYear: financial_year,
        departmentId: parseInt(department_id),
      }, getIp(req), req.headers['user-agent']);

    fs.unlink(req.file.path, () => {});

    return res.status(201).json({
      success: true,
      message: `Upload complete. ${successCount} record(s) inserted, ${failedCount} failed.`,
      data: {
        batchId,
        totalRecords:   records.length,
        successRecords: successCount,
        failedRecords:  failedCount,
        errors:         rowErrors.length > 0 ? rowErrors.slice(0, 20) : undefined,
        headerMapping,
        unmappedHeaders: unmappedHeaders.length > 0 ? unmappedHeaders : undefined,
      },
    });
  } catch (err) {
    if (req.file) fs.unlink(req.file.path, () => {});
    next(err);
  }
};

// ─── GET /api/master/search ───────────────────────────────────────────────────
const searchRecords = async (req, res, next) => {
  try {
    const {
      voucher_number, grn_number, invoice_number, vendor_name,
      vendor_code, po_number, cost_center, description,
      start_date, end_date, financial_year, department_id, document_type,
      is_archived, is_flagged_for_review, status,
      page = 1, limit = 20,
    } = req.query;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const where = {};

    if (req.user.role === 'hod_viewer') {
      where.departmentId = req.user.department_id;
    } else if (department_id) {
      where.departmentId = parseInt(department_id);
    }

    if (voucher_number)   where.voucherNumber   = { contains: voucher_number,   mode: 'insensitive' };
    if (grn_number)       where.grnNumber       = { contains: grn_number,       mode: 'insensitive' };
    if (invoice_number)   where.invoiceNumber   = { contains: invoice_number,   mode: 'insensitive' };
    if (vendor_name)      where.vendorName      = { contains: vendor_name,      mode: 'insensitive' };
    if (vendor_code)      where.vendorCode      = { contains: vendor_code,      mode: 'insensitive' };
    if (po_number)        where.poNumber        = { contains: po_number,        mode: 'insensitive' };
    if (cost_center)      where.costCenter      = { contains: cost_center,      mode: 'insensitive' };
    if (description)      where.description     = { contains: description,      mode: 'insensitive' };
    if (document_type)    where.documentType    = { contains: document_type,    mode: 'insensitive' };
    if (financial_year)   where.financialYear   = financial_year;
    if (start_date)       where.transactionDate = { ...where.transactionDate, gte: start_date };
    if (end_date)         where.transactionDate = { ...where.transactionDate, lte: end_date };

    if (is_archived !== undefined && is_archived !== '') {
      where.isArchived = is_archived === '1' || is_archived === 'true';
    }
    if (is_flagged_for_review !== undefined && is_flagged_for_review !== '') {
      where.isFlaggedForReview = is_flagged_for_review === '1' || is_flagged_for_review === 'true';
    }

    if (status === 'archived')     { where.isArchived = true; }
    else if (status === 'under_review') { where.isFlaggedForReview = true; where.isArchived = false; }
    else if (status === 'pending')  { where.isArchived = false; where.isFlaggedForReview = false; }

    const [total, records] = await Promise.all([
      prisma.masterRecord.count({ where }),
      prisma.masterRecord.findMany({
        where,
        include:  RECORD_INCLUDE,
        orderBy:  { uploadedAt: 'desc' },
        skip,
        take:     parseInt(limit),
      }),
    ]);

    logAudit(req.user.id, req.user.username, req.user.full_name, 'SEARCH', 'master_records',
      null, { filters: req.query }, getIp(req), req.headers['user-agent']);

    return res.json({
      success: true,
      data: {
        records: records.map(formatRecord),
        pagination: { total, page: parseInt(page), limit: parseInt(limit), totalPages: Math.ceil(total / parseInt(limit)) },
      },
    });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/master/batches ──────────────────────────────────────────────────
const getBatches = async (req, res, next) => {
  try {
    const { department_id, financial_year, page = 1, limit = 20 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const where = {};
    if (req.user.role !== 'super_admin') {
      where.departmentId = req.user.department_id;
    } else if (department_id) {
      where.departmentId = parseInt(department_id);
    }
    if (financial_year) where.financialYear = financial_year;

    const [total, batches] = await Promise.all([
      prisma.uploadBatch.count({ where }),
      prisma.uploadBatch.findMany({
        where,
        include:  {
          department: { select: { name: true } },
          uploader:   { select: { fullName: true } },
          _count:     { select: { masterRecords: { where: { isArchived: true } } } },
        },
        orderBy:  { uploadedAt: 'desc' },
        skip,
        take:     parseInt(limit),
      }),
    ]);

    return res.json({
      success: true,
      data: {
        batches: batches.map(b => ({
          id:               b.id,
          batch_id:         b.batchId,
          filename:         b.filename,
          department_id:    b.departmentId,
          department_name:  b.department?.name ?? null,
          financial_year:   b.financialYear,
          total_records:    b.totalRecords,
          success_records:  b.successRecords,
          failed_records:   b.failedRecords,
          is_locked:        b.isLocked,
          uploaded_by:      b.uploadedBy,
          uploaded_by_name: b.uploader?.fullName ?? null,
          uploaded_at:      b.uploadedAt,
          archived_count:   b._count.masterRecords,
        })),
        pagination: { total, page: parseInt(page), limit: parseInt(limit), totalPages: Math.ceil(total / parseInt(limit)) },
      },
    });
  } catch (err) {
    next(err);
  }
};

// ─── DELETE /api/master/batch/:batchId ────────────────────────────────────────
const deleteBatch = async (req, res, next) => {
  try {
    const { batchId } = req.params;

    const batch = await prisma.uploadBatch.findUnique({ where: { batchId } });
    if (!batch) {
      return res.status(404).json({ success: false, message: 'Batch not found.' });
    }

    const archivedCount = await prisma.masterRecord.count({
      where: { batchId, isArchived: true },
    });
    if (archivedCount > 0) {
      return res.status(409).json({
        success: false,
        message: `Cannot delete batch: ${archivedCount} record(s) in this batch have already been archived.`,
      });
    }

    await prisma.$transaction([
      prisma.masterRecord.deleteMany({ where: { batchId } }),
      prisma.uploadBatch.delete({ where: { batchId } }),
    ]);

    logAudit(req.user.id, req.user.username, req.user.full_name, 'BATCH_DELETE', 'upload_batch',
      batchId, { filename: batch.filename }, getIp(req), req.headers['user-agent']);

    return res.json({ success: true, message: 'Batch and associated records deleted successfully.' });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/master/:id ──────────────────────────────────────────────────────
const getRecord = async (req, res, next) => {
  try {
    const record = await prisma.masterRecord.findUnique({
      where:   { id: parseInt(req.params.id) },
      include: RECORD_INCLUDE,
    });

    if (!record) {
      return res.status(404).json({ success: false, message: 'Record not found.' });
    }
    if (!canAccessDepartment(req.user, record.departmentId)) {
      return res.status(403).json({ success: false, message: 'Access denied to this record.' });
    }

    return res.json({ success: true, data: { record: formatRecord(record) } });
  } catch (err) {
    next(err);
  }
};

// ─── PUT /api/master/batches/:batchId/lock ────────────────────────────────────
const lockBatch = async (req, res, next) => {
  try {
    const { batchId } = req.params;

    const batch = await prisma.uploadBatch.findUnique({ where: { batchId } });
    if (!batch) {
      return res.status(404).json({ success: false, message: 'Batch not found.' });
    }
    if (!canAccessDepartment(req.user, batch.departmentId)) {
      return res.status(403).json({ success: false, message: 'Access denied to this batch.' });
    }
    if (batch.isLocked) {
      return res.status(409).json({ success: false, message: 'Batch is already locked.' });
    }

    const pendingCount = await prisma.masterRecord.count({
      where: { batchId, isArchived: false },
    });
    if (pendingCount > 0) {
      return res.status(409).json({
        success: false,
        message: `Cannot lock batch: ${pendingCount} record(s) are not yet archived.`,
      });
    }

    await prisma.uploadBatch.update({ where: { batchId }, data: { isLocked: true } });

    logAudit(req.user.id, req.user.username, req.user.full_name, 'BATCH_LOCK', 'upload_batch',
      batchId, { filename: batch.filename }, getIp(req), req.headers['user-agent']);

    return res.json({ success: true, message: 'Batch locked successfully.' });
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/master/inspect-headers ────────────────────────────────────────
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
      data: { totalRows: records.length, headerMapping, unmappedHeaders, sampleRow: records[0] || null },
    });
  } catch (err) {
    if (req.file) fs.unlink(req.file.path, () => {});
    next(err);
  }
};

// ─── GET /api/master/batch/:batchId/records ───────────────────────────────────
const getBatchRecords = async (req, res, next) => {
  try {
    const { batchId } = req.params;

    const batch = await prisma.uploadBatch.findUnique({ where: { batchId } });
    if (!batch) {
      return res.status(404).json({ success: false, message: 'Batch not found.' });
    }
    if (!canAccessDepartment(req.user, batch.departmentId)) {
      return res.status(403).json({ success: false, message: 'Access denied to this batch.' });
    }

    const records = await prisma.masterRecord.findMany({
      where:   { batchId },
      orderBy: { id: 'asc' },
      select: {
        id: true, voucherNumber: true, invoiceNumber: true, vendorName: true,
        grnNumber: true, amount: true, transactionDate: true,
        isArchived: true, isFlaggedForReview: true,
      },
    });

    return res.json({
      success: true,
      data: {
        records: records.map(r => ({
          id:                    r.id,
          voucher_number:        r.voucherNumber,
          invoice_number:        r.invoiceNumber,
          vendor_name:           r.vendorName,
          grn_number:            r.grnNumber,
          amount:                r.amount,
          transaction_date:      r.transactionDate,
          is_archived:           r.isArchived,
          is_flagged_for_review: r.isFlaggedForReview,
          status: r.isArchived ? 'archived' : r.isFlaggedForReview ? 'under_review' : 'pending',
        })),
        batch: {
          id:              batch.id,
          batch_id:        batch.batchId,
          filename:        batch.filename,
          department_id:   batch.departmentId,
          financial_year:  batch.financialYear,
          total_records:   batch.totalRecords,
          success_records: batch.successRecords,
          failed_records:  batch.failedRecords,
          is_locked:       batch.isLocked,
          uploaded_at:     batch.uploadedAt,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

// ─── DELETE /api/master/:id ───────────────────────────────────────────────────
const deleteRecord = async (req, res, next) => {
  try {
    const { id } = req.params;

    const record = await prisma.masterRecord.findUnique({ where: { id: parseInt(id) } });
    if (!record) {
      return res.status(404).json({ success: false, message: 'Record not found.' });
    }

    await prisma.$transaction(async (tx) => {
      await tx.reviewFlag.deleteMany({ where: { masterRecordId: record.id } });
      await tx.masterRecord.delete({ where: { id: record.id } });

      // Clean up empty batch
      const remaining = await tx.masterRecord.count({ where: { batchId: record.batchId } });
      if (remaining === 0) {
        await tx.uploadBatch.deleteMany({ where: { batchId: record.batchId } });
      }
    });

    logAudit(req.user.id, req.user.username, req.user.full_name, 'RECORD_DELETE', 'master_record',
      String(record.id), {
        voucherNumber: record.voucherNumber,
        batchId:       record.batchId,
        wasArchived:   record.isArchived,
      }, getIp(req), req.headers['user-agent']);

    return res.json({ success: true, message: 'Record deleted successfully.' });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  uploadMaster, searchRecords, getBatches, deleteBatch,
  getRecord, lockBatch, inspectHeaders, getBatchRecords, deleteRecord,
};
