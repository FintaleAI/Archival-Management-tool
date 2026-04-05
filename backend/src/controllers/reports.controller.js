const ExcelJS = require('exceljs');
const { db, logAudit } = require('../config/database');
const { generateArchiveLogPdf, generateMonthlyReportPdf, generateEmployeePerformancePdf } = require('../services/pdf.service');

function getIp(req) {
  return req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || 'unknown';
}

function deptScope(user) {
  if (user.role === 'super_admin') return null; // no restriction
  return user.department_id;
}

// ─── GET /api/reports/monthly ─────────────────────────────────────────────────
const getMonthlyReport = (req, res, next) => {
  try {
    const { year, department_id, financial_year } = req.query;
    const conditions = [];
    const params = [];

    const scope = deptScope(req.user);
    if (scope !== null) {
      conditions.push('al.department_id = ?');
      params.push(scope);
    } else if (department_id) {
      conditions.push('al.department_id = ?');
      params.push(parseInt(department_id));
    }

    if (financial_year) {
      conditions.push('al.financial_year = ?');
      params.push(financial_year);
    }

    if (year) {
      conditions.push("strftime('%Y', al.archive_date) = ?");
      params.push(String(year));
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    // Monthly archived counts
    const monthlyCounts = db.prepare(`
      SELECT
        strftime('%Y-%m', al.archive_date) AS month,
        al.department_id,
        d.name AS department_name,
        COUNT(*) AS archived_count,
        SUM(al.amount) AS total_amount
      FROM archive_log al
      LEFT JOIN departments d ON d.id = al.department_id
      ${where}
      GROUP BY strftime('%Y-%m', al.archive_date), al.department_id
      ORDER BY month ASC, al.department_id ASC
    `).all(...params);

    // Pending (unarchived) records
    const pendingConditions = [];
    const pendingParams = [];

    if (scope !== null) {
      pendingConditions.push('m.department_id = ?');
      pendingParams.push(scope);
    } else if (department_id) {
      pendingConditions.push('m.department_id = ?');
      pendingParams.push(parseInt(department_id));
    }
    if (financial_year) {
      pendingConditions.push('m.financial_year = ?');
      pendingParams.push(financial_year);
    }

    const pendingWhere = pendingConditions.length ? `WHERE ${pendingConditions.join(' AND ')} AND m.is_archived = 0` : 'WHERE m.is_archived = 0';

    const pendingByDept = db.prepare(`
      SELECT m.department_id, d.name AS department_name,
             m.financial_year, COUNT(*) AS pending_count
      FROM master_records m
      LEFT JOIN departments d ON d.id = m.department_id
      ${pendingWhere}
      GROUP BY m.department_id, m.financial_year
      ORDER BY d.name ASC
    `).all(...pendingParams);

    const totalArchived = monthlyCounts.reduce((s, r) => s + r.archived_count, 0);
    const totalPending  = pendingByDept.reduce((s, r) => s + r.pending_count, 0);

    return res.json({
      success: true,
      data: {
        monthlyCounts,
        pendingByDepartment: pendingByDept,
        summary: { totalArchived, totalPending }
      }
    });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/reports/pending ──────────────────────────────────────────────────
const getPendingReport = (req, res, next) => {
  try {
    const { department_id, financial_year, page = 1, limit = 50 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const conditions = ['m.is_archived = 0'];
    const params = [];

    const scope = deptScope(req.user);
    if (scope !== null) {
      conditions.push('m.department_id = ?');
      params.push(scope);
    } else if (department_id) {
      conditions.push('m.department_id = ?');
      params.push(parseInt(department_id));
    }

    if (financial_year) {
      conditions.push('m.financial_year = ?');
      params.push(financial_year);
    }

    const where = `WHERE ${conditions.join(' AND ')}`;

    const total = db.prepare(`SELECT COUNT(*) AS cnt FROM master_records m ${where}`).get(...params).cnt;

    const records = db.prepare(`
      SELECT m.*, d.name AS department_name, d.code AS department_code,
             u.full_name AS uploaded_by_name
      FROM master_records m
      LEFT JOIN departments d ON d.id = m.department_id
      LEFT JOIN users u ON u.id = m.uploaded_by
      ${where}
      ORDER BY m.uploaded_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, parseInt(limit), offset);

    // Summary by dept/FY
    const summaryConditions = ['m.is_archived = 0'];
    const summaryParams = [...params];
    if (scope !== null) {
      // already included
    }
    const summaryWhere = `WHERE ${summaryConditions.join(' AND ')}`;

    const summary = db.prepare(`
      SELECT m.department_id, d.name AS department_name,
             m.financial_year, COUNT(*) AS count,
             SUM(m.amount) AS total_amount
      FROM master_records m
      LEFT JOIN departments d ON d.id = m.department_id
      ${summaryWhere}
      GROUP BY m.department_id, m.financial_year
      ORDER BY d.name ASC, m.financial_year ASC
    `).all();

    return res.json({
      success: true,
      data: {
        records,
        summary,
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

// ─── GET /api/reports/remarks ──────────────────────────────────────────────────
const getRemarksReport = (req, res, next) => {
  try {
    const { department_id, start_date, end_date, financial_year, page = 1, limit = 50 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const conditions = [];
    const params = [];

    const scope = deptScope(req.user);
    if (scope !== null) {
      conditions.push('al.department_id = ?');
      params.push(scope);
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

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const total = db.prepare(`SELECT COUNT(*) AS cnt FROM archive_log al ${where}`).get(...params).cnt;

    const entries = db.prepare(`
      SELECT al.id, al.archive_date, al.archive_time, al.voucher_number,
             al.grn_number, al.invoice_number, al.vendor_name, al.amount,
             al.financial_year, al.remarks, al.archived_by_name,
             d.name AS department_name
      FROM archive_log al
      LEFT JOIN departments d ON d.id = al.department_id
      ${where}
      ORDER BY al.archive_date DESC, al.archive_time DESC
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

// ─── GET /api/reports/user-activity ───────────────────────────────────────────
const getUserActivityReport = (req, res, next) => {
  try {
    const { user_id, start_date, end_date, department_id, page = 1, limit = 50 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const conditions = [];
    const params = [];

    const scope = deptScope(req.user);
    if (scope !== null) {
      conditions.push('al.department_id = ?');
      params.push(scope);
    } else if (department_id) {
      conditions.push('al.department_id = ?');
      params.push(parseInt(department_id));
    }

    if (user_id) {
      conditions.push('al.archived_by = ?');
      params.push(parseInt(user_id));
    }
    if (start_date) {
      conditions.push('al.archive_date >= ?');
      params.push(start_date);
    }
    if (end_date) {
      conditions.push('al.archive_date <= ?');
      params.push(end_date);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    // Per-user daily summary
    const total = db.prepare(`
      SELECT COUNT(DISTINCT al.archived_by || '|' || al.archive_date) AS cnt
      FROM archive_log al ${where}
    `).get(...params).cnt;

    const activity = db.prepare(`
      SELECT al.archived_by, al.archived_by_name,
             al.archive_date, al.department_id,
             d.name AS department_name,
             COUNT(*) AS records_archived,
             SUM(al.amount) AS total_amount
      FROM archive_log al
      LEFT JOIN departments d ON d.id = al.department_id
      ${where}
      GROUP BY al.archived_by, al.archive_date
      ORDER BY al.archive_date DESC, records_archived DESC
      LIMIT ? OFFSET ?
    `).all(...params, parseInt(limit), offset);

    // Overall per-user totals
    const userTotals = db.prepare(`
      SELECT al.archived_by, al.archived_by_name,
             COUNT(*) AS total_archived,
             SUM(al.amount) AS total_amount,
             MIN(al.archive_date) AS first_archive,
             MAX(al.archive_date) AS last_archive
      FROM archive_log al
      ${where}
      GROUP BY al.archived_by
      ORDER BY total_archived DESC
    `).all(...params);

    return res.json({
      success: true,
      data: {
        dailyActivity: activity,
        userTotals,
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

// ─── GET /api/reports/export/excel ────────────────────────────────────────────
const exportToExcel = async (req, res, next) => {
  try {
    const { department_id, financial_year, start_date, end_date, voucher_number } = req.query;
    const conditions = [];
    const params = [];

    const scope = deptScope(req.user);
    if (scope !== null) {
      conditions.push('al.department_id = ?');
      params.push(scope);
    } else if (department_id) {
      conditions.push('al.department_id = ?');
      params.push(parseInt(department_id));
    }

    if (financial_year) { conditions.push('al.financial_year = ?'); params.push(financial_year); }
    if (start_date)     { conditions.push('al.archive_date >= ?'); params.push(start_date); }
    if (end_date)       { conditions.push('al.archive_date <= ?'); params.push(end_date); }
    if (voucher_number) { conditions.push('al.voucher_number LIKE ?'); params.push(`%${voucher_number}%`); }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const rows = db.prepare(`
      SELECT al.*,
             d.name AS department_name
      FROM archive_log al
      LEFT JOIN departments d ON d.id = al.department_id
      ${where}
      ORDER BY al.archive_date DESC, al.archive_time DESC
    `).all(...params);

    // Build Excel workbook
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Archival Management Tool';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('Archive Log', {
      pageSetup: { orientation: 'landscape', fitToPage: true }
    });

    // ── Title Row ─────────────────────────────────────────────────────────────
    sheet.mergeCells('A1:P1');
    const titleCell = sheet.getCell('A1');
    titleCell.value = 'Archival Management Tool - Archive Log';
    titleCell.font = { bold: true, size: 14, color: { argb: 'FF1E3A5F' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(1).height = 28;

    // ── Generated Date ────────────────────────────────────────────────────────
    sheet.mergeCells('A2:P2');
    const metaCell = sheet.getCell('A2');
    metaCell.value = `Generated: ${new Date().toLocaleString('en-IN')}  |  Total Records: ${rows.length}`;
    metaCell.font = { size: 9, italic: true, color: { argb: 'FF5A6A7A' } };
    metaCell.alignment = { horizontal: 'right' };

    // ── Header Row ────────────────────────────────────────────────────────────
    const headers = [
      { header: '#',                key: '_index',         width: 5 },
      { header: 'Archive Date',     key: 'archive_date',   width: 14 },
      { header: 'Archive Time',     key: 'archive_time',   width: 12 },
      { header: 'Department',       key: 'department_name',width: 18 },
      { header: 'Financial Year',   key: 'financial_year', width: 14 },
      { header: 'Voucher Number',   key: 'voucher_number', width: 16 },
      { header: 'GRN Number',       key: 'grn_number',     width: 15 },
      { header: 'Invoice Number',   key: 'invoice_number', width: 16 },
      { header: 'Vendor Name',      key: 'vendor_name',    width: 24 },
      { header: 'Amount',           key: 'amount',         width: 14 },
      { header: 'Transaction Date', key: 'transaction_date', width: 16 },
      { header: 'Description',      key: 'description',    width: 30 },
      { header: 'Document Type',    key: 'document_type',  width: 16 },
      { header: 'Cost Center',      key: 'cost_center',    width: 14 },
      { header: 'GL Account',       key: 'gl_account',     width: 14 },
      { header: 'Remarks',          key: 'remarks',        width: 30 },
      { header: 'Archived By',      key: 'archived_by_name', width: 20 }
    ];

    // Apply column widths
    headers.forEach((col, idx) => {
      sheet.getColumn(idx + 1).width = col.width;
    });

    const headerRow = sheet.getRow(3);
    headerRow.height = 20;
    headers.forEach((col, idx) => {
      const cell = headerRow.getCell(idx + 1);
      cell.value = col.header;
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A5F' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF2C7BE5' } },
        bottom: { style: 'thin', color: { argb: 'FF2C7BE5' } },
        left: { style: 'thin', color: { argb: 'FF2C7BE5' } },
        right: { style: 'thin', color: { argb: 'FF2C7BE5' } }
      };
    });

    // ── Data Rows ─────────────────────────────────────────────────────────────
    rows.forEach((row, rowIdx) => {
      const dataRow = sheet.getRow(4 + rowIdx);
      const isEven = rowIdx % 2 === 0;
      const bgColor = isEven ? 'FFFFFFFF' : 'FFF0F4F8';

      const values = [
        rowIdx + 1,
        row.archive_date,
        row.archive_time,
        row.department_name,
        row.financial_year,
        row.voucher_number,
        row.grn_number,
        row.invoice_number,
        row.vendor_name,
        row.amount,
        row.transaction_date,
        row.description,
        row.document_type,
        row.cost_center,
        row.gl_account,
        row.remarks,
        row.archived_by_name
      ];

      values.forEach((val, colIdx) => {
        const cell = dataRow.getCell(colIdx + 1);
        cell.value = val !== null && val !== undefined ? val : '';
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgColor } };
        cell.font = { size: 9 };
        cell.border = {
          bottom: { style: 'hair', color: { argb: 'FFC8D6E5' } }
        };

        // Format amount column
        if (colIdx === 9 && val !== null && val !== '') {
          cell.numFmt = '#,##0.00';
          cell.alignment = { horizontal: 'right' };
        }
      });
    });

    // ── Auto-filter ───────────────────────────────────────────────────────────
    sheet.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3, column: headers.length } };

    // ── Freeze header rows ────────────────────────────────────────────────────
    sheet.views = [{ state: 'frozen', xSplit: 0, ySplit: 3 }];

    logAudit(req.user.id, req.user.username, req.user.full_name, 'EXPORT_EXCEL', 'archive_log',
      null, { filters: req.query, rowCount: rows.length }, getIp(req), req.headers['user-agent']);

    const today = new Date().toISOString().slice(0, 10);
    const filename = `archive_log_${today}.xlsx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/reports/export/pdf ─────────────────────────────────────────────
const exportToPdf = async (req, res, next) => {
  try {
    const { department_id, financial_year, start_date, end_date, voucher_number } = req.query;
    const conditions = [];
    const params = [];

    const scope = deptScope(req.user);
    if (scope !== null) {
      conditions.push('al.department_id = ?');
      params.push(scope);
    } else if (department_id) {
      conditions.push('al.department_id = ?');
      params.push(parseInt(department_id));
    }

    if (financial_year) { conditions.push('al.financial_year = ?'); params.push(financial_year); }
    if (start_date)     { conditions.push('al.archive_date >= ?'); params.push(start_date); }
    if (end_date)       { conditions.push('al.archive_date <= ?'); params.push(end_date); }
    if (voucher_number) { conditions.push('al.voucher_number LIKE ?'); params.push(`%${voucher_number}%`); }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const rows = db.prepare(`
      SELECT al.*,
             d.name AS department_name
      FROM archive_log al
      LEFT JOIN departments d ON d.id = al.department_id
      ${where}
      ORDER BY al.archive_date DESC, al.archive_time DESC
    `).all(...params);

    logAudit(req.user.id, req.user.username, req.user.full_name, 'EXPORT_PDF', 'archive_log',
      null, { filters: req.query, rowCount: rows.length }, getIp(req), req.headers['user-agent']);

    const pdfBuffer = await generateArchiveLogPdf(rows, req.query);

    const today = new Date().toISOString().slice(0, 10);
    const filename = `archive_log_${today}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/reports/generate-monthly-report ─────────────────────────────────
const generateMonthlyReport = async (req, res, next) => {
  try {
    const { month, year } = req.query;
    if (!month || !year) {
      return res.status(400).json({ success: false, message: 'month and year are required (e.g. month=11&year=2025)' });
    }
    const monthPad = String(month).padStart(2, '0');
    const period   = `${year}-${monthPad}`;

    // Summary by dept
    const summary = db.prepare(`
      SELECT al.department_id, d.name AS department_name, d.code AS department_code,
             COUNT(*) AS archived_count
      FROM archive_log al
      LEFT JOIN departments d ON d.id = al.department_id
      WHERE strftime('%Y-%m', al.archive_date) = ?
      GROUP BY al.department_id
      ORDER BY d.name ASC
    `).all(period);

    // All archive log rows for the period, ordered by dept then date
    const allRows = db.prepare(`
      SELECT al.*, d.name AS department_name, d.code AS department_code
      FROM archive_log al
      LEFT JOIN departments d ON d.id = al.department_id
      WHERE strftime('%Y-%m', al.archive_date) = ?
      ORDER BY al.department_id, al.archive_date, al.archive_time
    `).all(period);

    // Group by department
    const deptLogs = {};
    for (const row of allRows) {
      if (!deptLogs[row.department_id]) {
        deptLogs[row.department_id] = {
          name: row.department_name,
          code: row.department_code,
          rows: []
        };
      }
      deptLogs[row.department_id].rows.push(row);
    }

    logAudit(req.user.id, req.user.username, req.user.full_name, 'EXPORT_MONTHLY_REPORT', 'archive_log',
      null, { month, year }, getIp(req), req.headers['user-agent']);

    const pdfBuffer = await generateMonthlyReportPdf({
      month: monthPad, year, summary, deptLogs,
      generatedBy: req.user.full_name || req.user.username
    });

    const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const mName = MONTH_NAMES[parseInt(monthPad,10)-1];
    const filename = `Archival_Report_${mName}_${year}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/reports/employee-performance ────────────────────────────────────
const getEmployeePerformance = (req, res, next) => {
  try {
    const { month, year } = req.query;
    if (!month || !year) {
      return res.status(400).json({ success: false, message: 'month and year are required' });
    }
    const period = `${year}-${String(month).padStart(2,'0')}`;

    const scope = deptScope(req.user);
    const conditions = [`strftime('%Y-%m', al.archive_date) = ?`];
    const params     = [period];
    if (scope !== null) {
      conditions.push('al.department_id = ?');
      params.push(scope);
    }
    const where = `WHERE ${conditions.join(' AND ')}`;

    const employees = db.prepare(`
      SELECT
        al.archived_by,
        al.archived_by_name AS full_name,
        u.username,
        u.role,
        d.name AS department_name,
        COUNT(al.id)                                                          AS docs_archived,
        COUNT(DISTINCT al.department_id)                                      AS depts_covered,
        SUM(CASE WHEN al.remarks != '' AND al.remarks IS NOT NULL THEN 1 ELSE 0 END) AS with_remarks,
        MIN(al.archive_date)                                                  AS first_archive,
        MAX(al.archive_date)                                                  AS last_archive
      FROM archive_log al
      LEFT JOIN users u ON u.id = al.archived_by
      LEFT JOIN departments d ON d.id = u.department_id
      ${where}
      GROUP BY al.archived_by
      ORDER BY docs_archived DESC
    `).all(...params);

    // Overall totals for context
    const totalDocs = employees.reduce((s, e) => s + (e.docs_archived || 0), 0);
    const maxDocs   = employees.length > 0 ? (employees[0].docs_archived || 0) : 0;

    // Augment with performance_pct
    const result = employees.map((e, i) => ({
      ...e,
      rank: i + 1,
      performance_pct: maxDocs > 0 ? Math.round((e.docs_archived / maxDocs) * 100) : 0
    }));

    return res.json({
      success: true,
      data: { employees: result, totalDocs, month: String(month).padStart(2,'0'), year }
    });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/reports/employee-performance/pdf ────────────────────────────────
const exportEmployeePerformancePdf = async (req, res, next) => {
  try {
    const { month, year } = req.query;
    if (!month || !year) {
      return res.status(400).json({ success: false, message: 'month and year are required' });
    }
    const period = `${year}-${String(month).padStart(2,'0')}`;

    const scope = deptScope(req.user);
    const conditions = [`strftime('%Y-%m', al.archive_date) = ?`];
    const params     = [period];
    if (scope !== null) { conditions.push('al.department_id = ?'); params.push(scope); }
    const where = `WHERE ${conditions.join(' AND ')}`;

    const employees = db.prepare(`
      SELECT al.archived_by, al.archived_by_name AS full_name, u.username, u.role,
             d.name AS department_name,
             COUNT(al.id) AS docs_archived,
             COUNT(DISTINCT al.department_id) AS depts_covered,
             SUM(CASE WHEN al.remarks != '' AND al.remarks IS NOT NULL THEN 1 ELSE 0 END) AS with_remarks,
             MIN(al.archive_date) AS first_archive, MAX(al.archive_date) AS last_archive
      FROM archive_log al
      LEFT JOIN users u ON u.id = al.archived_by
      LEFT JOIN departments d ON d.id = u.department_id
      ${where}
      GROUP BY al.archived_by
      ORDER BY docs_archived DESC
    `).all(...params);

    logAudit(req.user.id, req.user.username, req.user.full_name, 'EXPORT_EMP_PERFORMANCE_PDF', 'archive_log',
      null, { month, year }, getIp(req), req.headers['user-agent']);

    const pdfBuffer = await generateEmployeePerformancePdf({
      month: String(month).padStart(2,'0'), year, employees,
      generatedBy: req.user.full_name || req.user.username
    });

    const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const mName = MONTH_NAMES[parseInt(month,10)-1];
    const filename = `Employee_Performance_${mName}_${year}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getMonthlyReport,
  getPendingReport,
  getRemarksReport,
  getUserActivityReport,
  exportToExcel,
  exportToPdf,
  generateMonthlyReport,
  getEmployeePerformance,
  exportEmployeePerformancePdf
};
