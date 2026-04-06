/**
 * Shared DB utilities for Prisma-based controllers.
 *
 * - logAudit  : fire-and-forget audit log writer (never blocks a response)
 * - formatUser : maps a Prisma User (+ optional relation) → snake_case API shape
 * - formatDept : maps a Prisma Department (+ optional _count) → snake_case API shape
 */

const prisma = require('../config/prisma');

// ─── Audit log ────────────────────────────────────────────────────────────────
/**
 * Writes one audit_log row.  Never throws — a logging failure must not crash
 * the main request.
 */
function logAudit(userId, username, fullName, action, entityType, entityId, details, ipAddress, userAgent) {
  prisma.auditLog
    .create({
      data: {
        userId:     userId  || null,
        username:   username || null,
        fullName:   fullName || null,
        action,
        entityType: entityType || null,
        entityId:   entityId != null ? String(entityId) : null,
        details:    details
          ? (typeof details === 'string' ? details : JSON.stringify(details))
          : null,
        ipAddress:  ipAddress  || null,
        userAgent:  userAgent  || null,
      },
    })
    .catch(err => console.error('Audit log error:', err.message));
}

// ─── Model formatters ─────────────────────────────────────────────────────────

/**
 * Converts a Prisma User record (with optional `.department` include) to the
 * snake_case shape the frontend and existing tests expect.
 */
function formatUser(user) {
  if (!user) return null;
  return {
    id:             user.id,
    username:       user.username,
    email:          user.email,
    full_name:      user.fullName,
    role:           user.role,
    department_id:  user.departmentId,
    department_name: user.department?.name  ?? null,
    department_code: user.department?.code  ?? null,
    is_active:      user.isActive,
    can_edit_archive: user.canEditArchive,
    last_login:     user.lastLogin,
    created_at:     user.createdAt,
    updated_at:     user.updatedAt,
  };
}

/**
 * Converts a Prisma Department record (with optional `_count` include) to the
 * snake_case shape the frontend expects.
 */
function formatDept(dept) {
  if (!dept) return null;
  return {
    id:          dept.id,
    name:        dept.name,
    code:        dept.code,
    description: dept.description,
    is_active:   dept.isActive,
    created_at:  dept.createdAt,
    user_count:  dept._count?.users ?? 0,
  };
}

/**
 * Converts a Prisma ArchiveLog record (with optional `.department` include) to
 * the snake_case shape controllers and the frontend expect.
 */
function formatArchiveLog(entry) {
  if (!entry) return null;
  return {
    id:                   entry.id,
    master_record_id:     entry.masterRecordId,
    department_id:        entry.departmentId,
    department_name:      entry.department?.name ?? null,
    financial_year:       entry.financialYear,
    voucher_number:       entry.voucherNumber,
    grn_number:           entry.grnNumber,
    invoice_number:       entry.invoiceNumber,
    invoice_date:         entry.invoiceDate,
    vendor_name:          entry.vendorName,
    vendor_code:          entry.vendorCode,
    po_number:            entry.poNumber,
    amount:               entry.amount,
    transaction_date:     entry.transactionDate,
    description:          entry.description,
    document_type:        entry.documentType,
    cost_center:          entry.costCenter,
    gl_account:           entry.glAccount,
    remarks:              entry.remarks,
    archival_room_number: entry.archivalRoomNumber,
    file_number:          entry.fileNumber,
    store_rack_details:   entry.storeRackDetails,
    archived_by:          entry.archivedBy,
    archived_by_name:     entry.archivedByName,
    archive_date:         entry.archiveDate,
    archive_time:         entry.archiveTime,
    archived_at:          entry.archivedAt,
  };
}

/**
 * Converts a Prisma MasterRecord (with optional relations) to the snake_case
 * shape controllers return.
 */
function formatRecord(r) {
  if (!r) return null;
  let status = 'pending';
  if (r.isArchived)           status = 'archived';
  else if (r.isFlaggedForReview) status = 'under_review';

  return {
    id:                    r.id,
    department_id:         r.departmentId,
    department_name:       r.department?.name ?? null,
    department_code:       r.department?.code ?? null,
    financial_year:        r.financialYear,
    voucher_number:        r.voucherNumber,
    grn_number:            r.grnNumber,
    invoice_number:        r.invoiceNumber,
    invoice_date:          r.invoiceDate,
    vendor_name:           r.vendorName,
    vendor_code:           r.vendorCode,
    po_number:             r.poNumber,
    amount:                r.amount,
    transaction_date:      r.transactionDate,
    description:           r.description,
    document_type:         r.documentType,
    cost_center:           r.costCenter,
    gl_account:            r.glAccount,
    is_archived:           r.isArchived,
    is_flagged_for_review: r.isFlaggedForReview,
    uploaded_by:           r.uploadedBy,
    uploaded_by_name:      r.uploader?.fullName ?? null,
    uploaded_at:           r.uploadedAt,
    batch_id:              r.batchId,
    status,
  };
}

module.exports = { logAudit, formatUser, formatDept, formatArchiveLog, formatRecord };
