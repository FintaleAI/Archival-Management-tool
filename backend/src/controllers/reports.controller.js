const { Prisma } = require('@prisma/client');
const ExcelJS = require('exceljs');
const prisma   = require('../config/prisma');
const { logAudit } = require('../utils/dbUtils');
const { generateArchiveLogPdf, generateMonthlyReportPdf, generateEmployeePerformancePdf } = require('../services/pdf.service');

function getIp(req) {
  return req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || 'unknown';
}

function deptScope(user) {
  return user.role === 'super_admin' ? null : user.department_id;
}

// archive_date is stored as TEXT "YYYY-MM-DD", so LEFT() extracts year/month safely in PostgreSQL.

function buildArchiveWhere(scope, departmentId, financialYear, startDate, endDate, year, voucherNumber) {
  const conditions = [];
  if (scope !== null)  conditions.push(Prisma.sql`al.department_id = ${scope}`);
  else if (departmentId) conditions.push(Prisma.sql`al.department_id = ${parseInt(departmentId)}`);
  if (financialYear)   conditions.push(Prisma.sql`al.financial_year = ${financialYear}`);
  if (startDate)       conditions.push(Prisma.sql`al.archive_date >= ${startDate}`);
  if (endDate)         conditions.push(Prisma.sql`al.archive_date <= ${endDate}`);
  if (year)            conditions.push(Prisma.sql`LEFT(al.archive_date, 4) = ${String(year)}`);
  if (voucherNumber)   conditions.push(Prisma.sql`al.voucher_number ILIKE ${'%' + voucherNumber + '%'}`);
  return conditions.length
    ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`
    : Prisma.empty;
}

// ─── GET /api/reports/monthly ─────────────────────────────────────────────────
const getMonthlyReport = async (req, res, next) => {
  try {
    const { year, department_id, financial_year } = req.query;
    const scope = deptScope(req.user);

    const where = buildArchiveWhere(scope, department_id, financial_year, null, null, year, null);

    const monthlyCounts = await prisma.$queryRaw`
      SELECT
        LEFT(al.archive_date, 7)    AS month,
        al.department_id::integer   AS department_id,
        d.name                      AS department_name,
        COUNT(*)::integer           AS archived_count,
        SUM(al.amount)              AS total_amount
      FROM archive_log al
      LEFT JOIN departments d ON d.id = al.department_id
      ${where}
      GROUP BY LEFT(al.archive_date, 7), al.department_id, d.name
      ORDER BY month ASC, al.department_id ASC
    `;

    // Pending records
    const pendingConds = [];
    if (scope !== null)      pendingConds.push(Prisma.sql`m.department_id = ${scope}`);
    else if (department_id)  pendingConds.push(Prisma.sql`m.department_id = ${parseInt(department_id)}`);
    if (financial_year)      pendingConds.push(Prisma.sql`m.financial_year = ${financial_year}`);
    pendingConds.push(Prisma.sql`m.is_archived = false`);
    const pendingWhere = Prisma.sql`WHERE ${Prisma.join(pendingConds, ' AND ')}`;

    const pendingByDept = await prisma.$queryRaw`
      SELECT
        m.department_id::integer AS department_id,
        d.name                   AS department_name,
        m.financial_year,
        COUNT(*)::integer        AS pending_count
      FROM master_records m
      LEFT JOIN departments d ON d.id = m.department_id
      ${pendingWhere}
      GROUP BY m.department_id, d.name, m.financial_year
      ORDER BY d.name ASC
    `;

    const totalArchived = monthlyCounts.reduce((s, r) => s + (r.archived_count ?? 0), 0);
    const totalPending  = pendingByDept.reduce((s, r) => s + (r.pending_count ?? 0), 0);

    return res.json({
      success: true,
      data: { monthlyCounts, pendingByDepartment: pendingByDept, summary: { totalArchived, totalPending } },
    });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/reports/pending ──────────────────────────────────────────────────
const getPendingReport = async (req, res, next) => {
  try {
    const { department_id, financial_year, page = 1, limit = 50 } = req.query;
    const skip  = (parseInt(page) - 1) * parseInt(limit);
    const scope = deptScope(req.user);

    const where = {};
    where.isArchived = false;
    if (scope !== null)     where.departmentId = scope;
    else if (department_id) where.departmentId = parseInt(department_id);
    if (financial_year)     where.financialYear = financial_year;

    const [total, records] = await Promise.all([
      prisma.masterRecord.count({ where }),
      prisma.masterRecord.findMany({
        where,
        include:  {
          department: { select: { name: true, code: true } },
          uploader:   { select: { fullName: true } },
        },
        orderBy:  { uploadedAt: 'desc' },
        skip,
        take:     parseInt(limit),
      }),
    ]);

    // Summary by dept/FY — raw for GROUP BY
    const summaryWhere = Prisma.sql`WHERE m.is_archived = false`;
    const summary = await prisma.$queryRaw`
      SELECT
        m.department_id::integer AS department_id,
        d.name                   AS department_name,
        m.financial_year,
        COUNT(*)::integer        AS count,
        SUM(m.amount)            AS total_amount
      FROM master_records m
      LEFT JOIN departments d ON d.id = m.department_id
      ${summaryWhere}
      GROUP BY m.department_id, d.name, m.financial_year
      ORDER BY d.name ASC, m.financial_year ASC
    `;

    return res.json({
      success: true,
      data: {
        records: records.map(r => ({
          id:              r.id,
          department_id:   r.departmentId,
          department_name: r.department?.name ?? null,
          department_code: r.department?.code ?? null,
          financial_year:  r.financialYear,
          voucher_number:  r.voucherNumber,
          vendor_name:     r.vendorName,
          amount:          r.amount,
          uploaded_by_name: r.uploader?.fullName ?? null,
          uploaded_at:     r.uploadedAt,
        })),
        summary,
        pagination: { total, page: parseInt(page), limit: parseInt(limit), totalPages: Math.ceil(total / parseInt(limit)) },
      },
    });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/reports/remarks ──────────────────────────────────────────────────
const getRemarksReport = async (req, res, next) => {
  try {
    const { department_id, start_date, end_date, financial_year, page = 1, limit = 50 } = req.query;
    const skip  = (parseInt(page) - 1) * parseInt(limit);
    const scope = deptScope(req.user);

    const where = {};
    if (scope !== null)     where.departmentId = scope;
    else if (department_id) where.departmentId = parseInt(department_id);
    if (financial_year)     where.financialYear = financial_year;
    if (start_date)         where.archiveDate = { ...where.archiveDate, gte: start_date };
    if (end_date)           where.archiveDate = { ...where.archiveDate, lte: end_date };

    const [total, entries] = await Promise.all([
      prisma.archiveLog.count({ where }),
      prisma.archiveLog.findMany({
        where,
        select: {
          id: true, archiveDate: true, archiveTime: true, voucherNumber: true,
          grnNumber: true, invoiceNumber: true, vendorName: true, amount: true,
          financialYear: true, remarks: true, archivedByName: true,
          department: { select: { name: true } },
        },
        orderBy: [{ archiveDate: 'desc' }, { archiveTime: 'desc' }],
        skip,
        take:    parseInt(limit),
      }),
    ]);

    return res.json({
      success: true,
      data: {
        entries: entries.map(e => ({
          id:               e.id,
          archive_date:     e.archiveDate,
          archive_time:     e.archiveTime,
          voucher_number:   e.voucherNumber,
          grn_number:       e.grnNumber,
          invoice_number:   e.invoiceNumber,
          vendor_name:      e.vendorName,
          amount:           e.amount,
          financial_year:   e.financialYear,
          remarks:          e.remarks,
          archived_by_name: e.archivedByName,
          department_name:  e.department?.name ?? null,
        })),
        pagination: { total, page: parseInt(page), limit: parseInt(limit), totalPages: Math.ceil(total / parseInt(limit)) },
      },
    });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/reports/user-activity ───────────────────────────────────────────
const getUserActivityReport = async (req, res, next) => {
  try {
    const { user_id, start_date, end_date, department_id, page = 1, limit = 50 } = req.query;
    const skip  = (parseInt(page) - 1) * parseInt(limit);
    const scope = deptScope(req.user);

    const conditions = [];
    if (scope !== null)     conditions.push(Prisma.sql`al.department_id = ${scope}`);
    else if (department_id) conditions.push(Prisma.sql`al.department_id = ${parseInt(department_id)}`);
    if (user_id)            conditions.push(Prisma.sql`al.archived_by = ${parseInt(user_id)}`);
    if (start_date)         conditions.push(Prisma.sql`al.archive_date >= ${start_date}`);
    if (end_date)           conditions.push(Prisma.sql`al.archive_date <= ${end_date}`);

    const where = conditions.length
      ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`
      : Prisma.empty;

    // Count distinct (archived_by, archive_date) pairs
    const countRows = await prisma.$queryRaw`
      SELECT COUNT(DISTINCT CONCAT(al.archived_by::text, '|', al.archive_date))::integer AS cnt
      FROM archive_log al ${where}
    `;
    const total = countRows[0]?.cnt ?? 0;

    const activity = await prisma.$queryRaw`
      SELECT
        al.archived_by::integer   AS archived_by,
        al.archived_by_name,
        al.archive_date,
        al.department_id::integer AS department_id,
        d.name                    AS department_name,
        COUNT(*)::integer         AS records_archived,
        SUM(al.amount)            AS total_amount
      FROM archive_log al
      LEFT JOIN departments d ON d.id = al.department_id
      ${where}
      GROUP BY al.archived_by, al.archived_by_name, al.archive_date, al.department_id, d.name
      ORDER BY al.archive_date DESC, records_archived DESC
      LIMIT ${parseInt(limit)} OFFSET ${skip}
    `;

    const userTotals = await prisma.$queryRaw`
      SELECT
        al.archived_by::integer AS archived_by,
        al.archived_by_name,
        COUNT(*)::integer       AS total_archived,
        SUM(al.amount)          AS total_amount,
        MIN(al.archive_date)    AS first_archive,
        MAX(al.archive_date)    AS last_archive
      FROM archive_log al
      ${where}
      GROUP BY al.archived_by, al.archived_by_name
      ORDER BY total_archived DESC
    `;

    return res.json({
      success: true,
      data: {
        dailyActivity: activity,
        userTotals,
        pagination: { total, page: parseInt(page), limit: parseInt(limit), totalPages: Math.ceil(total / parseInt(limit)) },
      },
    });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/reports/export/excel ────────────────────────────────────────────
const exportToExcel = async (req, res, next) => {
  try {
    const { department_id, financial_year, start_date, end_date, voucher_number } = req.query;
    const scope = deptScope(req.user);
    const where = buildArchiveWhere(scope, department_id, financial_year, start_date, end_date, null, voucher_number);

    const rows = await prisma.$queryRaw`
      SELECT al.*, d.name AS department_name
      FROM archive_log al
      LEFT JOIN departments d ON d.id = al.department_id
      ${where}
      ORDER BY al.archive_date DESC, al.archive_time DESC
    `;

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Archival Management Tool';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('Archive Log', {
      pageSetup: { orientation: 'landscape', fitToPage: true },
    });

    sheet.mergeCells('A1:P1');
    const titleCell = sheet.getCell('A1');
    titleCell.value = 'Archival Management Tool - Archive Log';
    titleCell.font = { bold: true, size: 14, color: { argb: 'FF1E3A5F' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(1).height = 28;

    sheet.mergeCells('A2:P2');
    const metaCell = sheet.getCell('A2');
    metaCell.value = `Generated: ${new Date().toLocaleString('en-IN')}  |  Total Records: ${rows.length}`;
    metaCell.font = { size: 9, italic: true, color: { argb: 'FF5A6A7A' } };
    metaCell.alignment = { horizontal: 'right' };

    const headers = [
      { header: '#',                key: '_index',            width: 5  },
      { header: 'Archive Date',     key: 'archive_date',      width: 14 },
      { header: 'Archive Time',     key: 'archive_time',      width: 12 },
      { header: 'Department',       key: 'department_name',   width: 18 },
      { header: 'Financial Year',   key: 'financial_year',    width: 14 },
      { header: 'Voucher Number',   key: 'voucher_number',    width: 16 },
      { header: 'GRN Number',       key: 'grn_number',        width: 15 },
      { header: 'Invoice Number',   key: 'invoice_number',    width: 16 },
      { header: 'Vendor Name',      key: 'vendor_name',       width: 24 },
      { header: 'Amount',           key: 'amount',            width: 14 },
      { header: 'Transaction Date', key: 'transaction_date',  width: 16 },
      { header: 'Description',      key: 'description',       width: 30 },
      { header: 'Document Type',    key: 'document_type',     width: 16 },
      { header: 'Cost Center',      key: 'cost_center',       width: 14 },
      { header: 'GL Account',       key: 'gl_account',        width: 14 },
      { header: 'Remarks',          key: 'remarks',           width: 30 },
      { header: 'Archived By',      key: 'archived_by_name',  width: 20 },
    ];

    headers.forEach((col, idx) => { sheet.getColumn(idx + 1).width = col.width; });

    const headerRow = sheet.getRow(3);
    headerRow.height = 20;
    headers.forEach((col, idx) => {
      const cell = headerRow.getCell(idx + 1);
      cell.value = col.header;
      cell.font  = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
      cell.fill  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A5F' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF2C7BE5' } },
        bottom: { style: 'thin', color: { argb: 'FF2C7BE5' } },
        left: { style: 'thin', color: { argb: 'FF2C7BE5' } },
        right: { style: 'thin', color: { argb: 'FF2C7BE5' } },
      };
    });

    rows.forEach((row, rowIdx) => {
      const dataRow  = sheet.getRow(4 + rowIdx);
      const bgColor  = rowIdx % 2 === 0 ? 'FFFFFFFF' : 'FFF0F4F8';
      const values   = [
        rowIdx + 1, row.archive_date, row.archive_time, row.department_name,
        row.financial_year, row.voucher_number, row.grn_number, row.invoice_number,
        row.vendor_name, row.amount, row.transaction_date, row.description,
        row.document_type, row.cost_center, row.gl_account, row.remarks, row.archived_by_name,
      ];
      values.forEach((val, colIdx) => {
        const cell = dataRow.getCell(colIdx + 1);
        cell.value = val !== null && val !== undefined ? val : '';
        cell.fill  = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgColor } };
        cell.font  = { size: 9 };
        cell.border = { bottom: { style: 'hair', color: { argb: 'FFC8D6E5' } } };
        if (colIdx === 9 && val !== null && val !== '') {
          cell.numFmt    = '#,##0.00';
          cell.alignment = { horizontal: 'right' };
        }
      });
    });

    sheet.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3, column: headers.length } };
    sheet.views = [{ state: 'frozen', xSplit: 0, ySplit: 3 }];

    logAudit(req.user.id, req.user.username, req.user.full_name, 'EXPORT_EXCEL', 'archive_log',
      null, { filters: req.query, rowCount: rows.length }, getIp(req), req.headers['user-agent']);

    const today    = new Date().toISOString().slice(0, 10);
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
    const scope = deptScope(req.user);
    const where = buildArchiveWhere(scope, department_id, financial_year, start_date, end_date, null, voucher_number);

    const rows = await prisma.$queryRaw`
      SELECT al.*, d.name AS department_name
      FROM archive_log al
      LEFT JOIN departments d ON d.id = al.department_id
      ${where}
      ORDER BY al.archive_date DESC, al.archive_time DESC
    `;

    logAudit(req.user.id, req.user.username, req.user.full_name, 'EXPORT_PDF', 'archive_log',
      null, { filters: req.query, rowCount: rows.length }, getIp(req), req.headers['user-agent']);

    const pdfBuffer = await generateArchiveLogPdf(rows, req.query);
    const today     = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="archive_log_${today}.pdf"`);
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

    const summary = await prisma.$queryRaw`
      SELECT
        al.department_id::integer AS department_id,
        d.name  AS department_name,
        d.code  AS department_code,
        COUNT(*)::integer AS archived_count
      FROM archive_log al
      LEFT JOIN departments d ON d.id = al.department_id
      WHERE LEFT(al.archive_date, 7) = ${period}
      GROUP BY al.department_id, d.name, d.code
      ORDER BY d.name ASC
    `;

    const allRows = await prisma.$queryRaw`
      SELECT al.*, d.name AS department_name, d.code AS department_code
      FROM archive_log al
      LEFT JOIN departments d ON d.id = al.department_id
      WHERE LEFT(al.archive_date, 7) = ${period}
      ORDER BY al.department_id, al.archive_date, al.archive_time
    `;

    const deptLogs = {};
    for (const row of allRows) {
      if (!deptLogs[row.department_id]) {
        deptLogs[row.department_id] = { name: row.department_name, code: row.department_code, rows: [] };
      }
      deptLogs[row.department_id].rows.push(row);
    }

    logAudit(req.user.id, req.user.username, req.user.full_name, 'EXPORT_MONTHLY_REPORT', 'archive_log',
      null, { month, year }, getIp(req), req.headers['user-agent']);

    const pdfBuffer = await generateMonthlyReportPdf({
      month: monthPad, year, summary, deptLogs,
      generatedBy: req.user.full_name || req.user.username,
    });

    const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const mName   = MONTH_NAMES[parseInt(monthPad, 10) - 1];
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
const getEmployeePerformance = async (req, res, next) => {
  try {
    const { month, year } = req.query;
    if (!month || !year) {
      return res.status(400).json({ success: false, message: 'month and year are required' });
    }
    const period = `${year}-${String(month).padStart(2, '0')}`;
    const scope  = deptScope(req.user);

    const conditions = [Prisma.sql`LEFT(al.archive_date, 7) = ${period}`];
    if (scope !== null) conditions.push(Prisma.sql`al.department_id = ${scope}`);
    const where = Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`;

    const employees = await prisma.$queryRaw`
      SELECT
        al.archived_by::integer        AS archived_by,
        al.archived_by_name            AS full_name,
        u.username,
        u.role,
        d.name                         AS department_name,
        COUNT(al.id)::integer          AS docs_archived,
        COUNT(DISTINCT al.department_id)::integer AS depts_covered,
        SUM(CASE WHEN al.remarks <> '' AND al.remarks IS NOT NULL THEN 1 ELSE 0 END)::integer AS with_remarks,
        MIN(al.archive_date)           AS first_archive,
        MAX(al.archive_date)           AS last_archive
      FROM archive_log al
      LEFT JOIN users u ON u.id = al.archived_by
      LEFT JOIN departments d ON d.id = u.department_id
      ${where}
      GROUP BY al.archived_by, al.archived_by_name, u.username, u.role, d.name
      ORDER BY docs_archived DESC
    `;

    const totalDocs = employees.reduce((s, e) => s + (e.docs_archived || 0), 0);
    const maxDocs   = employees.length > 0 ? (employees[0].docs_archived || 0) : 0;

    const result = employees.map((e, i) => ({
      ...e,
      rank:            i + 1,
      performance_pct: maxDocs > 0 ? Math.round((e.docs_archived / maxDocs) * 100) : 0,
    }));

    return res.json({
      success: true,
      data: { employees: result, totalDocs, month: String(month).padStart(2, '0'), year },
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
    const period = `${year}-${String(month).padStart(2, '0')}`;
    const scope  = deptScope(req.user);

    const conditions = [Prisma.sql`LEFT(al.archive_date, 7) = ${period}`];
    if (scope !== null) conditions.push(Prisma.sql`al.department_id = ${scope}`);
    const where = Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`;

    const employees = await prisma.$queryRaw`
      SELECT
        al.archived_by::integer        AS archived_by,
        al.archived_by_name            AS full_name,
        u.username, u.role,
        d.name                         AS department_name,
        COUNT(al.id)::integer          AS docs_archived,
        COUNT(DISTINCT al.department_id)::integer AS depts_covered,
        SUM(CASE WHEN al.remarks <> '' AND al.remarks IS NOT NULL THEN 1 ELSE 0 END)::integer AS with_remarks,
        MIN(al.archive_date)           AS first_archive,
        MAX(al.archive_date)           AS last_archive
      FROM archive_log al
      LEFT JOIN users u ON u.id = al.archived_by
      LEFT JOIN departments d ON d.id = u.department_id
      ${where}
      GROUP BY al.archived_by, al.archived_by_name, u.username, u.role, d.name
      ORDER BY docs_archived DESC
    `;

    logAudit(req.user.id, req.user.username, req.user.full_name, 'EXPORT_EMP_PERFORMANCE_PDF', 'archive_log',
      null, { month, year }, getIp(req), req.headers['user-agent']);

    const pdfBuffer = await generateEmployeePerformancePdf({
      month: String(month).padStart(2, '0'), year, employees,
      generatedBy: req.user.full_name || req.user.username,
    });

    const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const mName   = MONTH_NAMES[parseInt(month, 10) - 1];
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
  getMonthlyReport, getPendingReport, getRemarksReport, getUserActivityReport,
  exportToExcel, exportToPdf, generateMonthlyReport,
  getEmployeePerformance, exportEmployeePerformancePdf,
};
