// ─── Roles ──────────────────────────────────────────────────────────────────
const ROLES = {
  SUPER_ADMIN:      'super_admin',
  CONTROLLER_ADMIN: 'controller_admin',
  ARCHIVAL_USER:    'archival_user',
  HOD_VIEWER:       'hod_viewer',
};

// All roles that can log in
const ALL_ROLES = Object.values(ROLES);

// Roles with write access (can create/update/delete records)
const WRITE_ROLES = [ROLES.SUPER_ADMIN, ROLES.CONTROLLER_ADMIN, ROLES.ARCHIVAL_USER];

// Roles with admin-level privileges
const ADMIN_ROLES = [ROLES.SUPER_ADMIN, ROLES.CONTROLLER_ADMIN];

// ─── Record Statuses ────────────────────────────────────────────────────────
const RECORD_STATUS = {
  PENDING:      'pending',
  ARCHIVED:     'archived',
  UNDER_REVIEW: 'under_review',
};

// ─── Audit Actions ──────────────────────────────────────────────────────────
const AUDIT_ACTIONS = {
  LOGIN:              'LOGIN',
  LOGOUT:             'LOGOUT',
  USER_CREATE:        'USER_CREATE',
  USER_UPDATE:        'USER_UPDATE',
  USER_DELETE:        'USER_DELETE',
  USER_TOGGLE_STATUS: 'USER_TOGGLE_STATUS',
  DEPT_CREATE:        'DEPT_CREATE',
  DEPT_UPDATE:        'DEPT_UPDATE',
  DEPT_DELETE:        'DEPT_DELETE',
  MASTER_UPLOAD:      'MASTER_UPLOAD',
  MASTER_DELETE:      'MASTER_DELETE',
  BATCH_DELETE:       'BATCH_DELETE',
  BATCH_LOCK:         'BATCH_LOCK',
  ARCHIVE_SUBMIT:     'ARCHIVE_SUBMIT',
  ARCHIVE_DELETE:     'ARCHIVE_DELETE',
  ARCHIVE_LOCATION_UPDATE: 'ARCHIVE_LOCATION_UPDATE',
  FLAG_REVIEW:        'FLAG_REVIEW',
  FLAG_RESOLVE:       'FLAG_RESOLVE',
  DOC_UPLOAD:         'DOC_UPLOAD',
  DOC_DELETE:         'DOC_DELETE',
};

// ─── Document Types ─────────────────────────────────────────────────────────
const DOCUMENT_TYPES = {
  INVOICE:       'Invoice',
  GRN:           'GRN',
  PO:            'Purchase Order',
  PAYMENT:       'Payment Voucher',
  JOURNAL:       'Journal Voucher',
  CREDIT_NOTE:   'Credit Note',
  DEBIT_NOTE:    'Debit Note',
};

// ─── Pagination Defaults ────────────────────────────────────────────────────
const PAGINATION = {
  DEFAULT_PAGE:  1,
  DEFAULT_LIMIT: 25,
  MAX_LIMIT:     200,
};

// ─── File Upload Limits ─────────────────────────────────────────────────────
const UPLOAD = {
  MAX_EXCEL_SIZE_MB: 10,
  MAX_DOC_SIZE_MB:   20,
  ALLOWED_EXCEL_TYPES: ['.xlsx', '.xls'],
  ALLOWED_DOC_TYPES:   ['.pdf', '.jpg', '.jpeg', '.png', '.doc', '.docx'],
};

module.exports = {
  ROLES,
  ALL_ROLES,
  WRITE_ROLES,
  ADMIN_ROLES,
  RECORD_STATUS,
  AUDIT_ACTIONS,
  DOCUMENT_TYPES,
  PAGINATION,
  UPLOAD,
};
