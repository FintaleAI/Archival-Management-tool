const {
  loginAsAdmin, resetTestDatabase,
  createTestDepartment, createTestRecord,
  prisma,
} = require('./helpers/testApp');

describe('Archive API', () => {
  let agent;
  let deptId;
  let adminId;

  beforeAll(async () => {
    await resetTestDatabase();
  });

  beforeEach(async () => {
    agent   = await loginAsAdmin();
    deptId  = await createTestDepartment({ name: 'Archive Test Dept', code: 'ART' });
    const admin = await prisma.user.findFirst({ where: { username: 'admin' } });
    adminId = admin.id;
  });

  describe('POST /api/archive/submit', () => {
    test('archives a pending record successfully', async () => {
      const recordId = await createTestRecord({ departmentId: deptId, uploadedBy: adminId });

      const res = await agent.post('/api/archive/submit').send({
        master_record_id:     recordId,
        remarks:              'Verified and archived',
        archival_room_number: 'Room 1',
        file_number:          'F-001',
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.archive).toBeDefined();
      expect(res.body.data.archive.remarks).toBe('Verified and archived');

      // master_record should now be marked is_archived = true
      const record = await prisma.masterRecord.findUnique({
        where:  { id: recordId },
        select: { isArchived: true },
      });
      expect(record.isArchived).toBe(true);
    });

    test('returns 400 when master_record_id is missing', async () => {
      const res = await agent.post('/api/archive/submit').send({ remarks: 'test' });
      expect(res.status).toBe(400);
    });

    test('returns 409 when record is already archived', async () => {
      const recordId = await createTestRecord({
        departmentId:  deptId,
        uploadedBy:    adminId,
        voucherNumber: 'VCH-DUP-001',
      });

      await agent.post('/api/archive/submit').send({
        master_record_id: recordId,
        remarks:          'First archive',
      });

      const res = await agent.post('/api/archive/submit').send({
        master_record_id: recordId,
        remarks:          'Second attempt',
      });
      expect(res.status).toBe(409);
    });
  });

  describe('GET /api/archive/log', () => {
    test('returns paginated archive log', async () => {
      const res = await agent.get('/api/archive/log');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.entries)).toBe(true);
      expect(res.body.data.pagination).toBeDefined();
    });

    test('returns 401 without authentication', async () => {
      const { getAgent } = require('./helpers/testApp');
      const res = await getAgent().get('/api/archive/log');
      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/archive/flag-review', () => {
    test('flags a record for review', async () => {
      const recordId = await createTestRecord({
        departmentId:  deptId,
        uploadedBy:    adminId,
        voucherNumber: 'VCH-FLAG-001',
      });

      const res = await agent.post('/api/archive/flag-review').send({
        master_record_id: recordId,
        remarks:          'Needs supervisor review',
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);

      const record = await prisma.masterRecord.findUnique({
        where:  { id: recordId },
        select: { isFlaggedForReview: true },
      });
      expect(record.isFlaggedForReview).toBe(true);
    });

    test('returns 400 when master_record_id is missing', async () => {
      const res = await agent.post('/api/archive/flag-review').send({ remarks: 'test' });
      expect(res.status).toBe(400);
    });
  });
});
