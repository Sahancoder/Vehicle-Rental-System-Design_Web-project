import { Router } from 'express';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../../middleware/auth.js';
import { sendSuccess } from '../../utils/errors.js';
import { getCustomerDashboard } from './customer.service.js';

export const customerRouter = Router();

customerRouter.get(
  '/dashboard',
  requireAuth,
  requireRole('CUSTOMER'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      return sendSuccess(res, await getCustomerDashboard(req.currentUser!.id));
    } catch (err) {
      next(err);
    }
  },
);
