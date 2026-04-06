/**
 * Test application factory.
 *
 * Uses the DATABASE_URL_TEST Neon database so tests never touch the
 * production database. Each test suite calls resetTestDatabase() to
 * start from a clean, seeded state.
 */

// Set env vars BEFORE any module is required (server.js validates on load)
process.env.JWT_SECRET     = 'test_jwt_secret_for_testing_only';
process.env.JWT_EXPIRES_IN = '1h';
process.env.NODE_ENV       = 'test';

// Point Prisma at the test database
if (process.env.DATABASE_URL_TEST) {
  process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;
}
if (process.env.DIRECT_URL_TEST) {
  process.env.DIRECT_URL = process.env.DIRECT_URL_TEST;
}

const request = require('supertest');
const bcrypt  = require('bcryptjs');
const app     = require('../../server');
const prisma  = require('../../src/config/prisma');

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
  if (res.status !== 200) throw new Error(`Admin login failed: ${JSON.stringify(res.body)}`);
  return agent;
}

/**
 * Truncates all tables (in FK-safe order) then re-seeds the admin user.
 * Call in beforeAll of each test suite to guarantee a clean slate.
 */
async function resetTestDatabase() {
  await prisma.auditLog.deleteMany({});
  await prisma.archiveLog.deleteMany({});
  await prisma.reviewFlag.deleteMany({});
  await prisma.voucherDocument.deleteMany({});
  await prisma.deptArchiveConfig.deleteMany({});
  await prisma.deptSearchColumn.deleteMany({});
  await prisma.predefinedRemark.deleteMany({});
  await prisma.masterRecord.deleteMany({});
  await prisma.uploadBatch.deleteMany({});
  await prisma.user.deleteMany({});
  await prisma.department.deleteMany({});

  // Seed the admin user
  const hash = await bcrypt.hash('Admin@123', 10);
  await prisma.user.create({
    data: {
      username:     'admin',
      email:        'admin@example.com',
      passwordHash: hash,
      fullName:     'System Administrator',
      role:         'super_admin',
      isActive:     true,
    },
  });

  // Seed the Finance department (tests rely on it being present)
  await prisma.department.create({
    data: { name: 'Finance', code: 'FIN', description: 'Finance Department' },
  });
}

/**
 * Creates a test user via Prisma and returns the new user's id.
 */
async function createTestUser({ username, role = 'archival_user', departmentId = null } = {}) {
  const hash = await bcrypt.hash('Test@1234', 10);
  const user = await prisma.user.create({
    data: {
      username,
      email:        `${username}@test.com`,
      passwordHash: hash,
      fullName:     `Test ${username}`,
      role,
      departmentId,
      isActive:     true,
    },
  });
  return user.id;
}

/**
 * Creates a test department and returns its id.
 */
async function createTestDepartment({ name = 'Test Dept', code = 'TST' } = {}) {
  const dept = await prisma.department.upsert({
    where:  { code },
    update: {},
    create: { name, code, description: 'Test department' },
  });
  return dept.id;
}

/**
 * Inserts a master_record directly via Prisma for archive tests.
 */
async function createTestRecord({ departmentId, uploadedBy, voucherNumber = 'VCH-TEST-001' } = {}) {
  const record = await prisma.masterRecord.create({
    data: {
      departmentId,
      financialYear: '2024-25',
      voucherNumber,
      vendorName:    'Test Vendor',
      amount:        1000,
      uploadedBy,
      batchId:       'test-batch-001',
    },
  });
  return record.id;
}

module.exports = {
  getAgent, loginAsAdmin, resetTestDatabase,
  createTestUser, createTestDepartment, createTestRecord,
  prisma,
};
