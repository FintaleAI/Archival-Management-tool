// ─── Roles ──────────────────────────────────────────────────────────────────
export const ROLES = {
  SUPER_ADMIN:      'super_admin',
  CONTROLLER_ADMIN: 'controller_admin',
  ARCHIVAL_USER:    'archival_user',
  HOD_VIEWER:       'hod_viewer',
};

export const ADMIN_ROLES   = [ROLES.SUPER_ADMIN, ROLES.CONTROLLER_ADMIN];
export const WRITE_ROLES   = [ROLES.SUPER_ADMIN, ROLES.CONTROLLER_ADMIN, ROLES.ARCHIVAL_USER];
export const ALL_ROLES     = Object.values(ROLES);

// Human-readable role labels for display
export const ROLE_LABELS = {
  [ROLES.SUPER_ADMIN]:      'Super Admin',
  [ROLES.CONTROLLER_ADMIN]: 'Controller Admin',
  [ROLES.ARCHIVAL_USER]:    'Archival User',
  [ROLES.HOD_VIEWER]:       'HOD Viewer',
};

// ─── Record Statuses ────────────────────────────────────────────────────────
export const RECORD_STATUS = {
  PENDING:      'pending',
  ARCHIVED:     'archived',
  UNDER_REVIEW: 'under_review',
};

export const STATUS_LABELS = {
  [RECORD_STATUS.PENDING]:      'Pending',
  [RECORD_STATUS.ARCHIVED]:     'Archived',
  [RECORD_STATUS.UNDER_REVIEW]: 'Under Review',
};

// Tailwind color classes per status (for badges)
export const STATUS_COLORS = {
  [RECORD_STATUS.PENDING]:      'bg-yellow-100 text-yellow-800',
  [RECORD_STATUS.ARCHIVED]:     'bg-green-100 text-green-800',
  [RECORD_STATUS.UNDER_REVIEW]: 'bg-blue-100 text-blue-800',
};

// ─── Route Paths ────────────────────────────────────────────────────────────
export const ROUTES = {
  LOGIN:           '/login',
  DASHBOARD:       '/dashboard',
  MASTER_IMPORT:   '/master-import',
  SEARCH_ARCHIVE:  '/search-archive',
  ARCHIVE_LOG:     '/archive-log',
  ARCHIVED_RECORDS:'/archived-records',
  AUDIT_LOG:       '/audit-log',
  REPORTS:         '/reports',
  USERS:           '/users',
  DEPARTMENTS:     '/departments',
  ARCHIVE_CONFIG:  '/archive-config',
  USER_GUIDE:      '/user-guide',
};

// ─── Pagination Defaults ─────────────────────────────────────────────────────
export const PAGINATION = {
  DEFAULT_PAGE:  1,
  DEFAULT_LIMIT: 25,
};

export const PAGINATION_LIMITS = [10, 25, 50];

// ─── Financial Years ─────────────────────────────────────────────────────────
// Generate FY options from 2020-21 up to current+1 year
export function getFinancialYears() {
  const currentYear = new Date().getFullYear();
  const years = [];
  for (let y = 2020; y <= currentYear + 1; y++) {
    years.push(`${y}-${String(y + 1).slice(-2)}`);
  }
  return years.reverse();
}

// ─── Local Storage Keys ───────────────────────────────────────────────────────
export const STORAGE_KEYS = {
  AUTH_TOKEN: 'auth_token',
  AUTH_USER:  'auth_user',
};
