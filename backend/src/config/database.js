const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const path = require('path');

// ─── Database Path ────────────────────────────────────────────────────────────
const DB_PATH = process.env.DB_PATH === ':memory:'
  ? ':memory:'
  : process.env.DB_PATH
    ? path.resolve(process.env.DB_PATH)
    : path.join(__dirname, '..', '..', 'archival.db');

// ─── Open Database ────────────────────────────────────────────────────────────
const db = new Database(DB_PATH);

// Enable WAL mode for better concurrent read performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ─── Create Tables ────────────────────────────────────────────────────────────
function createTables() {
  db.exec(`
    -- ── departments ──────────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS departments (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      name        TEXT NOT NULL UNIQUE,
      code        TEXT NOT NULL UNIQUE,
      description TEXT,
      is_active   INTEGER DEFAULT 1,
      created_at  TEXT DEFAULT (datetime('now','localtime'))
    );

    -- ── users ─────────────────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS users (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      username      TEXT NOT NULL UNIQUE,
      email         TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name     TEXT NOT NULL,
      role          TEXT NOT NULL CHECK(role IN ('super_admin','controller_admin','archival_user','hod_viewer')),
      department_id INTEGER REFERENCES departments(id),
      is_active     INTEGER DEFAULT 1,
      last_login    TEXT,
      created_by    INTEGER,
      created_at    TEXT DEFAULT (datetime('now','localtime')),
      updated_at    TEXT DEFAULT (datetime('now','localtime'))
    );

    -- ── master_records ────────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS master_records (
      id                    INTEGER PRIMARY KEY AUTOINCREMENT,
      department_id         INTEGER NOT NULL REFERENCES departments(id),
      financial_year        TEXT NOT NULL,
      voucher_number        TEXT,
      grn_number            TEXT,
      invoice_number        TEXT,
      invoice_date          TEXT,
      vendor_name           TEXT,
      vendor_code           TEXT,
      po_number             TEXT,
      amount                REAL,
      transaction_date      TEXT,
      description           TEXT,
      document_type         TEXT,
      cost_center           TEXT,
      gl_account            TEXT,
      is_archived           INTEGER DEFAULT 0,
      is_flagged_for_review INTEGER DEFAULT 0,
      uploaded_by           INTEGER REFERENCES users(id),
      uploaded_at           TEXT DEFAULT (datetime('now','localtime')),
      batch_id              TEXT
    );

    -- ── archive_log ───────────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS archive_log (
      id               INTEGER PRIMARY KEY AUTOINCREMENT,
      master_record_id INTEGER NOT NULL REFERENCES master_records(id),
      department_id    INTEGER NOT NULL REFERENCES departments(id),
      financial_year   TEXT NOT NULL,
      voucher_number   TEXT,
      grn_number       TEXT,
      invoice_number   TEXT,
      invoice_date     TEXT,
      vendor_name      TEXT,
      vendor_code      TEXT,
      po_number        TEXT,
      amount           REAL,
      transaction_date TEXT,
      description      TEXT,
      document_type    TEXT,
      cost_center      TEXT,
      gl_account       TEXT,
      remarks              TEXT,
      archival_room_number TEXT,
      file_number          TEXT,
      store_rack_details   TEXT,
      archived_by          INTEGER NOT NULL REFERENCES users(id),
      archived_by_name     TEXT NOT NULL,
      archive_date         TEXT NOT NULL,
      archive_time         TEXT NOT NULL,
      archived_at          TEXT DEFAULT (datetime('now','localtime'))
    );

    -- ── review_flags ──────────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS review_flags (
      id               INTEGER PRIMARY KEY AUTOINCREMENT,
      master_record_id INTEGER NOT NULL REFERENCES master_records(id),
      marked_by        INTEGER NOT NULL REFERENCES users(id),
      marked_by_name   TEXT NOT NULL,
      remarks          TEXT,
      resolved         INTEGER DEFAULT 0,
      marked_at        TEXT DEFAULT (datetime('now','localtime'))
    );

    -- ── audit_log ─────────────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS audit_log (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id     INTEGER REFERENCES users(id),
      username    TEXT,
      full_name   TEXT,
      action      TEXT NOT NULL,
      entity_type TEXT,
      entity_id   TEXT,
      details     TEXT,
      ip_address  TEXT,
      user_agent  TEXT,
      created_at  TEXT DEFAULT (datetime('now','localtime'))
    );

    -- ── upload_batches ────────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS upload_batches (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_id        TEXT UNIQUE NOT NULL,
      filename        TEXT NOT NULL,
      department_id   INTEGER REFERENCES departments(id),
      financial_year  TEXT NOT NULL,
      total_records   INTEGER DEFAULT 0,
      success_records INTEGER DEFAULT 0,
      failed_records  INTEGER DEFAULT 0,
      is_locked       INTEGER DEFAULT 0,
      uploaded_by     INTEGER REFERENCES users(id),
      uploaded_at     TEXT DEFAULT (datetime('now','localtime'))
    );

    -- ── voucher_documents ─────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS voucher_documents (
      id               INTEGER PRIMARY KEY AUTOINCREMENT,
      master_record_id INTEGER NOT NULL REFERENCES master_records(id),
      filename         TEXT NOT NULL,
      original_name    TEXT NOT NULL,
      file_size        INTEGER,
      mime_type        TEXT,
      uploaded_by      INTEGER REFERENCES users(id),
      uploaded_by_name TEXT,
      uploaded_at      TEXT DEFAULT (datetime('now','localtime'))
    );

    -- ── dept_archive_config ───────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS dept_archive_config (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      department_id INTEGER NOT NULL REFERENCES departments(id),
      field_key     TEXT NOT NULL,
      field_label   TEXT NOT NULL,
      field_type    TEXT DEFAULT 'text',
      is_required   INTEGER DEFAULT 0,
      display_order INTEGER DEFAULT 0,
      is_active     INTEGER DEFAULT 1,
      created_by    INTEGER REFERENCES users(id),
      created_at    TEXT DEFAULT (datetime('now','localtime')),
      UNIQUE(department_id, field_key)
    );

    -- ── predefined_remarks ────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS predefined_remarks (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      department_id INTEGER REFERENCES departments(id),
      remark_text   TEXT NOT NULL,
      display_order INTEGER DEFAULT 0,
      is_active     INTEGER DEFAULT 1
    );

    -- ── dept_search_columns ───────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS dept_search_columns (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      department_id INTEGER NOT NULL REFERENCES departments(id),
      field_key     TEXT NOT NULL,
      field_label   TEXT NOT NULL,
      display_order INTEGER DEFAULT 0,
      is_active     INTEGER DEFAULT 1,
      UNIQUE(department_id, field_key)
    );
  `);
}

