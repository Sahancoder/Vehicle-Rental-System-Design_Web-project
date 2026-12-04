import bcrypt from 'bcryptjs';
import { prisma } from '../../database/prisma.js';
import { AppError } from '../../utils/errors.js';
import { writeAuditLog } from '../../utils/audit.js';

export const publicUserSelect = {
  id: true,
  fullName: true,
  email: true,
  phone: true,
  role: true,
  status: true,
  createdAt: true,
  updatedAt: true,
};

export async function registerCustomer(input: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}) {
  const email = input.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email address already exists.');
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  // Public registration ALWAYS assigns CUSTOMER role
  const user = await prisma.user.create({
    data: {
      fullName: input.fullName,
      email,
      phone: input.phone,
      passwordHash,
      role: 'CUSTOMER',
      status: 'ACTIVE',
    },
    select: publicUserSelect,
  });

  await writeAuditLog({
    userId: user.id,
    action: 'USER_REGISTERED',
    entityType: 'User',
    entityId: user.id,
    metadata: { email: user.email },
  });

  return user;
}

export async function authenticateUser(emailInput: string, password: string) {
  const email = emailInput.toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  // Checked after the password so account status is only revealed to the account owner
  if (user.status !== 'ACTIVE') {
    throw new AppError(403, 'ACCOUNT_SUSPENDED', 'Your account has been suspended. Contact support.');
  }

  await writeAuditLog({
    userId: user.id,
    action: 'USER_LOGIN',
    entityType: 'User',
    entityId: user.id,
  });

  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function updateUserProfile(userId: string, input: { fullName: string; phone: string }) {
  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      fullName: input.fullName,
      phone: input.phone,
    },
    select: publicUserSelect,
  });

  await writeAuditLog({
    userId,
    action: 'PROFILE_UPDATED',
    entityType: 'User',
    entityId: userId,
  });

  return user;
}

export async function updateUserPassword(
  userId: string,
  input: { currentPassword: string; newPassword: string },
  currentSessionId: string,
) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
  }

  const valid = await bcrypt.compare(input.currentPassword, user.passwordHash);
  if (!valid) {
    throw new AppError(400, 'INVALID_PASSWORD', 'Current password is incorrect.');
  }

  if (input.newPassword === input.currentPassword) {
    throw new AppError(
      400,
      'PASSWORD_UNCHANGED',
      'New password must be different from the current password.',
    );
  }

  const passwordHash = await bcrypt.hash(input.newPassword, 10);

  // Save the new password and log the users out of every other device in one step
  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    }),
    prisma.session.deleteMany({
      where: {
        sid: { not: currentSessionId },
        data: { contains: `"userId":"${userId}"` },
      },
    }),
  ]);

  await writeAuditLog({
    userId,
    action: 'PASSWORD_UPDATED',
    entityType: 'User',
    entityId: userId,
  });
}
