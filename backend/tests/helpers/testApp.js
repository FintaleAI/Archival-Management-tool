/**
 * Test application factory.
 *
 * Uses an in-memory SQLite database (:memory:) so tests never touch
 * the real archival.db and each test suite gets a clean slate.
 */

// Set env vars BEFORE any module is required (server.js validates on load)
process.env.JWT_SECRET    = 'test_jwt_secret_for_testing_only';
process.env.JWT_EXPIRES_IN = '1h';
process.env.NODE_ENV      = 'test';
process.env.DB_PATH       = ':memory:';

const request = require('supertest');
const app     = require('../../server');
const { db }  = require('../../src/config/database');

/**
 * Returns a supertest agent bound to the app.
 * The agent persists cookies across requests (needed for HttpOnly cookie auth).
 */
function getAgent() {
  return request.agent(app);
}

/**
 * Logs in as admin and returns a supertest agent with the auth cookie set.
 */
async function loginAsAdmin() {
  const agent = getAgent();
  const res = await agent
    .post('/api/auth/login')
    .send({ username: 'admin', password: 'Admin@123' });
  if (res.status !== 200) throw new Error(`Admin login failed: ${res.body.message}`);
  return agent;
}

/**
 * Creates a test user via direct DB insert and returns their id.
 * Useful for setting up fixtures without going through the API.
 */
function createTestUser({ username, role = 'archival_user', departmentId = null } = {}) {
  const bcrypt = require('bcryptjs');
  const hash   = bcrypt.hashSync('Test@1234', 10);
  const result = db.prepare(`
    INSERT INTO users (username, email, password_hash, full_name, role, department_id, is_active)
    VALUES (?, ?, ?, ?, ?, ?, 1)
  `).run(
    username,
    `${username}@test.com`,
    hash,
    `Test ${username}`,
    role,
    departmentId
  );
  return result.lastInsertRowid;
}

/**
 * Creates a test department and returns its id.
 */
function createTestDepartment({ name = 'Test Dept', code = 'TST' } = {}) {
  const result = db.prepare(
    'INSERT OR IGNORE INTO departments (name, code, description) VALUES (?, ?, ?)'
  ).run(name, code, 'Test department');
  return db.prepare('SELECT id FROM departments WHERE code = ?').get(code)?.id;
}

/**
 * Inserts a master_record directly for archive tests.
 */
function createTestRecord({ departmentId, uploadedBy, voucherNumber = 'VCH-TEST-001' } = {}) {
  const result = db.prepare(`
    INSERT INTO master_records
      (department_id, financial_year, voucher_number, vendor_name, amount, uploaded_by, batch_id)
    VALUES (?, '2024-25', ?, 'Test Vendor', 1000, ?, 'test-batch-001')
  `).run(departmentId, voucherNumber, uploadedBy);
  return result.lastInsertRowid;
}

module.exports = { getAgent, loginAsAdmin, createTestUser, createTestDepartment, createTestRecord, db };