// ─── Migrate Existing DB (add new columns if not present) ────────────────────
function migrateDatabase() {
  const migrations = [
    // master_records new fields
    'ALTER TABLE master_records ADD COLUMN invoice_date TEXT',
    'ALTER TABLE master_records ADD COLUMN vendor_code TEXT',
    'ALTER TABLE master_records ADD COLUMN po_number TEXT',
    // archive_log new fields
    'ALTER TABLE archive_log ADD COLUMN invoice_date TEXT',
    'ALTER TABLE archive_log ADD COLUMN vendor_code TEXT',
    'ALTER TABLE archive_log ADD COLUMN po_number TEXT',
    // upload_batches lock flag
    'ALTER TABLE upload_batches ADD COLUMN is_locked INTEGER DEFAULT 0',
    // archive_log physical location fields
    'ALTER TABLE archive_log ADD COLUMN archival_room_number TEXT',
    'ALTER TABLE archive_log ADD COLUMN file_number TEXT',
    'ALTER TABLE archive_log ADD COLUMN store_rack_details TEXT',
    // users: per-user archive-edit permission (archival_user only)
    'ALTER TABLE users ADD COLUMN can_edit_archive INTEGER DEFAULT 0',
  ];
  // Fix any NULL remarks that violate NOT NULL constraint in older DB schemas
  try {
    db.exec("UPDATE archive_log SET remarks = '' WHERE remarks IS NULL");
  } catch (_) {}
  for (const sql of migrations) {
    try { db.exec(sql); } catch (_) { /* column already exists — ignore */ }
  }
}

