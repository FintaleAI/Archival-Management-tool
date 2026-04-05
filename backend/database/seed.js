/**
 * Archival Management Tool - Database Seeder
 *
 * Seeds the database with:
 *   - Default departments
 *   - Default users (all roles)
 *   - Sample master records (Finance department, FY 2024-25)
 *   - Sample archive log entries
 *
 * Run: node database/seed.js
 */

require('dotenv').config();
const path = require('path');
const bcrypt = require('bcryptjs');

// Load the database module (initializes tables if not already present)
const { db } = require('../src/config/database');

const SALT_ROUNDS = 10;

// ─── Helpers ────────────────────────────────────────────────────────────────

function hashPassword(plain) {
  return bcrypt.hashSync(plain, SALT_ROUNDS);
}

function randomDate(start, end) {
  const d = new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
  return d.toISOString().split('T')[0];
}

function randomAmount() {
  return parseFloat((Math.random() * 500000 + 5000).toFixed(2));
}

function pad(n) { return String(n).padStart(2, '0'); }

// ─── Seed Departments ────────────────────────────────────────────────────────

console.log('\n📦 Seeding departments...');

const departments = [
  { name: 'Finance',     code: 'FIN',  description: 'Finance and Accounts department' },
  { name: 'HR',          code: 'HR',   description: 'Human Resources department' },
  { name: 'Operations',  code: 'OPS',  description: 'Operations and logistics department' },
  { name: 'Procurement', code: 'PROC', description: 'Procurement and vendor management' },
];

const insertDept = db.prepare(`
  INSERT OR IGNORE INTO departments (name, code, description)
  VALUES (@name, @code, @description)
`);

for (const d of departments) {
  insertDept.run(d);
  console.log(`  ✓ Department: ${d.name} (${d.code})`);
}

// Fetch dept IDs for later use
const deptMap = {};
for (const d of db.prepare('SELECT id, code FROM departments').all()) {
  deptMap[d.code] = d.id;
}

// ─── Seed Users ──────────────────────────────────────────────────────────────

console.log('\n👤 Seeding users...');

const users = [
  {
    username:     'admin',
    email:        'admin@archival.com',
    password:     'Admin@123',
    full_name:    'Super Administrator',
    role:         'super_admin',
    department_id: null,
  },
  {
    username:     'finance_ctrl',
    email:        'finance.ctrl@archival.com',
    password:     'Test@1234',
    full_name:    'Finance Controller',
    role:         'controller_admin',
    department_id: deptMap['FIN'],
  },
  {
    username:     'john_arch',
    email:        'john.arch@archival.com',
    password:     'Test@1234',
    full_name:    'John Smith',
    role:         'archival_user',
    department_id: deptMap['FIN'],
  },
  {
    username:     'jane_arch',
    email:        'jane.arch@archival.com',
    password:     'Test@1234',
    full_name:    'Jane Doe',
    role:         'archival_user',
    department_id: deptMap['FIN'],
  },
  {
    username:     'hod_finance',
    email:        'hod.finance@archival.com',
    password:     'Test@1234',
    full_name:    'Finance HOD',
    role:         'hod_viewer',
    department_id: deptMap['FIN'],
  },
  {
    username:     'hr_ctrl',
    email:        'hr.ctrl@archival.com',
    password:     'Test@1234',
    full_name:    'HR Controller',
    role:         'controller_admin',
    department_id: deptMap['HR'],
  },
  {
    username:     'proc_arch',
    email:        'proc.arch@archival.com',
    password:     'Test@1234',
    full_name:    'Procurement Archiver',
    role:         'archival_user',
    department_id: deptMap['PROC'],
  },
];

const insertUser = db.prepare(`
  INSERT OR IGNORE INTO users (username, email, password_hash, full_name, role, department_id)
  VALUES (@username, @email, @password_hash, @full_name, @role, @department_id)
`);

for (const u of users) {
  insertUser.run({
    username:     u.username,
    email:        u.email,
    password_hash: hashPassword(u.password),
    full_name:    u.full_name,
    role:         u.role,
    department_id: u.department_id,
  });
  console.log(`  ✓ User: ${u.username} (${u.role}) — password: ${u.password}`);
}

// Fetch user IDs
const userMap = {};
for (const u of db.prepare('SELECT id, username FROM users').all()) {
  userMap[u.username] = u.id;
}

// ─── Seed Master Records ─────────────────────────────────────────────────────

console.log('\n📋 Seeding master records (Finance FY 2024-25)...');

