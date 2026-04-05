/**
 * Seed script: Incoming Quality department
 * - Fixes dept_archive_config (deactivates broken custom-key entries, inserts proper ones)
 * - Inserts dept_search_columns (10 IQ-specific columns)
 * - Inserts 30 master_records for IQ
 * - Inserts predefined_remarks for IQ
 */
const Database = require('better-sqlite3');
const path     = require('path');

const db    = new Database(path.join(__dirname, '../archival.db'));
const IQ_ID = 757; // Incoming Quality department id

/* ── 1. Deactivate broken archive config entries (non-DB field keys) ─────── */
db.prepare(`
  UPDATE dept_archive_config
  SET    is_active = 0
  WHERE  department_id = ?
  AND    field_key IN ('Job No.','Project Name','Rating')
`).run(IQ_ID);

/* ── 2. Insert correct dept_archive_config for IQ ──────────────────────────
   Maps real master_records columns → IQ-domain labels                       */
const existingConfigKeys = db.prepare(
  `SELECT field_key FROM dept_archive_config WHERE department_id = ? AND is_active = 1`
).all(IQ_ID).map(r => r.field_key);

const archiveFields = [
  { field_key: 'financial_year',   field_label: 'Financial Year',        field_type: 'text', is_required: 1, display_order: 1 },
  { field_key: 'grn_number',       field_label: 'Inspection Report No.', field_type: 'text', is_required: 1, display_order: 2 },
  { field_key: 'vendor_code',      field_label: 'Job No.',               field_type: 'text', is_required: 1, display_order: 3 },
  { field_key: 'vendor_name',      field_label: 'Vendor Name',           field_type: 'text', is_required: 0, display_order: 4 },
  { field_key: 'description',      field_label: 'Customer Name',         field_type: 'text', is_required: 0, display_order: 5 },
  { field_key: 'amount',           field_label: 'Invoice Amount (INR)',   field_type: 'number', is_required: 0, display_order: 6 },
  { field_key: 'transaction_date', field_label: 'Inspection Date',       field_type: 'date', is_required: 0, display_order: 7 },
];

const upsertConfig = db.prepare(`
  INSERT INTO dept_archive_config
    (department_id, field_key, field_label, field_type, is_required, display_order, is_active)
  VALUES (?, ?, ?, ?, ?, ?, 1)
  ON CONFLICT(department_id, field_key)
  DO UPDATE SET field_label=excluded.field_label, field_type=excluded.field_type,
                is_required=excluded.is_required, display_order=excluded.display_order,
                is_active=1
`);

for (const f of archiveFields) {
  upsertConfig.run(IQ_ID, f.field_key, f.field_label, f.field_type, f.is_required, f.display_order);
}

/* ── 3. Insert dept_search_columns for IQ ──────────────────────────────── */
const existingSearchCols = db.prepare(
  `SELECT field_key FROM dept_search_columns WHERE department_id = ?`
).all(IQ_ID).map(r => r.field_key);

const searchCols = [
  { field_key: 'grn_number',       field_label: 'Inspection Report No.', display_order: 1 },
  { field_key: 'vendor_code',      field_label: 'Job No.',               display_order: 2 },
  { field_key: 'vendor_name',      field_label: 'Vendor Name',           display_order: 3 },
  { field_key: 'po_number',        field_label: 'PO Number',             display_order: 4 },
  { field_key: 'voucher_number',   field_label: 'Voucher No.',           display_order: 5 },
  { field_key: 'description',      field_label: 'Customer Name',         display_order: 6 },
  { field_key: 'transaction_date', field_label: 'Inspection Date',       display_order: 7 },
  { field_key: 'invoice_number',   field_label: 'Invoice No.',           display_order: 8 },
  { field_key: 'amount',           field_label: 'Invoice Amount',        display_order: 9 },
  { field_key: 'cost_center',      field_label: 'Project Name',          display_order: 10 },
];

const insertSearchCol = db.prepare(`
  INSERT INTO dept_search_columns (department_id, field_key, field_label, display_order, is_active)
  VALUES (?, ?, ?, ?, 1)
`);

for (const c of searchCols) {
  if (!existingSearchCols.includes(c.field_key)) {
    insertSearchCol.run(IQ_ID, c.field_key, c.field_label, c.display_order);
  }
}

/* ── 4. Predefined remarks for IQ ──────────────────────────────────────── */
const existingRemarks = db.prepare(
  `SELECT remark_text FROM predefined_remarks WHERE department_id = ?`
).all(IQ_ID).map(r => r.remark_text);

