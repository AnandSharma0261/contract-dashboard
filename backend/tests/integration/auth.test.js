const { describe, test, before, beforeEach, after } = require('node:test');
const expect = require('../expect');
const request = require('supertest');
const { app, setup, reset, teardown } = require('../helpers');

before(setup);
beforeEach(reset);
after(teardown);

describe('auth', () => {
  const body = { name: 'Jane', email: 'Jane@Example.com', password: 'secret123' };

  test('signup creates a normal user and sets a cookie', async () => {
    const res = await request(app).post('/api/auth/signup').send({ ...body, role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('user');
    expect(res.body.data.user.email).toBe('jane@example.com');
    expect(res.body.data.user.password).toBeUndefined();
    expect(res.headers['set-cookie'][0]).toMatch(/token=.*HttpOnly/);
  });

  test('signup rejects weak password and duplicate email', async () => {
    const weak = await request(app).post('/api/auth/signup').send({ ...body, password: 'short' });
    expect(weak.status).toBe(400);

    await request(app).post('/api/auth/signup').send(body);
    const dup = await request(app).post('/api/auth/signup').send(body);
    expect(dup.status).toBe(409);
  });

  test('login works with cookie and rejects wrong password', async () => {
    await request(app).post('/api/auth/signup').send(body);

    const bad = await request(app).post('/api/auth/login').send({ email: body.email, password: 'wrong1234' });
    expect(bad.status).toBe(401);

    const agent = request.agent(app);
    const ok = await agent.post('/api/auth/login').send({ email: body.email, password: body.password });
    expect(ok.status).toBe(200);

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.data.user.name).toBe('Jane');
  });

  test('protected routes need a valid token', async () => {
    expect((await request(app).get('/api/contracts')).status).toBe(401);
    expect((await request(app).get('/api/contracts').set('Authorization', 'Bearer junk')).status).toBe(401);
  });

  test('operator injection in login is rejected', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: { $gt: '' }, password: { $gt: '' } });
    expect(res.status).toBe(400);
  });
});
