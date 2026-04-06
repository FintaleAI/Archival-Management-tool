const { loginAsAdmin, resetTestDatabase, createTestDepartment } = require('./helpers/testApp');

describe('Departments API', () => {
  let agent;

  beforeAll(async () => {
    await resetTestDatabase();
  });

  beforeEach(async () => {
    agent = await loginAsAdmin();
  });

  describe('GET /api/departments', () => {
    test('returns list of active departments', async () => {
      const res = await agent.get('/api/departments');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.departments)).toBe(true);
      // Seeded departments should exist
      const names = res.body.data.departments.map(d => d.name);
      expect(names).toContain('Finance');
    });

    test('returns 401 without auth', async () => {
      const { getAgent } = require('./helpers/testApp');
      const res = await getAgent().get('/api/departments');
      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/departments', () => {
    test('creates a department with valid data', async () => {
      const res = await agent
        .post('/api/departments')
        .send({ name: 'Legal Department', code: 'LEG', description: 'Legal team' });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.department).toMatchObject({ name: 'Legal Department', code: 'LEG' });
    });

    test('returns 400 when name is missing', async () => {
      const res = await agent
        .post('/api/departments')
        .send({ code: 'XYZ' });

      expect(res.status).toBe(400);
      expect(res.body.errors).toBeDefined();
    });

    test('returns 409 on duplicate code', async () => {
      await agent.post('/api/departments').send({ name: 'IT Dept', code: 'IT1' });
      const res = await agent.post('/api/departments').send({ name: 'IT Dept 2', code: 'IT1' });
      expect(res.status).toBe(409);
    });
  });

  describe('PUT /api/departments/:id', () => {
    test('updates department name', async () => {
      const id = await createTestDepartment({ name: 'Old Name', code: 'OLD' });
      const res = await agent
        .put(`/api/departments/${id}`)
        .send({ name: 'New Name' });

      expect(res.status).toBe(200);
      expect(res.body.data.department.name).toBe('New Name');
    });

    test('returns 400 for invalid code format', async () => {
      const id = await createTestDepartment({ name: 'Test Dep', code: 'TDP' });
      const res = await agent
        .put(`/api/departments/${id}`)
        .send({ code: 'invalid code!' }); // spaces/special chars not allowed

      expect(res.status).toBe(400);
    });
  });
});
