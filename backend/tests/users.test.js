const { loginAsAdmin, resetTestDatabase, createTestUser } = require('./helpers/testApp');

describe('Users API', () => {
  let agent;

  beforeAll(async () => {
    await resetTestDatabase();
  });

  beforeEach(async () => {
    agent = await loginAsAdmin();
  });

  describe('GET /api/users', () => {
    test('returns list of users for super_admin', async () => {
      const res = await agent.get('/api/users');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data.users)).toBe(true);
      expect(res.body.data.pagination).toBeDefined();
    });
  });

  describe('POST /api/users', () => {
    test('creates a user with valid data', async () => {
      const res = await agent.post('/api/users').send({
        username:  'testuser01',
        email:     'testuser01@example.com',
        password:  'Test@12345',
        full_name: 'Test User One',
        role:      'archival_user',
      });

      expect(res.status).toBe(201);
      expect(res.body.data.user).toMatchObject({
        username: 'testuser01',
        role:     'archival_user',
      });
    });

    test('returns 400 when username is too short', async () => {
      const res = await agent.post('/api/users').send({
        username:  'ab',
        email:     'ab@test.com',
        password:  'Test@12345',
        full_name: 'AB',
        role:      'hod_viewer',
      });
      expect(res.status).toBe(400);
      expect(res.body.errors.some(e => e.field === 'username')).toBe(true);
    });

    test('returns 400 for invalid role', async () => {
      const res = await agent.post('/api/users').send({
        username:  'validuser',
        email:     'valid@test.com',
        password:  'Test@12345',
        full_name: 'Valid User',
        role:      'god_mode',
      });
      expect(res.status).toBe(400);
    });

    test('returns 400 when password is too short', async () => {
      const res = await agent.post('/api/users').send({
        username:  'shortpass',
        email:     'short@test.com',
        password:  '123',
        full_name: 'Short Pass',
        role:      'hod_viewer',
      });
      expect(res.status).toBe(400);
    });

    test('returns 409 on duplicate username', async () => {
      await agent.post('/api/users').send({
        username: 'dupuser', email: 'dup1@test.com',
        password: 'Test@12345', full_name: 'Dup One', role: 'hod_viewer',
      });
      const res = await agent.post('/api/users').send({
        username: 'dupuser', email: 'dup2@test.com',
        password: 'Test@12345', full_name: 'Dup Two', role: 'hod_viewer',
      });
      expect(res.status).toBe(409);
    });
  });

  describe('PUT /api/users/:id/toggle-status', () => {
    test('deactivates then reactivates a user', async () => {
      const userId = await createTestUser({ username: 'toggleme', role: 'hod_viewer' });

      const deactivate = await agent.put(`/api/users/${userId}/toggle-status`);
      expect(deactivate.status).toBe(200);
      expect(deactivate.body.data.is_active).toBe(false);

      const reactivate = await agent.put(`/api/users/${userId}/toggle-status`);
      expect(reactivate.status).toBe(200);
      expect(reactivate.body.data.is_active).toBe(true);
    });
  });

  describe('DELETE /api/users/:id', () => {
    test('soft-deletes (deactivates) a user', async () => {
      const userId = await createTestUser({ username: 'deleteme', role: 'hod_viewer' });
      const res = await agent.delete(`/api/users/${userId}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    test('returns 400 when trying to delete own account', async () => {
      const meRes = await agent.get('/api/auth/me');
      const myId  = meRes.body.data.user.id;
      const res   = await agent.delete(`/api/users/${myId}`);
      expect(res.status).toBe(400);
    });
  });
});
