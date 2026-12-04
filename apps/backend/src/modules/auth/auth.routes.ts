import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  loginSchema,
  registerSchema,
  updatePasswordSchema,
  updateProfileSchema,
  type UserRole,
} from '@drivego/shared';
import {
  ensureCsrfToken,
  requireAuth,
  type AuthenticatedRequest,
} from '../../middleware/auth.js';
import { validateBody } from '../../middleware/errorHandler.js';
import { sendSuccess } from '../../utils/errors.js';
import { writeAuditLog } from '../../utils/audit.js';
import {
  authenticateUser,
  registerCustomer,
  updateUserPassword,
  updateUserProfile,
} from './auth.service.js';

export const authRouter = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 1000 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many authentication attempts. Please try again later.',
    },
  },
});

// Limits wrong current password guesses per logged in user (successful changes are not counted)
const passwordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 1000 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => (req as AuthenticatedRequest).currentUser!.id,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many password change attempts. Please try again later.',
    },
  },
});

authRouter.post('/register', authLimiter, validateBody(registerSchema), async (req, res, next) => {
  try {
    const user = await registerCustomer(req.body);
    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.userId = user.id;
      req.session.role = user.role as UserRole;
      const csrfToken = ensureCsrfToken(req);
      req.session.save((saveErr) => {
        if (saveErr) return next(saveErr);
        return sendSuccess(res, { user, csrfToken }, 201, undefined, 'Registration successful.');
      });
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', authLimiter, validateBody(loginSchema), async (req, res, next) => {
  try {
    const user = await authenticateUser(req.body.email, req.body.password);
    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.userId = user.id;
      req.session.role = user.role as UserRole;
      const csrfToken = ensureCsrfToken(req);
      req.session.save((saveErr) => {
        if (saveErr) return next(saveErr);
        return sendSuccess(res, { user, csrfToken }, 200, undefined, 'Logged in successfully.');
      });
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.currentUser?.id;
    await writeAuditLog({
      userId,
      action: 'USER_LOGOUT',
      entityType: 'User',
      entityId: userId,
    });
    req.session.destroy((err) => {
      if (err) return next(err);
      res.clearCookie('drivego.sid');
      return sendSuccess(res, { loggedOut: true }, 200, undefined, 'Logged out successfully.');
    });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const csrfToken = ensureCsrfToken(req);
  return sendSuccess(res, { user: req.currentUser, csrfToken });
});

authRouter.patch(
  '/profile',
  requireAuth,
  validateBody(updateProfileSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = await updateUserProfile(req.currentUser!.id, req.body);
      return sendSuccess(res, { user }, 200, undefined, 'Profile updated successfully.');
    } catch (err) {
      next(err);
    }
  },
);

authRouter.patch(
  '/password',
  requireAuth,
  passwordLimiter,
  validateBody(updatePasswordSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      await updateUserPassword(req.currentUser!.id, req.body, req.sessionID);
      return sendSuccess(res, { updated: true }, 200, undefined, 'Password updated successfully.');
    } catch (err) {
      next(err);
    }
  },
);
