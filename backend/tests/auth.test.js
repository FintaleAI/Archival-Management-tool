const { getAgent, loginAsAdmin, resetTestDatabase } = require('./helpers/testApp');

beforeAll(async () => {
  await resetTestDatabase();
});

describe('POST /api/auth/login', () => {
  test('returns 200 and user object on valid credentials', async () => {
    const agent = getAgent();
    const res = await agent
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'Admin@123' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user).toMatchObject({
      username: 'admin',
      role:     'super_admin',
    });
    // Token must NOT be in response body (HttpOnly cookie instead)
    expect(res.body.data.token).toBeUndefined();
    // Cookie must be set
    expect(res.headers['set-cookie']).toBeDefined();
    expect(res.headers['set-cookie'].some(c => c.startsWith('auth_token='))).toBe(true);
  });

  test('returns 401 on wrong password', async () => {
    const agent = getAgent();
    const res = await agent
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'wrongpassword' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('returns 401 on non-existent user', async () => {
    const agent = getAgent();
    const res = await agent
      .post('/api/auth/login')
      .send({ username: 'nobody', password: 'anything' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('returns 400 when fields are missing', async () => {
    const agent = getAgent();
    const res = await agent
      .post('/api/auth/login')
      .send({ username: 'admin' }); // no password

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.errors).toBeDefined();
  });
});

describe('GET /api/auth/me', () => {
  test('returns current user when authenticated', async () => {
    const agent = await loginAsAdmin();
    const res = await agent.get('/api/auth/me');

    expect(res.status).toBe(200);
    expect(res.body.data.user.username).toBe('admin');
  });

  test('returns 401 when not authenticated', async () => {
    const agent = getAgent();
    const res = await agent.get('/api/auth/me');
    expect(res.status).toBe(401);
  });
});

describe('POST /api/auth/logout', () => {
  test('clears auth cookie and returns 200', async () => {
    const agent = await loginAsAdmin();
    const res = await agent.post('/api/auth/logout');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    // Cookie should be cleared (max-age=0 or expires in past)
    const cookies = res.headers['set-cookie'] || [];
    const authCookie = cookies.find(c => c.startsWith('auth_token='));
    expect(authCookie).toBeDefined();
    expect(authCookie).toMatch(/Max-Age=0|Expires=Thu, 01 Jan 1970/i);
  });

  test('returns 401 after logout', async () => {
    const agent = await loginAsAdmin();
    await agent.post('/api/auth/logout');
    const res = await agent.get('/api/auth/me');
    expect(res.status).toBe(401);
  });
});
