import bcrypt from 'bcryptjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
  session: { deleteMany: vi.fn() },
  auditLog: { create: vi.fn() },
  $transaction: vi.fn(),
}));

vi.mock('../../../apps/backend/src/database/prisma.js', () => ({ prisma: db }));

import {
  authenticateUser,
  registerCustomer,
  updateUserPassword,
} from '../../../apps/backend/src/modules/auth/auth.service.js';

const password = 'Password123';
const passwordHash = bcrypt.hashSync(password, 4);
const activeUser = {
  id: 'user-1',
  fullName: 'Test User',
  email: 'test@example.lk',
  phone: '+94 77 111 2222',
  role: 'CUSTOMER',
  status: 'ACTIVE',
  passwordHash,
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe('auth service', () => {
  it('stores a bcrypt hash and always assigns the CUSTOMER role', async () => {
    db.user.findUnique.mockResolvedValue(null);
    db.user.create.mockImplementation(async ({ data }) => ({ id: 'user-1', ...data }));

    const input = {
      fullName: 'Test User',
      email: 'TEST@example.lk',
      phone: '+94 77 111 2222',
      password,
      role: 'ADMIN',
    };
    await registerCustomer(input);

    const { data, select } = db.user.create.mock.calls[0][0];
    expect(data.role).toBe('CUSTOMER');
    expect(data.email).toBe('test@example.lk');
    expect(data.passwordHash).not.toBe(password);
    expect(await bcrypt.compare(password, data.passwordHash)).toBe(true);
    expect(select).not.toHaveProperty('passwordHash');
  });

  it('rejects an email that is already registered', async () => {
    db.user.findUnique.mockResolvedValue(activeUser);
    await expect(registerCustomer({ ...activeUser, password })).rejects.toMatchObject({
      code: 'EMAIL_EXISTS',
    });
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it('never returns the password hash after login', async () => {
    db.user.findUnique.mockResolvedValue(activeUser);
    expect(await authenticateUser(activeUser.email, password)).not.toHaveProperty('passwordHash');
  });

  it('only reveals a suspended account when the password is correct', async () => {
    db.user.findUnique.mockResolvedValue({ ...activeUser, status: 'SUSPENDED' });
    await expect(authenticateUser(activeUser.email, 'Wrong123')).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
    await expect(authenticateUser(activeUser.email, password)).rejects.toMatchObject({
      code: 'ACCOUNT_SUSPENDED',
    });
  });

  it('rejects reusing the current password', async () => {
    db.user.findUnique.mockResolvedValue(activeUser);
    await expect(
      updateUserPassword('user-1', { currentPassword: password, newPassword: password }, 'sid-1'),
    ).rejects.toMatchObject({ code: 'PASSWORD_UNCHANGED' });
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});