// Check if already seeded
const existingCount = db.prepare('SELECT COUNT(*) as cnt FROM master_records').get().cnt;
if (existingCount > 0) {
  console.log(`  ℹ  ${existingCount} master records already exist — skipping.`);
} else {

  const vendors = [
    'Tech Solutions Pvt Ltd', 'Global Supplies Co', 'Prime Services Ltd',
    'Alpha Enterprises', 'Beta Trading Co', 'Sigma Materials Ltd',
    'Omega Systems Inc', 'Delta Consulting', 'Gamma Logistics',
    'Epsilon Electronics', 'Zeta Pharma Ltd', 'Eta Constructions',
    'Theta IT Services', 'Iota Packaging', 'Kappa Furniture Ltd',
  ];

  const docTypes = [
    'Purchase Invoice', 'Payment Voucher', 'Journal Voucher',
    'Receipt Voucher', 'GRN', 'Sales Invoice', 'Credit Note', 'Debit Note',
  ];

  const costCenters = ['CC-100', 'CC-200', 'CC-300', 'CC-400'];
  const glAccounts  = ['4010', '4020', '5010', '5020', '6010', '6020', '7010'];

  const insertRecord = db.prepare(`
    INSERT INTO master_records
      (department_id, financial_year, voucher_number, grn_number, invoice_number,
       vendor_name, amount, transaction_date, description, document_type,
       cost_center, gl_account, is_archived, uploaded_by, batch_id)
    VALUES
      (@department_id, @financial_year, @voucher_number, @grn_number, @invoice_number,
       @vendor_name, @amount, @transaction_date, @description, @document_type,
       @cost_center, @gl_account, @is_archived, @uploaded_by, @batch_id)
  `);

  const batchId = 'BATCH-SEED-001';
  const startDate = new Date('2024-04-01');
  const endDate   = new Date('2025-03-31');

  // Insert 80 Finance records
  const insertMany = db.transaction(() => {
    for (let i = 1; i <= 80; i++) {
      const docType  = docTypes[i % docTypes.length];
      const isGrn    = docType === 'GRN';
      const isInvoice = docType.includes('Invoice') || docType.includes('Note');
      const isVoucher = docType.includes('Voucher');

      const voucherNum = isVoucher ? `FIN-VCH-${String(i).padStart(4,'0')}` : null;
      const grnNum     = isGrn     ? `GRN-${String(i).padStart(4,'0')}`     : null;
      const invoiceNum = isInvoice ? `INV-${String(i).padStart(4,'0')}`      : null;

      insertRecord.run({
        department_id:    deptMap['FIN'],
        financial_year:   '2024-25',
        voucher_number:   voucherNum,
        grn_number:       grnNum,
        invoice_number:   invoiceNum,
        vendor_name:      vendors[i % vendors.length],
        amount:           randomAmount(),
        transaction_date: randomDate(startDate, endDate),
        description:      `${docType} - ${vendors[i % vendors.length]} - Q${Math.ceil(i/20)}`,
        document_type:    docType,
        cost_center:      costCenters[i % costCenters.length],
        gl_account:       glAccounts[i % glAccounts.length],
        is_archived:      i <= 30 ? 1 : 0,   // First 30 already archived
        uploaded_by:      userMap['admin'],
        batch_id:         batchId,
      });
    }

    // Insert 20 HR records
    for (let i = 1; i <= 20; i++) {
      insertRecord.run({
        department_id:    deptMap['HR'],
        financial_year:   '2024-25',
        voucher_number:   `HR-VCH-${String(i).padStart(4,'0')}`,
        grn_number:       null,
        invoice_number:   null,
        vendor_name:      vendors[i % vendors.length],
        amount:           randomAmount(),
        transaction_date: randomDate(startDate, endDate),
        description:      `HR Payment - ${vendors[i % vendors.length]}`,
        document_type:    'Payment Voucher',
        cost_center:      'CC-500',
        gl_account:       '8010',
        is_archived:      i <= 5 ? 1 : 0,
        uploaded_by:      userMap['admin'],
        batch_id:         'BATCH-SEED-002',
      });
    }

    // Insert 20 Procurement records
    for (let i = 1; i <= 20; i++) {
      insertRecord.run({
        department_id:    deptMap['PROC'],
        financial_year:   '2024-25',
        voucher_number:   null,
        grn_number:       `GRN-PROC-${String(i).padStart(4,'0')}`,
        invoice_number:   `PINV-${String(i).padStart(4,'0')}`,
        vendor_name:      vendors[i % vendors.length],
        amount:           randomAmount(),
        transaction_date: randomDate(startDate, endDate),
        description:      `Procurement - ${vendors[i % vendors.length]}`,
        document_type:    'Purchase Invoice',
        cost_center:      'CC-600',
        gl_account:       '3010',
        is_archived:      0,
        uploaded_by:      userMap['admin'],
        batch_id:         'BATCH-SEED-003',
      });
    }
  });

  insertMany();

  // Create upload_batch records
  const insertBatch = db.prepare(`
    INSERT OR IGNORE INTO upload_batches (batch_id, filename, department_id, financial_year, total_records, success_records, failed_records, uploaded_by)
    VALUES (@batch_id, @filename, @department_id, @financial_year, @total_records, @success_records, @failed_records, @uploaded_by)
  `);

  insertBatch.run({ batch_id:'BATCH-SEED-001', filename:'finance_master_2024_25.xlsx', department_id: deptMap['FIN'],  financial_year:'2024-25', total_records:80, success_records:80, failed_records:0, uploaded_by: userMap['admin'] });
  insertBatch.run({ batch_id:'BATCH-SEED-002', filename:'hr_master_2024_25.xlsx',      department_id: deptMap['HR'],   financial_year:'2024-25', total_records:20, success_records:20, failed_records:0, uploaded_by: userMap['admin'] });
  insertBatch.run({ batch_id:'BATCH-SEED-003', filename:'proc_master_2024_25.xlsx',    department_id: deptMap['PROC'], financial_year:'2024-25', total_records:20, success_records:20, failed_records:0, uploaded_by: userMap['admin'] });

  console.log('  ✓ 120 master records seeded (Finance: 80, HR: 20, Procurement: 20)');
  console.log('  ✓ 3 upload batches created');
}

