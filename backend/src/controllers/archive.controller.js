const prisma = require('../config/prisma');
const { logAudit, formatArchiveLog } = require('../utils/dbUtils');

function getIp(req) {
  return req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || 'unknown';
}

function canAccessDepartment(user, departmentId) {
  if (['super_admin', 'controller_admin', 'archival_user'].includes(user.role)) return true;
  return user.department_id === parseInt(departmentId);
}

function getNow() {
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  return { date, time };
}

const LOG_INCLUDE = { department: { select: { name: true } } };

// ─── POST /api/archive/submit ─────────────────────────────────────────────────
const submitArchive = async (req, res, next) => {
  try {
    const { master_record_id, remarks, archival_room_number, file_number, store_rack_details } = req.body;

    if (!master_record_id) {
      return res.status(400).json({ success: false, message: 'master_record_id is required.' });
    }

    const record = await prisma.masterRecord.findUnique({
      where:   { id: parseInt(master_record_id) },
      include: { department: { select: { name: true } } },
    });

    if (!record) {
      return res.status(404).json({ success: false, message: 'Master record not found.' });
    }
    if (!canAccessDepartment(req.user, record.departmentId)) {
      return res.status(403).json({ success: false, message: 'Access denied to this record.' });
    }
    if (record.isArchived) {
      return res.status(409).json({ success: false, message: 'Record already archived.' });
    }

    const { date: archiveDate, time: archiveTime } = getNow();

    const archiveEntry = await prisma.$transaction(async (tx) => {
      await tx.masterRecord.update({
        where: { id: record.id },
        data:  { isArchived: true },
      });

      const entry = await tx.archiveLog.create({
        data: {
          masterRecordId:    record.id,
          departmentId:      record.departmentId,
          financialYear:     record.financialYear,
          voucherNumber:     record.voucherNumber,
          grnNumber:         record.grnNumber,
          invoiceNumber:     record.invoiceNumber,
          invoiceDate:       record.invoiceDate,
          vendorName:        record.vendorName,
          vendorCode:        record.vendorCode,
          poNumber:          record.poNumber,
          amount:            record.amount,
          transactionDate:   record.transactionDate,
          description:       record.description,
          documentType:      record.documentType,
          costCenter:        record.costCenter,
          glAccount:         record.glAccount,
          remarks:           String(remarks || '').trim(),
          archivalRoomNumber: archival_room_number?.trim() || null,
          fileNumber:        file_number?.trim() || null,
          storeRackDetails:  store_rack_details?.trim() || null,
          archivedBy:        req.user.id,
          archivedByName:    req.user.full_name,
          archiveDate,
          archiveTime,
        },
        include: LOG_INCLUDE,
      });

      return entry;
    });

    logAudit(req.user.id, req.user.username, req.user.full_name, 'ARCHIVE_SUBMIT', 'archive_log',
      String(archiveEntry.id), {
        recordId:      record.id,
        voucherNumber: record.voucherNumber,
        financialYear: record.financialYear,
        departmentId:  record.departmentId,
      }, getIp(req), req.headers['user-agent']);

    return res.status(201).json({
      success: true,
      message: 'Record archived successfully.',
      data:    { archive: formatArchiveLog(archiveEntry) },
    });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/archive/log ─────────────────────────────────────────────────────
const getArchiveLog = async (req, res, next) => {
  try {
    const {
      department_id, financial_year, start_date, end_date,
      voucher_number, archived_by, vendor_name,
      page = 1, limit = 20,
    } = req.query;

    const skip  = (parseInt(page) - 1) * parseInt(limit);
    const where = {};

    if (req.user.role === 'hod_viewer') {
      where.departmentId = req.user.department_id;
    } else if (department_id) {
      where.departmentId = parseInt(department_id);
    }

    if (financial_year) where.financialYear = financial_year;
    if (start_date)     where.archiveDate   = { ...where.archiveDate, gte: start_date };
    if (end_date)       where.archiveDate   = { ...where.archiveDate, lte: end_date };
    if (voucher_number) where.voucherNumber = { contains: voucher_number, mode: 'insensitive' };
    if (vendor_name)    where.vendorName    = { contains: vendor_name,    mode: 'insensitive' };
    if (archived_by)    where.archivedBy    = parseInt(archived_by);

    const [total, entries] = await Promise.all([
      prisma.archiveLog.count({ where }),
      prisma.archiveLog.findMany({
        where,
        include:  LOG_INCLUDE,
        orderBy:  [{ archiveDate: 'desc' }, { archiveTime: 'desc' }],
        skip,
        take:     parseInt(limit),
      }),
    ]);

    return res.json({
      success: true,
      data: {
        entries: entries.map(formatArchiveLog),
        pagination: { total, page: parseInt(page), limit: parseInt(limit), totalPages: Math.ceil(total / parseInt(limit)) },
      },
    });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/archive/log/:id ─────────────────────────────────────────────────
const getArchiveLogEntry = async (req, res, next) => {
  try {
    const entry = await prisma.archiveLog.findUnique({
      where:   { id: parseInt(req.params.id) },
      include: LOG_INCLUDE,
    });

    if (!entry) {
      return res.status(404).json({ success: false, message: 'Archive log entry not found.' });
    }
    if (!canAccessDepartment(req.user, entry.departmentId)) {
      return res.status(403).json({ success: false, message: 'Access denied to this record.' });
    }

    return res.json({ success: true, data: { entry: formatArchiveLog(entry) } });
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/archive/flag-review ───────────────────────────────────────────
const flagForReview = async (req, res, next) => {
  try {
    const { master_record_id, remarks } = req.body;

    if (!master_record_id) {
      return res.status(400).json({ success: false, message: 'master_record_id is required.' });
    }

    const record = await prisma.masterRecord.findUnique({
      where: { id: parseInt(master_record_id) },
    });

    if (!record) {
      return res.status(404).json({ success: false, message: 'Master record not found.' });
    }
    if (!canAccessDepartment(req.user, record.departmentId)) {
      return res.status(403).json({ success: false, message: 'Access denied to this record.' });
    }
    if (record.isArchived) {
      return res.status(409).json({ success: false, message: 'Cannot flag an already archived record.' });
    }

    const flag = await prisma.$transaction(async (tx) => {
      const f = await tx.reviewFlag.create({
        data: {
          masterRecordId: record.id,
          markedBy:       req.user.id,
          markedByName:   req.user.full_name,
          remarks:        remarks ? String(remarks).trim() : null,
        },
      });
      await tx.masterRecord.update({
        where: { id: record.id },
        data:  { isFlaggedForReview: true },
      });
      return f;
    });

    logAudit(req.user.id, req.user.username, req.user.full_name, 'FLAG_REVIEW', 'review_flag',
      String(flag.id), { recordId: record.id, voucherNumber: record.voucherNumber },
      getIp(req), req.headers['user-agent']);

    return res.status(201).json({
      success: true,
      message: 'Record flagged for review.',
      data: {
        flag: {
          id:               flag.id,
          master_record_id: flag.masterRecordId,
          marked_by:        flag.markedBy,
          marked_by_name:   flag.markedByName,
          remarks:          flag.remarks,
          resolved:         flag.resolved,
          marked_at:        flag.markedAt,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/archive/review-flags ────────────────────────────────────────────
const getReviewFlags = async (req, res, next) => {
  try {
    const { department_id, resolved, page = 1, limit = 20 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const where = {};
    if (req.user.role !== 'super_admin') {
      where.masterRecord = { departmentId: req.user.department_id };
    } else if (department_id) {
      where.masterRecord = { departmentId: parseInt(department_id) };
    }
    if (resolved !== undefined && resolved !== '') {
      where.resolved = resolved === '1' || resolved === 'true';
    }

    const [total, flags] = await Promise.all([
      prisma.reviewFlag.count({ where }),
      prisma.reviewFlag.findMany({
        where,
        include: {
          masterRecord: {
            include: { department: { select: { name: true } } },
          },
        },
        orderBy: { markedAt: 'desc' },
        skip,
        take:    parseInt(limit),
      }),
    ]);

    return res.json({
      success: true,
      data: {
        flags: flags.map(f => ({
          id:               f.id,
          master_record_id: f.masterRecordId,
          marked_by:        f.markedBy,
          marked_by_name:   f.markedByName,
          remarks:          f.remarks,
          resolved:         f.resolved,
          marked_at:        f.markedAt,
          voucher_number:   f.masterRecord.voucherNumber,
          grn_number:       f.masterRecord.grnNumber,
          invoice_number:   f.masterRecord.invoiceNumber,
          vendor_name:      f.masterRecord.vendorName,
          amount:           f.masterRecord.amount,
          transaction_date: f.masterRecord.transactionDate,
          financial_year:   f.masterRecord.financialYear,
          department_id:    f.masterRecord.departmentId,
          department_name:  f.masterRecord.department?.name ?? null,
          is_archived:      f.masterRecord.isArchived,
        })),
        pagination: { total, page: parseInt(page), limit: parseInt(limit), totalPages: Math.ceil(total / parseInt(limit)) },
      },
    });
  } catch (err) {
    next(err);
  }
};

// ─── PUT /api/archive/review-flags/:id/resolve ────────────────────────────────
const resolveReviewFlag = async (req, res, next) => {
  try {
    const { id } = req.params;

    const flag = await prisma.reviewFlag.findUnique({
      where:   { id: parseInt(id) },
      include: { masterRecord: { select: { departmentId: true } } },
    });

    if (!flag) {
      return res.status(404).json({ success: false, message: 'Review flag not found.' });
    }
    if (!canAccessDepartment(req.user, flag.masterRecord.departmentId)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    if (flag.resolved) {
      return res.status(409).json({ success: false, message: 'Review flag is already resolved.' });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const f = await tx.reviewFlag.update({
        where: { id: parseInt(id) },
        data:  { resolved: true },
      });

      // Clear the flag on master record only when no other unresolved flags remain
      const unresolvedCount = await tx.reviewFlag.count({
        where: { masterRecordId: flag.masterRecordId, resolved: false, id: { not: parseInt(id) } },
      });
      if (unresolvedCount === 0) {
        await tx.masterRecord.update({
          where: { id: flag.masterRecordId },
          data:  { isFlaggedForReview: false },
        });
      }

      return f;
    });

    logAudit(req.user.id, req.user.username, req.user.full_name, 'FLAG_RESOLVE', 'review_flag',
      id, { flagId: id, recordId: flag.masterRecordId }, getIp(req), req.headers['user-agent']);

    return res.json({
      success: true,
      message: 'Review flag resolved.',
      data: {
        flag: {
          id:               updated.id,
          master_record_id: updated.masterRecordId,
          marked_by:        updated.markedBy,
          marked_by_name:   updated.markedByName,
          remarks:          updated.remarks,
          resolved:         updated.resolved,
          marked_at:        updated.markedAt,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

// ─── PATCH /api/archive/log/:id/location ─────────────────────────────────────
const updateLocation = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { archival_room_number, file_number, store_rack_details } = req.body;

    // archival_user needs explicit permission
    if (req.user.role === 'archival_user') {
      const u = await prisma.user.findUnique({
        where:  { id: req.user.id },
        select: { canEditArchive: true },
      });
      if (!u?.canEditArchive) {
        return res.status(403).json({
          success: false,
          message: 'Edit permission not granted. Ask your Super Admin to enable archive editing for your account.',
        });
      }
    }

    const entry = await prisma.archiveLog.findUnique({
      where:   { id: parseInt(id) },
      include: LOG_INCLUDE,
    });
    if (!entry) {
      return res.status(404).json({ success: false, message: 'Archive log entry not found.' });
    }
    if (!canAccessDepartment(req.user, entry.departmentId)) {
      return res.status(403).json({ success: false, message: 'Access denied to this record.' });
    }

    const updated = await prisma.archiveLog.update({
      where:   { id: parseInt(id) },
      data: {
        archivalRoomNumber: archival_room_number?.trim() || null,
        fileNumber:         file_number?.trim()         || null,
        storeRackDetails:   store_rack_details?.trim()  || null,
      },
      include: LOG_INCLUDE,
    });

    logAudit(req.user.id, req.user.username, req.user.full_name, 'LOCATION_UPDATE', 'archive_log',
      id, { archival_room_number, file_number, store_rack_details },
      getIp(req), req.headers['user-agent']);

    return res.json({ success: true, message: 'Physical location updated.', data: { entry: formatArchiveLog(updated) } });
  } catch (err) {
    next(err);
  }
};

// ─── DELETE /api/archive/log/:id ─────────────────────────────────────────────
const deleteArchiveEntry = async (req, res, next) => {
  try {
    const { id } = req.params;

    const entry = await prisma.archiveLog.findUnique({
      where:   { id: parseInt(id) },
      include: LOG_INCLUDE,
    });
    if (!entry) {
      return res.status(404).json({ success: false, message: 'Archive log entry not found.' });
    }

    await prisma.$transaction(async (tx) => {
      await tx.archiveLog.delete({ where: { id: parseInt(id) } });

      // Un-archive the master record so it can be re-archived
      const master = await tx.masterRecord.findUnique({ where: { id: entry.masterRecordId } });
      if (master) {
        await tx.masterRecord.update({
          where: { id: entry.masterRecordId },
          data:  { isArchived: false },
        });
      }
    });

    logAudit(req.user.id, req.user.username, req.user.full_name, 'ARCHIVE_DELETE', 'archive_log',
      id, {
        archiveLogId:  id,
        masterRecordId: entry.masterRecordId,
        voucherNumber: entry.voucherNumber,
        departmentId:  entry.departmentId,
      }, getIp(req), req.headers['user-agent']);

    return res.json({ success: true, message: 'Archived record deleted successfully.' });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  submitArchive, getArchiveLog, getArchiveLogEntry,
  flagForReview, getReviewFlags, resolveReviewFlag,
  updateLocation, deleteArchiveEntry,
};