// ─── Seed Default Departments ─────────────────────────────────────────────────
function seedDepartments() {
  const insert = db.prepare(`
    INSERT OR IGNORE INTO departments (name, code, description)
    VALUES (?, ?, ?)
  `);
  const depts = [
    ['Finance', 'FIN', 'Finance and Accounts Department'],
    ['HR', 'HR', 'Human Resources Department'],
    ['Operations', 'OPS', 'Operations Department'],
    ['Procurement', 'PROC', 'Procurement and Supply Chain Department']
  ];
  for (const [name, code, description] of depts) {
    insert.run(name, code, description);
  }
}

// ─── Seed Default Super Admin ─────────────────────────────────────────────────
function seedSuperAdmin() {
  const existing = db.prepare("SELECT id FROM users WHERE username = 'admin'").get();
  if (!existing) {
    const hash = bcrypt.hashSync('Admin@123', 10);
    db.prepare(`
      INSERT INTO users (username, email, password_hash, full_name, role, is_active)
      VALUES ('admin', 'admin@archival.com', ?, 'Super Administrator', 'super_admin', 1)
    `).run(hash);
    console.log('   Default super_admin created: admin / Admin@123');
  }
}

// ─── Seed Finance Archive Config ──────────────────────────────────────────────
function seedFinanceConfig() {
  // Seed default Finance archive fields
  const finDept = db.prepare("SELECT id FROM departments WHERE code = 'FIN'").get();
  if (!finDept) return;

  const existingFields = db.prepare("SELECT COUNT(*) as cnt FROM dept_archive_config WHERE department_id = ?").get(finDept.id);
  if (existingFields.cnt > 0) return;

  const insertField = db.prepare(`
    INSERT OR IGNORE INTO dept_archive_config (department_id, field_key, field_label, field_type, is_required, display_order)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const fields = [
    [finDept.id, 'financial_year',   'Financial Year',    'text',   1, 1],
    [finDept.id, 'voucher_number',   'Voucher Number',    'text',   0, 2],
    [finDept.id, 'vendor_name',      'Vendor Name',       'text',   0, 3],
    [finDept.id, 'amount',           'Amount (INR)',       'number', 0, 4],
    [finDept.id, 'transaction_date', 'Transaction Date',  'date',   0, 5],
    [finDept.id, 'document_type',    'Document Type',     'text',   0, 6],
  ];
  for (const f of fields) insertField.run(...f);

  // Seed predefined remarks (global - department_id NULL)
  const existingRemarks = db.prepare("SELECT COUNT(*) as cnt FROM predefined_remarks").get();
  if (existingRemarks.cnt > 0) return;

  const insertRemark = db.prepare(`
    INSERT INTO predefined_remarks (department_id, remark_text, display_order) VALUES (?, ?, ?)
  `);
  const remarks = [
    'Document verified and matched with physical records',
    'Original invoice received and cross-checked',
    'All approval stamps present. Filed',
    'Vendor details confirmed. Payment reconciled',
    'GRN matched with purchase order. Archived',
    'Budget allocation verified. Approved',
    'Tax details confirmed. Filed for audit',
    'Supporting documents attached. Archived',
    'Duplicate entry — marked for reference only',
    'Pending physical document — digital copy archived',
  ];
  remarks.forEach((r, i) => insertRemark.run(null, r, i + 1));
}

// ─── Seed Finance Search Columns ──────────────────────────────────────────────
function seedFinanceSearchColumns() {
  const finDept = db.prepare("SELECT id FROM departments WHERE code = 'FIN'").get();
  if (!finDept) return;

  // Canonical 10-column config with full labels as required
  const cols = [
    { key: 'voucher_number',   label: 'Voucher Number',  order: 1  },
    { key: 'cost_center',      label: 'Organisation',    order: 2  },
    { key: 'transaction_date', label: 'Voucher Date',    order: 3  },
    { key: 'vendor_code',      label: 'Vendor Code',     order: 4  },
    { key: 'vendor_name',      label: 'Vendor Name',     order: 5  },
    { key: 'po_number',        label: 'PO Number',       order: 6  },
    { key: 'grn_number',       label: 'GRN Number',      order: 7  },
    { key: 'invoice_date',     label: 'Invoice Date',    order: 8  },
    { key: 'invoice_number',   label: 'Invoice Number',  order: 9  },
    { key: 'amount',           label: 'Invoice Amount',  order: 10 },
  ];

  // Always delete + re-insert to keep labels / order in sync
  db.prepare('DELETE FROM dept_search_columns WHERE department_id = ?').run(finDept.id);

  const insert = db.prepare(`
    INSERT INTO dept_search_columns (department_id, field_key, field_label, display_order, is_active)
    VALUES (?, ?, ?, ?, 1)
  `);
  db.transaction(() => { for (const c of cols) insert.run(finDept.id, c.key, c.label, c.order); })();
}

// ─── Seed Finance Predefined Remarks ──────────────────────────────────────────
function seedFinanceRemarks() {
  const finDept = db.prepare("SELECT id FROM departments WHERE code = 'FIN'").get();
  if (!finDept) return;

  // Check if Finance-specific remarks already seeded
  const existing = db.prepare(
    "SELECT COUNT(*) as cnt FROM predefined_remarks WHERE department_id = ? AND is_active = 1"
  ).get(finDept.id).cnt;
  if (existing >= 6) return;

  // Deactivate old global generic remarks
  db.prepare("UPDATE predefined_remarks SET is_active = 0 WHERE department_id IS NULL").run();
  // Deactivate old Finance remarks before re-seeding
  db.prepare("UPDATE predefined_remarks SET is_active = 0 WHERE department_id = ?").run(finDept.id);

  const insert = db.prepare(
    "INSERT INTO predefined_remarks (department_id, remark_text, display_order) VALUES (?, ?, ?)"
  );
  const remarks = [
    'Amount mismatch',
    'Incorrect Voucher Booking',
    'Incorrect GRN Number',
    'Amount mismatch due to GST',
    'Vendor Name Mismatch',
    'Incorrect GRN Amount',
  ];
  db.transaction(() => { remarks.forEach((r, i) => insert.run(finDept.id, r, i + 1)); })();
}

// ─── Initialize Database (called on server start) ─────────────────────────────
function initializeDatabase() {
  try {
    createTables();
    migrateDatabase();
    seedDepartments();
    seedSuperAdmin();
    seedFinanceConfig();
    seedFinanceSearchColumns();
    seedFinanceRemarks();
    console.log('   Database initialized successfully at:', DB_PATH);
  } catch (err) {
    console.error('   Database initialization failed:', err.message);
    process.exit(1);
  }
}

// ─── Audit Log Helper ─────────────────────────────────────────────────────────
/**
 * Append an entry to the audit_log table.
 * @param {number|null} userId
 * @param {string|null} username
 * @param {string|null} fullName
 * @param {string} action         - e.g. 'LOGIN', 'ARCHIVE_SUBMIT'
 * @param {string|null} entityType - e.g. 'master_record', 'user'
 * @param {string|null} entityId
 * @param {object|string|null} details - will be JSON.stringified if object
 * @param {string|null} ipAddress
 * @param {string|null} userAgent
 */
function logAudit(userId, username, fullName, action, entityType, entityId, details, ipAddress, userAgent) {
  try {
    const detailsStr = details
      ? (typeof details === 'string' ? details : JSON.stringify(details))
      : null;
    db.prepare(`
      INSERT INTO audit_log
        (user_id, username, full_name, action, entity_type, entity_id, details, ip_address, user_agent)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      userId || null,
      username || null,
      fullName || null,
      action,
      entityType || null,
      entityId ? String(entityId) : null,
      detailsStr,
      ipAddress || null,
      userAgent || null
    );
  } catch (err) {
    // Audit failures must never crash the main flow
    console.error('Audit log error:', err.message);
  }
}

module.exports = { db, initializeDatabase, logAudit };