// ─── Seed Archive Log for pre-archived records ───────────────────────────────

console.log('\n📁 Seeding archive log entries...');

const existingArchives = db.prepare('SELECT COUNT(*) as cnt FROM archive_log').get().cnt;
if (existingArchives > 0) {
  console.log(`  ℹ  ${existingArchives} archive entries already exist — skipping.`);
} else {
  const archivedRecords = db.prepare(`
    SELECT mr.*, d.name as dept_name
    FROM master_records mr
    JOIN departments d ON d.id = mr.department_id
    WHERE mr.is_archived = 1
  `).all();

  const remarks = [
    'Document verified and matched with physical records.',
    'Original invoice received and cross-checked.',
    'All approval stamps present. Filed.',
    'Vendor details confirmed. Payment reconciled.',
    'GRN matched with purchase order. Archived.',
    'Budget allocation verified. Approved.',
    'Tax details confirmed. Filed for audit.',
    'Supporting documents attached. Archived.',
  ];

  const archivers = ['john_arch', 'jane_arch', 'admin'];
  const now = new Date();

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

  const insertAllArchives = db.transaction(() => {
    for (let idx = 0; idx < archivedRecords.length; idx++) {
      const r = archivedRecords[idx];
      const archiver = archivers[idx % archivers.length];
      const archiverId = userMap[archiver];

      // Spread archive dates over the last 60 days
      const d = new Date(now);
      d.setDate(d.getDate() - (archivedRecords.length - idx));
      const dateStr = d.toISOString().split('T')[0];
      const hours   = pad(9 + (idx % 8));
      const mins    = pad((idx * 7) % 60);
      const timeStr = `${hours}:${mins}:00`;

      insertArchive.run({
        master_record_id: r.id,
        department_id:    r.department_id,
        financial_year:   r.financial_year,
        voucher_number:   r.voucher_number,
        grn_number:       r.grn_number,
        invoice_number:   r.invoice_number,
        vendor_name:      r.vendor_name,
        amount:           r.amount,
        transaction_date: r.transaction_date,
        description:      r.description,
        document_type:    r.document_type,
        cost_center:      r.cost_center,
        gl_account:       r.gl_account,
        remarks:          remarks[idx % remarks.length],
        archived_by:      archiverId,
        archived_by_name: r.dept_name === 'HR' ? 'HR Controller' :
                          archiver === 'admin' ? 'Super Administrator' :
                          archiver === 'john_arch' ? 'John Smith' : 'Jane Doe',
        archive_date:     dateStr,
        archive_time:     timeStr,
      });
    }
  });

  insertAllArchives();
  console.log(`  ✓ ${archivedRecords.length} archive log entries created`);
}

// ─── Summary ─────────────────────────────────────────────────────────────────

console.log('\n' + '═'.repeat(60));
console.log('✅  Database seeding complete!');
console.log('═'.repeat(60));
console.log('\n📋  TEST CREDENTIALS');
console.log('────────────────────────────────────────────────────────────');
console.log('Role              │ Username       │ Password');
console.log('──────────────────┼────────────────┼───────────────────────');
console.log('Super Admin       │ admin          │ Admin@123');
console.log('Controller Admin  │ finance_ctrl   │ Test@1234');
console.log('Controller Admin  │ hr_ctrl        │ Test@1234');
console.log('Archival User     │ john_arch      │ Test@1234');
console.log('Archival User     │ jane_arch      │ Test@1234');
console.log('Archival User     │ proc_arch      │ Test@1234');
console.log('HOD Viewer        │ hod_finance    │ Test@1234');
console.log('════════════════════════════════════════════════════════════\n');

process.exit(0);
