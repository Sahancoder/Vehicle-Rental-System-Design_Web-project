import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../apps/backend/src/app.js';
import { prisma } from '../../apps/backend/src/database/prisma.js';

// Own email domain so cleanup never touches users created by other test files
const domain = `@auth-${Date.now()}.test-drivego-auth.lk`;
const email = `main${domain}`;
const otherEmail = `other${domain}`;
const oldPassword = 'Password123';
const newPassword = 'NewPassword456';
const api = '/api/v1/auth';
const userData = { fullName: 'Auth Test', email, phone: '+94 77 111 2222', password: oldPassword };

describe('Auth API', () => {
  const app = createApp();
  const agent = request.agent(app);
  const secondDevice = request.agent(app);
  const otherUser = request.agent(app);

  async function cleanUp() {
    const users = await prisma.user.findMany({
      where: { email: { endsWith: domain } },
      select: { id: true },
    });
    for (const { id } of users) {
      await prisma.session.deleteMany({ where: { data: { contains: `"userId":"${id}"` } } });
      await prisma.auditLog.deleteMany({ where: { userId: id } });
    }
    await prisma.user.deleteMany({ where: { email: { endsWith: domain } } });
  }

  beforeAll(cleanUp);
  afterAll(cleanUp);

  it('registers a customer with an HTTP-only cookie and ignores a requested role', async () => {
    const res = await agent.post(`${api}/register`).send({ ...userData, role: 'ADMIN' });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('CUSTOMER');
    expect(res.body.data.user).not.toHaveProperty('passwordHash');
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toContain('drivego.sid=');
    expect(cookie).toContain('HttpOnly');
  });

  it('rejects a duplicate email', async () => {
    const res = await request(app).post(`${api}/register`).send(userData);
    expect(res.status).toBe(409);
  });

  it('rejects a weak password and explains why', async () => {
    const res = await request(app)
      .post(`${api}/register`)
      .send({ ...userData, email: `weak${domain}`, password: 'password123' });
    expect(res.status).toBe(422);
    expect(res.body.error.details.password).toContain('Password must include an uppercase letter');
  });

  it('accepts a correct login and rejects a wrong password', async () => {
    const ok = await secondDevice.post(`${api}/login`).send({ email, password: oldPassword });
    expect(ok.status).toBe(200);
    const bad = await request(app).post(`${api}/login`).send({ email, password: 'Wrong123' });
    expect(bad.status).toBe(401);
  });

  it('protects /me', async () => {
    expect((await request(app).get(`${api}/me`)).status).toBe(401);
    const res = await agent.get(`${api}/me`);
    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(email);
  });

  it('updates the profile', async () => {
    const res = await agent
      .patch(`${api}/profile`)
      .send({ fullName: 'Updated Name', phone: '+94 77 999 8888' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.fullName).toBe('Updated Name');
  });

  it('rejects a wrong current password and a reused password', async () => {
    const wrong = await agent
      .patch(`${api}/password`)
      .send({ currentPassword: 'Wrong123', newPassword });
    expect(wrong.status).toBe(400);
    expect(wrong.body.error.code).toBe('INVALID_PASSWORD');

    const reused = await agent
      .patch(`${api}/password`)
      .send({ currentPassword: oldPassword, newPassword: oldPassword });
    expect(reused.status).toBe(400);
    expect(reused.body.error.code).toBe('PASSWORD_UNCHANGED');
  });

  it('changes the password and logs out only the other devices of that user', async () => {
    const other = await otherUser.post(`${api}/register`).send({ ...userData, email: otherEmail });
    expect(other.status).toBe(201);

    const res = await agent
      .patch(`${api}/password`)
      .send({ currentPassword: oldPassword, newPassword });
    expect(res.status).toBe(200);

    expect((await agent.get(`${api}/me`)).status).toBe(200);
    expect((await secondDevice.get(`${api}/me`)).status).toBe(401);
    expect((await otherUser.get(`${api}/me`)).status).toBe(200);

    const oldLogin = await request(app).post(`${api}/login`).send({ email, password: oldPassword });
    expect(oldLogin.status).toBe(401);
    const newLogin = await request(app).post(`${api}/login`).send({ email, password: newPassword });
    expect(newLogin.status).toBe(200);
  });

  it('logs out', async () => {
    expect((await agent.post(`${api}/logout`)).status).toBe(200);
    expect((await agent.get(`${api}/me`)).status).toBe(401);
  });
});
