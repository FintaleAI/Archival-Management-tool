-- ============================================================
-- Archival Management Tool - Database Schema (SQLite)
-- ============================================================
-- Run this to create all tables from scratch.
-- The seed.js script will populate initial data.
-- ============================================================

PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

-- ============================================================
-- DEPARTMENTS
-- ============================================================
CREATE TABLE IF NOT EXISTS departments (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT    NOT NULL UNIQUE,
    code        TEXT    NOT NULL UNIQUE,
    description TEXT,
    is_active   INTEGER NOT NULL DEFAULT 1,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

-- ============================================================
-- USERS
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT    NOT NULL UNIQUE,
    email         TEXT    NOT NULL UNIQUE,
    password_hash TEXT    NOT NULL,
    full_name     TEXT    NOT NULL,
    role          TEXT    NOT NULL CHECK(role IN ('super_admin','controller_admin','archival_user','hod_viewer')),
    department_id INTEGER REFERENCES departments(id),
    is_active     INTEGER NOT NULL DEFAULT 1,
    last_login    TEXT,
    created_by    INTEGER REFERENCES users(id),
    created_at    TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
    updated_at    TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

-- ============================================================
-- MASTER RECORDS (raw imported data)
-- ============================================================
CREATE TABLE IF NOT EXISTS master_records (
    id                    INTEGER PRIMARY KEY AUTOINCREMENT,
    department_id         INTEGER NOT NULL REFERENCES departments(id),
    financial_year        TEXT    NOT NULL,
    voucher_number        TEXT,
    grn_number            TEXT,
    invoice_number        TEXT,
    vendor_name           TEXT,
    amount                REAL,
    transaction_date      TEXT,
    description           TEXT,
    document_type         TEXT,
    cost_center           TEXT,
    gl_account            TEXT,
    is_archived           INTEGER NOT NULL DEFAULT 0,
    is_flagged_for_review INTEGER NOT NULL DEFAULT 0,
    uploaded_by           INTEGER REFERENCES users(id),
    uploaded_at           TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
    batch_id              TEXT
);

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_master_voucher      ON master_records(voucher_number);
CREATE INDEX IF NOT EXISTS idx_master_grn          ON master_records(grn_number);
CREATE INDEX IF NOT EXISTS idx_master_invoice      ON master_records(invoice_number);
CREATE INDEX IF NOT EXISTS idx_master_dept_fy      ON master_records(department_id, financial_year);
CREATE INDEX IF NOT EXISTS idx_master_archived     ON master_records(is_archived);
CREATE INDEX IF NOT EXISTS idx_master_date         ON master_records(transaction_date);

-- ============================================================
-- UPLOAD BATCHES (tracks each Excel import)
-- ============================================================
CREATE TABLE IF NOT EXISTS upload_batches (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    batch_id        TEXT    NOT NULL UNIQUE,
    filename        TEXT    NOT NULL,
    department_id   INTEGER REFERENCES departments(id),
    financial_year  TEXT    NOT NULL,
    total_records   INTEGER NOT NULL DEFAULT 0,
    success_records INTEGER NOT NULL DEFAULT 0,
    failed_records  INTEGER NOT NULL DEFAULT 0,
    uploaded_by     INTEGER REFERENCES users(id),
    uploaded_at     TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

-- ============================================================
-- ARCHIVE LOG (immutable - records archived here stay forever)
-- ============================================================
CREATE TABLE IF NOT EXISTS archive_log (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    master_record_id INTEGER NOT NULL REFERENCES master_records(id),
    department_id    INTEGER NOT NULL REFERENCES departments(id),
    financial_year   TEXT    NOT NULL,
    voucher_number   TEXT,
    grn_number       TEXT,
    invoice_number   TEXT,
    vendor_name      TEXT,
    amount           REAL,
    transaction_date TEXT,
    description      TEXT,
    document_type    TEXT,
    cost_center      TEXT,
    gl_account       TEXT,
    remarks          TEXT    NOT NULL,
    archived_by      INTEGER NOT NULL REFERENCES users(id),
    archived_by_name TEXT    NOT NULL,
    archive_date     TEXT    NOT NULL,  -- YYYY-MM-DD
    archive_time     TEXT    NOT NULL,  -- HH:MM:SS
    archived_at      TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

-- Index for archive log queries
CREATE INDEX IF NOT EXISTS idx_archive_dept_fy    ON archive_log(department_id, financial_year);
CREATE INDEX IF NOT EXISTS idx_archive_date        ON archive_log(archive_date);
CREATE INDEX IF NOT EXISTS idx_archive_by          ON archive_log(archived_by);
CREATE INDEX IF NOT EXISTS idx_archive_master_id   ON archive_log(master_record_id);
CREATE INDEX IF NOT EXISTS idx_archive_voucher     ON archive_log(voucher_number);

-- ============================================================
-- REVIEW FLAGS (flag records for supervisor review before archive)
-- ============================================================
CREATE TABLE IF NOT EXISTS review_flags (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    master_record_id INTEGER NOT NULL REFERENCES master_records(id),
    marked_by        INTEGER NOT NULL REFERENCES users(id),
    marked_by_name   TEXT    NOT NULL,
    remarks          TEXT,
    resolved         INTEGER NOT NULL DEFAULT 0,
    resolved_by      INTEGER REFERENCES users(id),
    resolved_at      TEXT,
    marked_at        TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

-- ============================================================
-- AUDIT LOG (append-only activity trail)
-- ============================================================
CREATE TABLE IF NOT EXISTS audit_log (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER REFERENCES users(id),
    username    TEXT,
    full_name   TEXT,
    action      TEXT    NOT NULL,   -- LOGIN, LOGOUT, SEARCH, ARCHIVE_SUBMIT, etc.
    entity_type TEXT,               -- master_record, archive_log, user, department
    entity_id   TEXT,
    details     TEXT,               -- JSON string with extra info
    ip_address  TEXT,
    user_agent  TEXT,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

-- Index for audit log queries
CREATE INDEX IF NOT EXISTS idx_audit_user_id   ON audit_log(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_action    ON audit_log(action);
CREATE INDEX IF NOT EXISTS idx_audit_created   ON audit_log(created_at);

-- ============================================================
-- VIEWS (for convenience in reporting)
-- ============================================================

-- Archive log with department name and user info
CREATE VIEW IF NOT EXISTS v_archive_log AS
SELECT
    al.*,
    d.name  AS department_name,
    d.code  AS department_code,
    u.email AS archived_by_email
FROM archive_log al
LEFT JOIN departments d ON al.department_id = d.id
LEFT JOIN users u ON al.archived_by = u.id;

-- Master records with department name
CREATE VIEW IF NOT EXISTS v_master_records AS
SELECT
    mr.*,
    d.name  AS department_name,
    d.code  AS department_code,
    u.username AS uploaded_by_username
FROM master_records mr
LEFT JOIN departments d ON mr.department_id = d.id
LEFT JOIN users u ON mr.uploaded_by = u.id;

-- ============================================================
-- END OF SCHEMA
-- ============================================================
