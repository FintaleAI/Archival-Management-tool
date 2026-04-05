/**
 * seed_report_data.js
 * Inserts sample archived master records + archive_log entries
 * spread across Oct 2024 – Mar 2025 for multiple users.
 *
 * Run: node database/seed_report_data.js
 */

require('dotenv').config();
const { db } = require('../src/config/database');

function pad(n) { return String(n).padStart(2, '0'); }
function rnd(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function rndAmount() { return parseFloat((Math.random() * 450000 + 10000).toFixed(2)); }

// ── Look up existing entities ────────────────────────────────────────────────

const deptRows = db.prepare('SELECT id, code, name FROM departments').all();
const deptMap  = {};
for (const d of deptRows) deptMap[d.code] = { id: d.id, name: d.name };

const userRows = db.prepare('SELECT id, username, full_name, role FROM users').all();
const userMap  = {};
for (const u of userRows) userMap[u.username] = u;

// Users who can archive
const archivers = [
  { id: userMap['john_arch']?.id,    name: 'John Smith',            dept: deptMap['FIN'] },
  { id: userMap['jane_arch']?.id,    name: 'Jane Doe',              dept: deptMap['FIN'] },
  { id: userMap['finance_ctrl']?.id, name: 'Finance Controller',    dept: deptMap['FIN'] },
  { id: userMap['proc_arch']?.id,    name: 'Procurement Archiver',  dept: deptMap['PROC'] },
  { id: userMap['admin']?.id,        name: 'Super Administrator',   dept: deptMap['HR'] },
].filter(a => a.id != null);

const vendors = [
  'Tech Solutions Pvt Ltd', 'Global Supplies Co', 'Prime Services Ltd',
  'Alpha Enterprises', 'Beta Trading Co', 'Sigma Materials Ltd',
  'Omega Systems Inc', 'Delta Consulting', 'Gamma Logistics',
  'Epsilon Electronics', 'Zeta Pharma Ltd', 'Eta Constructions',
  'Theta IT Services', 'Iota Packaging', 'Kappa Furniture Ltd',
  'Lambda Networks', 'Mu Exports Ltd', 'Nu Textiles Co',
];

const docTypes = [
  'Purchase Invoice', 'Payment Voucher', 'Journal Voucher',
  'Receipt Voucher', 'GRN', 'Sales Invoice', 'Credit Note', 'Debit Note',
];

const costCenters = ['CC-100', 'CC-200', 'CC-300', 'CC-400', 'CC-500', 'CC-600'];
const glAccounts  = ['4010', '4020', '5010', '5020', '6010', '6020', '7010', '3010', '8010'];

const remarksList = [
  'Document verified and matched with physical records.',
  'Original invoice received and cross-checked.',
  'All approval stamps present. Filed.',
  'Vendor details confirmed. Payment reconciled.',
  'GRN matched with purchase order. Archived.',
  'Budget allocation verified. Approved.',
  'Tax details confirmed. Filed for audit.',
  'Supporting documents attached. Archived.',
  'Quarterly reconciliation complete.',
  'Advance payment cleared and filed.',
  '',
  '',
];

// ── Month definitions ─────────────────────────────────────────────────────────
// Each entry: { year, month (1-based), count, departments (codes), archiverIndexes }
const MONTHS = [
  { year: 2024, month:  9, count: 8,  deptCodes: ['FIN'],       userIdxs: [0, 2] },
  { year: 2024, month: 10, count: 14, deptCodes: ['FIN', 'HR'], userIdxs: [0, 1, 4] },
  { year: 2024, month: 11, count: 18, deptCodes: ['FIN', 'HR', 'PROC'], userIdxs: [0, 1, 2, 3, 4] },
  { year: 2024, month: 12, count: 22, deptCodes: ['FIN', 'PROC'],       userIdxs: [0, 1, 2, 3] },
  { year: 2025, month:  1, count: 26, deptCodes: ['FIN', 'HR', 'PROC'], userIdxs: [0, 1, 2, 3, 4] },
  { year: 2025, month:  2, count: 20, deptCodes: ['FIN', 'HR'],         userIdxs: [0, 1, 2, 4] },
  { year: 2025, month:  3, count: 16, deptCodes: ['FIN', 'PROC'],       userIdxs: [0, 1, 3] },
];

// ── Prepare statements ────────────────────────────────────────────────────────

const insertMaster = db.prepare(`
  INSERT INTO master_records
    (department_id, financial_year, voucher_number, grn_number, invoice_number,
     vendor_name, amount, transaction_date, description, document_type,
     cost_center, gl_account, is_archived, uploaded_by, batch_id)
  VALUES
    (@department_id, @financial_year, @voucher_number, @grn_number, @invoice_number,
     @vendor_name, @amount, @transaction_date, @description, @document_type,
     @cost_center, @gl_account, 1, @uploaded_by, @batch_id)
`);

const insertArchive = db.prepare(`
  INSERT INTO archive_log
    (master_record_id, department_id, financial_year, voucher_number, grn_number,
     invoice_number, vendor_name, amount, transaction_date, description,
     document_type, cost_center, gl_account, remarks, archived_by, archived_by_name,
     archive_date, archive_time)
  VALUES
    (@master_record_id, @department_id, @financial_year, @voucher_number, @grn_number,
     @invoice_number, @vendor_name, @amount, @transaction_date, @description,
     @document_type, @cost_center, @gl_account, @remarks, @archived_by, @archived_by_name,
     @archive_date, @archive_time)
`);

// ── Seed ─────────────────────────────────────────────────────────────────────

let totalInserted = 0;
let counter = 1000; // Offset to avoid voucher number collisions with existing seed

const seedAll = db.transaction(() => {
  for (const mo of MONTHS) {
    const { year, month, count, deptCodes, userIdxs } = mo;
    const fy = month >= 4 ? `${year}-${String(year + 1).slice(2)}` : `${year - 1}-${String(year).slice(2)}`;
    const daysInMonth = new Date(year, month, 0).getDate();

    for (let i = 0; i < count; i++) {
      counter++;
      const deptCode = deptCodes[i % deptCodes.length];
      const dept     = deptMap[deptCode];
      if (!dept) continue;

      const archiver    = archivers[userIdxs[i % userIdxs.length]];
      const docType     = docTypes[i % docTypes.length];
      const vendor      = vendors[i % vendors.length];
      const isGrn       = docType === 'GRN';
      const isInvoice   = docType.includes('Invoice') || docType.includes('Note');
      const isVoucher   = docType.includes('Voucher');
      const deptPrefix  = deptCode;

      const voucherNum = isVoucher ? `${deptPrefix}-VCH-${String(counter).padStart(4,'0')}` : null;
      const grnNum     = isGrn     ? `GRN-${deptPrefix}-${String(counter).padStart(4,'0')}` : null;
      const invoiceNum = isInvoice ? `INV-${deptPrefix}-${String(counter).padStart(4,'0')}` : null;

      const txDay  = rnd(1, daysInMonth);
      const txDate = `${year}-${pad(month)}-${pad(txDay)}`;
      const amount = rndAmount();

      // Archive date: spread across the month (slightly after transaction date)
      const archDay  = Math.min(txDay + rnd(1, 5), daysInMonth);
      const archDate = `${year}-${pad(month)}-${pad(archDay)}`;
      const archTime = `${pad(rnd(8, 17))}:${pad(rnd(0, 59))}:00`;

      // Insert master record
      const masterResult = insertMaster.run({
        department_id:    dept.id,
        financial_year:   fy,
        voucher_number:   voucherNum,
        grn_number:       grnNum,
        invoice_number:   invoiceNum,
        vendor_name:      vendor,
        amount,
        transaction_date: txDate,
        description:      `${docType} - ${vendor} - ${fy}`,
        document_type:    docType,
        cost_center:      costCenters[i % costCenters.length],
        gl_account:       glAccounts[i % glAccounts.length],
        uploaded_by:      archiver.id,
        batch_id:         `BATCH-RPT-${year}${pad(month)}`,
      });

      // Insert archive log entry
      insertArchive.run({
        master_record_id: masterResult.lastInsertRowid,
        department_id:    dept.id,
        financial_year:   fy,
        voucher_number:   voucherNum,
        grn_number:       grnNum,
        invoice_number:   invoiceNum,
        vendor_name:      vendor,
        amount,
        transaction_date: txDate,
        description:      `${docType} - ${vendor} - ${fy}`,
        document_type:    docType,
        cost_center:      costCenters[i % costCenters.length],
        gl_account:       glAccounts[i % glAccounts.length],
        remarks:          remarksList[(counter + i) % remarksList.length],
        archived_by:      archiver.id,
        archived_by_name: archiver.name,
        archive_date:     archDate,
        archive_time:     archTime,
      });

      totalInserted++;
    }

    console.log(`  ✓ ${year}-${pad(month)}: ${count} records seeded (depts: ${deptCodes.join(', ')})`);
  }
});

console.log('\n📊 Seeding report sample data...');
seedAll();

// Summary
console.log('\n' + '═'.repeat(60));
console.log(`✅  ${totalInserted} archive log entries created across ${MONTHS.length} months`);
console.log('═'.repeat(60));
console.log('\nMonths covered:');
for (const mo of MONTHS) {
  console.log(`  • ${mo.year}-${pad(mo.month)}: ${mo.count} records`);
}
console.log('\nRun Monthly Report or Employee Performance Report in the UI to see results.\n');

process.exit(0);
