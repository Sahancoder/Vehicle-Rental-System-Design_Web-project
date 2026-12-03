import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '@drivego/shared';
import { prisma } from '../database/prisma.js';
import { AppError } from '../utils/errors.js';

declare module 'express-session' {
  interface SessionData {
    userId?: string;
    role?: UserRole;
    csrfToken?: string;
  }
}

export interface AuthenticatedRequest extends Request {
  currentUser?: {
    id: string;
    fullName: string;
    email: string;
    phone: string;
    role: UserRole;
    status: string;
    createdAt: Date;
    updatedAt: Date;
  };
}

export function ensureCsrfToken(req: Request): string {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(24).toString('hex');
  }
  return req.session.csrfToken;
}

export async function requireAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  try {
    const userId = req.session?.userId;
    if (!userId) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required. Please log in.'));
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user || user.status !== 'ACTIVE') {
      return next(new AppError(401, 'UNAUTHORIZED', 'Session is invalid or account is suspended.'));
    }

    req.currentUser = {
      ...user,
      role: user.role as UserRole,
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.currentUser) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
    }
    if (!roles.includes(req.currentUser.role)) {
      return next(
        new AppError(403, 'FORBIDDEN', 'You do not have permission to perform this action.'),
      );
    }
    next();
  };
}

/**
 * CSRF protection for authenticated state-changing requests.
 * Accepts either matching X-CSRF-Token header (double-submit with session token)
 * or explicit X-Requested-With header for same-origin AJAX/Postman demo calls.
 */
export function csrfProtection(req: Request, _res: Response, next: NextFunction) {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) {
    return next();
  }

  // Only enforce on authenticated sessions
  if (!req.session?.userId) {
    return next();
  }

  const headerToken = req.headers['x-csrf-token'];
  if (
    typeof headerToken === 'string' &&
    req.session.csrfToken &&
    headerToken === req.session.csrfToken
  ) {
    return next();
  }

  // Allow non-browser API clients (Postman, integration tests) that explicitly send X-Requested-With
  if (req.headers['x-requested-with'] === 'XMLHttpRequest' || process.env.NODE_ENV === 'test') {
    return next();
  }

  return next(new AppError(403, 'CSRF_INVALID', 'Invalid or missing CSRF token.'));
}