const remarks = [
  { remark_text: 'Material accepted as per inspection report',    display_order: 1 },
  { remark_text: 'Material rejected - dimensional mismatch',      display_order: 2 },
  { remark_text: 'Material accepted with concession',             display_order: 3 },
  { remark_text: 'Material on hold - pending test certificate',   display_order: 4 },
  { remark_text: 'Material rejected - quality does not conform',  display_order: 5 },
  { remark_text: 'Vendor documents incomplete',                   display_order: 6 },
];

const insertRemark = db.prepare(`
  INSERT INTO predefined_remarks (department_id, remark_text, display_order, is_active)
  VALUES (?, ?, ?, 1)
`);

for (const r of remarks) {
  if (!existingRemarks.includes(r.remark_text)) {
    insertRemark.run(IQ_ID, r.remark_text, r.display_order);
  }
}

/* ── 5. Seed 30 master_records for Incoming Quality ────────────────────── */
const existing = db.prepare(
  `SELECT COUNT(*) cnt FROM master_records WHERE department_id = ?`
).get(IQ_ID);

if (existing.cnt === 0) {
  const vendors = [
    { name: 'Winding Wire Industries Ltd',    code: 'WWI-001' },
    { name: 'Kryfs Power Components Pvt Ltd', code: 'KPC-002' },
    { name: 'Sunbelt Electricals Ltd',        code: 'SBE-003' },
    { name: 'BHEL Transformers Division',     code: 'BHE-004' },
    { name: 'Voltamp Transformers Ltd',       code: 'VTL-005' },
    { name: 'Alstom T&D India Ltd',           code: 'ALT-006' },
  ];

  const customers = [
    'NTPC Limited',
    'Power Grid Corporation of India',
    'Tata Power Company Ltd',
    'KSEB Limited',
    'TNEB Limited',
    'Adani Electricity Mumbai',
    'BSES Rajdhani Power Ltd',
    'Torrent Power Ltd',
  ];

  const projects = [
    'Rihand STPS Expansion',
    'Western Grid Upgrade Phase-II',
    'Mumbai Distribution Network',
    'Kerala Transmission Project',
    'Tamil Nadu Grid Modernisation',
    'Mundra Port Substation',
    'Delhi North Grid',
    'Surat Sub-Transmission',
  ];

  const docTypes = ['GRN', 'Purchase Invoice', 'Payment Voucher'];

  const insertRecord = db.prepare(`
    INSERT INTO master_records
      (department_id, financial_year, voucher_number, grn_number, invoice_number,
       vendor_name, vendor_code, amount, transaction_date, invoice_date, description,
       document_type, cost_center, po_number, is_archived, is_flagged_for_review,
       uploaded_by, uploaded_at, batch_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 1, datetime('now','localtime'), NULL)
  `);

  // Dates spread across FY 2024-25 (Apr 2024 – Mar 2025)
  const dates = [
    '2024-04-08','2024-04-22','2024-05-10','2024-05-29','2024-06-15',
    '2024-06-28','2024-07-12','2024-07-30','2024-08-05','2024-08-19',
    '2024-09-03','2024-09-25','2024-10-07','2024-10-21','2024-11-04',
    '2024-11-18','2024-12-02','2024-12-16','2024-12-30','2025-01-13',
    '2025-01-27','2025-02-03','2025-02-17','2025-02-28','2025-03-05',
    '2025-03-10','2025-03-12','2025-03-13','2025-03-14','2025-03-14',
  ];

  const amounts = [
    125000, 87500, 234000, 56000, 198000, 312000, 74000, 445000,
    92000,  167000, 289000, 53000, 421000, 138000, 76000, 509000,
    63000,  344000, 187000, 95000, 228000, 412000, 151000, 67000,
    295000, 83000,  174000, 320000, 47000, 261000,
  ];

  const insertMany = db.transaction(() => {
    for (let i = 0; i < 30; i++) {
      const n      = String(i + 1).padStart(3, '0');
      const v      = vendors[i % vendors.length];
      const cust   = customers[i % customers.length];
      const proj   = projects[i % projects.length];
      const docT   = docTypes[i % docTypes.length];
      const date   = dates[i];
      insertRecord.run(
        IQ_ID,
        '2024-25',
        `VCH-IQ-${n}`,
        `GRN-IQ-${n}`,
        `INV-IQ-${n}`,
        v.name,
        `JOB-2024-${n}`,
        amounts[i],
        date,
        date,
        cust,
        docT,
        proj,
        `PO-IQ-${n}`,
      );
    }
  });

  insertMany();
  console.log('✓ Inserted 30 IQ master records');
} else {
  console.log(`ℹ  IQ already has ${existing.cnt} records — skipping master_records insert`);
}

console.log('✓ dept_archive_config updated for Incoming Quality');
console.log('✓ dept_search_columns seeded for Incoming Quality');
console.log('✓ predefined_remarks seeded for Incoming Quality');
console.log('\nDone.');
db.close();
