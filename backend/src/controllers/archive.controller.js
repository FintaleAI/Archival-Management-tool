const { db, logAudit } = require('../config/database');

function getIp(req) {
  return req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || 'unknown';
}

function canAccessDepartment(user, departmentId) {
  // super_admin, controller_admin, and archival_user can work across any department
  if (['super_admin', 'controller_admin', 'archival_user'].includes(user.role)) return true;
  return user.department_id === parseInt(departmentId);
}

// Get current date and time strings
function getNow() {
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  return { date, time };
}

// ─── POST /api/archive/submit ─────────────────────────────────────────────────
const submitArchive = (req, res, next) => {
  try {
    const { master_record_id, remarks, archival_room_number, file_number, store_rack_details } = req.body;

    if (!master_record_id) {
      return res.status(400).json({ success: false, message: 'master_record_id is required.' });
    }
    // Fetch the master record
    const record = db.prepare(`
      SELECT m.*, d.name AS department_name
      FROM master_records m
      LEFT JOIN departments d ON d.id = m.department_id
      WHERE m.id = ?
    `).get(parseInt(master_record_id));

    if (!record) {
      return res.status(404).json({ success: false, message: 'Master record not found.' });
    }

    // Department scope check
    if (!canAccessDepartment(req.user, record.department_id)) {
      return res.status(403).json({ success: false, message: 'Access denied to this record.' });
    }

    // Check if already archived
    if (record.is_archived === 1) {
      return res.status(409).json({ success: false, message: 'Record already archived.' });
    }

    const { date: archiveDate, time: archiveTime } = getNow();

    // Execute as a transaction
    const archiveTx = db.transaction(() => {
      // Mark master record as archived
      db.prepare(`
        UPDATE master_records SET is_archived = 1 WHERE id = ?
      `).run(record.id);

      // Insert into archive_log
      const insertResult = db.prepare(`
        INSERT INTO archive_log
          (master_record_id, department_id, financial_year, voucher_number, grn_number,
           invoice_number, invoice_date, vendor_name, vendor_code, po_number,
           amount, transaction_date, description,
           document_type, cost_center, gl_account,
           remarks, archival_room_number, file_number, store_rack_details,
           archived_by, archived_by_name, archive_date, archive_time)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        record.id,
        record.department_id,
        record.financial_year,
        record.voucher_number,
        record.grn_number,
        record.invoice_number,
        record.invoice_date || null,
        record.vendor_name,
        record.vendor_code || null,
        record.po_number || null,
        record.amount,
        record.transaction_date,
        record.description,
        record.document_type,
        record.cost_center,
        record.gl_account,
        String(remarks || '').trim(),  // always a string, never null (handles NOT NULL constraint)
        archival_room_number?.trim() || null,
        file_number?.trim() || null,
        store_rack_details?.trim() || null,
        req.user.id,
        req.user.full_name,
        archiveDate,
        archiveTime
      );

      return insertResult.lastInsertRowid;
    });

    const archiveLogId = archiveTx();

    // Fetch the created archive_log entry
    const archiveEntry = db.prepare(`
      SELECT al.*, d.name AS department_name
      FROM archive_log al
      LEFT JOIN departments d ON d.id = al.department_id
      WHERE al.id = ?
    `).get(archiveLogId);

    logAudit(req.user.id, req.user.username, req.user.full_name, 'ARCHIVE_SUBMIT', 'archive_log',
      String(archiveLogId), {
        recordId: record.id,
        voucherNumber: record.voucher_number,
        financialYear: record.financial_year,
        departmentId: record.department_id
      }, getIp(req), req.headers['user-agent']);

    return res.status(201).json({
      success: true,
      message: 'Record archived successfully.',
      data: { archive: archiveEntry }
    });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/archive/log ─────────────────────────────────────────────────────
const getArchiveLog = (req, res, next) => {
  try {
    const {
      department_id, financial_year, start_date, end_date,
      voucher_number, archived_by, vendor_name,
      page = 1, limit = 20
    } = req.query;

    const offset = (parseInt(page) - 1) * parseInt(limit);
    const conditions = [];
    const params = [];

    // Department scoping:
    // hod_viewer → always locked to own department
    // archival_user / controller_admin / super_admin → can filter by any department
    if (req.user.role === 'hod_viewer') {
      conditions.push('al.department_id = ?');
      params.push(req.user.department_id);
    } else if (department_id) {
      conditions.push('al.department_id = ?');
      params.push(parseInt(department_id));
    }

    if (financial_year) {
      conditions.push('al.financial_year = ?');
      params.push(financial_year);
    }
    if (start_date) {
      conditions.push('al.archive_date >= ?');
      params.push(start_date);
    }
    if (end_date) {
      conditions.push('al.archive_date <= ?');
      params.push(end_date);
    }
    if (voucher_number) {
      conditions.push('al.voucher_number LIKE ?');
      params.push(`%${voucher_number}%`);
    }
    if (vendor_name) {
      conditions.push('al.vendor_name LIKE ?');
      params.push(`%${vendor_name}%`);
    }
    if (archived_by) {
      conditions.push('al.archived_by = ?');
      params.push(parseInt(archived_by));
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const total = db.prepare(`
      SELECT COUNT(*) AS cnt FROM archive_log al ${where}
    `).get(...params).cnt;

    const entries = db.prepare(`
      SELECT al.*,
             d.name AS department_name, d.code AS department_code,
             u.username AS archived_by_username
      FROM archive_log al
      LEFT JOIN departments d ON d.id = al.department_id
      LEFT JOIN users u ON u.id = al.archived_by
      ${where}
      ORDER BY al.archived_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, parseInt(limit), offset);

    return res.json({
      success: true,
      data: {
        entries,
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

// ─── GET /api/archive/log/:id ─────────────────────────────────────────────────
const getArchiveLogEntry = (req, res, next) => {
  try {
    const entry = db.prepare(`
      SELECT al.*,
             d.name AS department_name, d.code AS department_code,
             u.username AS archived_by_username, u.email AS archived_by_email
      FROM archive_log al
      LEFT JOIN departments d ON d.id = al.department_id
      LEFT JOIN users u ON u.id = al.archived_by
      WHERE al.id = ?
    `).get(parseInt(req.params.id));

    if (!entry) {
      return res.status(404).json({ success: false, message: 'Archive log entry not found.' });
    }

    if (!canAccessDepartment(req.user, entry.department_id)) {
      return res.status(403).json({ success: false, message: 'Access denied to this record.' });
    }

    return res.json({ success: true, data: { entry } });
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/archive/flag-review ───────────────────────────────────────────
const flagForReview = (req, res, next) => {
  try {
    const { master_record_id, remarks } = req.body;

    if (!master_record_id) {
      return res.status(400).json({ success: false, message: 'master_record_id is required.' });
    }

    const record = db.prepare(`
      SELECT m.*, d.name AS department_name
      FROM master_records m
      LEFT JOIN departments d ON d.id = m.department_id
      WHERE m.id = ?
    `).get(parseInt(master_record_id));

    if (!record) {
      return res.status(404).json({ success: false, message: 'Master record not found.' });
    }

    if (!canAccessDepartment(req.user, record.department_id)) {
      return res.status(403).json({ success: false, message: 'Access denied to this record.' });
    }

    if (record.is_archived === 1) {
      return res.status(409).json({ success: false, message: 'Cannot flag an already archived record.' });
    }

    const flagTx = db.transaction(() => {
      // Insert review flag
      const insertResult = db.prepare(`
        INSERT INTO review_flags (master_record_id, marked_by, marked_by_name, remarks, resolved)
        VALUES (?, ?, ?, ?, 0)
      `).run(
        record.id,
        req.user.id,
        req.user.full_name,
        remarks ? String(remarks).trim() : null
      );

      // Update master record
      db.prepare(`
        UPDATE master_records SET is_flagged_for_review = 1 WHERE id = ?
      `).run(record.id);

      return insertResult.lastInsertRowid;
    });

    const flagId = flagTx();

    const flag = db.prepare('SELECT * FROM review_flags WHERE id = ?').get(flagId);

    logAudit(req.user.id, req.user.username, req.user.full_name, 'FLAG_REVIEW', 'review_flag',
      String(flagId), {
        recordId: record.id,
        voucherNumber: record.voucher_number
      }, getIp(req), req.headers['user-agent']);

    return res.status(201).json({
      success: true,
      message: 'Record flagged for review.',
      data: { flag }
    });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/archive/review-flags ────────────────────────────────────────────
const getReviewFlags = (req, res, next) => {
  try {
    const { department_id, resolved, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const conditions = [];
    const params = [];

    // Non-super-admin sees only their department
    if (req.user.role !== 'super_admin') {
      conditions.push('m.department_id = ?');
      params.push(req.user.department_id);
    } else if (department_id) {
      conditions.push('m.department_id = ?');
      params.push(parseInt(department_id));
    }

    if (resolved !== undefined && resolved !== '') {
      conditions.push('rf.resolved = ?');
      params.push(parseInt(resolved));
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const total = db.prepare(`
      SELECT COUNT(*) AS cnt
      FROM review_flags rf
      JOIN master_records m ON m.id = rf.master_record_id
      ${where}
    `).get(...params).cnt;

    const flags = db.prepare(`
      SELECT rf.*,
             m.voucher_number, m.grn_number, m.invoice_number,
             m.vendor_name, m.amount, m.transaction_date, m.financial_year,
             m.department_id, m.is_archived,
             d.name AS department_name
      FROM review_flags rf
      JOIN master_records m ON m.id = rf.master_record_id
      LEFT JOIN departments d ON d.id = m.department_id
      ${where}
      ORDER BY rf.marked_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, parseInt(limit), offset);

    return res.json({
      success: true,
      data: {
        flags,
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

// ─── PUT /api/archive/review-flags/:id/resolve ────────────────────────────────
const resolveReviewFlag = (req, res, next) => {
  try {
    const { id } = req.params;

    const flag = db.prepare(`
      SELECT rf.*, m.department_id
      FROM review_flags rf
      JOIN master_records m ON m.id = rf.master_record_id
      WHERE rf.id = ?
    `).get(parseInt(id));

    if (!flag) {
      return res.status(404).json({ success: false, message: 'Review flag not found.' });
    }

    if (!canAccessDepartment(req.user, flag.department_id)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    if (flag.resolved === 1) {
      return res.status(409).json({ success: false, message: 'Review flag is already resolved.' });
    }

    db.transaction(() => {
      db.prepare('UPDATE review_flags SET resolved = 1 WHERE id = ?').run(parseInt(id));
      // Only clear the flag on master record if no other unresolved flags exist
      const unresolvedCount = db.prepare(`
        SELECT COUNT(*) AS cnt FROM review_flags
        WHERE master_record_id = ? AND resolved = 0 AND id != ?
      `).get(flag.master_record_id, parseInt(id)).cnt;

      if (unresolvedCount === 0) {
        db.prepare('UPDATE master_records SET is_flagged_for_review = 0 WHERE id = ?')
          .run(flag.master_record_id);
      }
    })();

    logAudit(req.user.id, req.user.username, req.user.full_name, 'FLAG_RESOLVE', 'review_flag',
      id, { flagId: id, recordId: flag.master_record_id }, getIp(req), req.headers['user-agent']);

    const updated = db.prepare('SELECT * FROM review_flags WHERE id = ?').get(parseInt(id));

    return res.json({ success: true, message: 'Review flag resolved.', data: { flag: updated } });
  } catch (err) {
    next(err);
  }
};

// ─── PATCH /api/archive/log/:id/location ─────────────────────────────────────
// Update physical location on an existing archive log entry.
// super_admin + controller_admin: always allowed.
// archival_user: allowed only if their can_edit_archive = 1.
// hod_viewer: never allowed (blocked at route level).
const updateLocation = (req, res, next) => {
  try {
    const { id } = req.params;
    const { archival_room_number, file_number, store_rack_details } = req.body;

    // Archival user permission gate
    if (req.user.role === 'archival_user') {
      const userRow = db.prepare('SELECT can_edit_archive FROM users WHERE id = ?').get(req.user.id);
      if (!userRow || !userRow.can_edit_archive) {
        return res.status(403).json({
          success: false,
          message: 'Edit permission not granted. Ask your Super Admin to enable archive editing for your account.'
        });
      }
    }

    const entry = db.prepare(`
      SELECT al.*, d.name AS department_name
      FROM archive_log al
      LEFT JOIN departments d ON d.id = al.department_id
      WHERE al.id = ?
    `).get(parseInt(id));

    if (!entry) {
      return res.status(404).json({ success: false, message: 'Archive log entry not found.' });
    }

    if (!canAccessDepartment(req.user, entry.department_id)) {
      return res.status(403).json({ success: false, message: 'Access denied to this record.' });
    }

    db.prepare(`
      UPDATE archive_log
      SET archival_room_number = ?, file_number = ?, store_rack_details = ?
      WHERE id = ?
    `).run(
      archival_room_number?.trim() || null,
      file_number?.trim() || null,
      store_rack_details?.trim() || null,
      parseInt(id)
    );

    const updated = db.prepare(`
      SELECT al.*, d.name AS department_name
      FROM archive_log al
      LEFT JOIN departments d ON d.id = al.department_id
      WHERE al.id = ?
    `).get(parseInt(id));

    logAudit(req.user.id, req.user.username, req.user.full_name, 'LOCATION_UPDATE', 'archive_log',
      id, { archival_room_number, file_number, store_rack_details }, getIp(req), req.headers['user-agent']);

    return res.json({ success: true, message: 'Physical location updated.', data: { entry: updated } });
  } catch (err) {
    next(err);
  }
};

// ─── DELETE /api/archive/log/:id ─────────────────────────────────────────────
// Super admin only. Removes archive log entry and un-archives the master record.
const deleteArchiveEntry = (req, res, next) => {
  try {
    const { id } = req.params;

    const entry = db.prepare(`
      SELECT al.*, d.name AS department_name
      FROM archive_log al
      LEFT JOIN departments d ON d.id = al.department_id
      WHERE al.id = ?
    `).get(parseInt(id));

    if (!entry) {
      return res.status(404).json({ success: false, message: 'Archive log entry not found.' });
    }

    const deleteTx = db.transaction(() => {
      // Remove the archive log entry
      db.prepare('DELETE FROM archive_log WHERE id = ?').run(parseInt(id));

      // If master record still exists, un-archive it so it can be re-archived
      const masterRecord = db.prepare('SELECT id FROM master_records WHERE id = ?').get(entry.master_record_id);
      if (masterRecord) {
        db.prepare('UPDATE master_records SET is_archived = 0 WHERE id = ?').run(entry.master_record_id);
      }
    });

    deleteTx();

    logAudit(req.user.id, req.user.username, req.user.full_name, 'ARCHIVE_DELETE', 'archive_log',
      id, {
        archiveLogId: id,
        masterRecordId: entry.master_record_id,
        voucherNumber: entry.voucher_number,
        departmentId: entry.department_id
      }, getIp(req), req.headers['user-agent']);

    return res.json({ success: true, message: 'Archived record deleted successfully.' });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  submitArchive,
  getArchiveLog,
  getArchiveLogEntry,
  flagForReview,
  getReviewFlags,
  resolveReviewFlag,
  updateLocation,
  deleteArchiveEntry
};
