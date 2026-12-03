import { Router } from 'express';
import { createPaymentSchema } from '@drivego/shared';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/errorHandler.js';
import { sendSuccess } from '../../utils/errors.js';
import {
  getPaymentByIdForActor,
  listAllPaymentsAdmin,
  listMyPayments,
  processSimulatedPayment,
  verifyPendingPaymentAdmin,
} from './payments.service.js';

export const paymentsRouter = Router();
export const adminPaymentsRouter = Router();

paymentsRouter.post(
  '/',
  requireAuth,
  validateBody(createPaymentSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const payment = await processSimulatedPayment(
        { id: req.currentUser!.id, role: req.currentUser!.role },
        req.body,
      );
      const statusCode = payment.status === 'FAILED' ? 200 : 201;
      return sendSuccess(
        res,
        payment,
        statusCode,
        undefined,
        payment.status === 'PAID'
          ? 'Demonstration payment completed and booking confirmed.'
          : payment.status === 'PENDING'
            ? 'Demonstration payment recorded as pending verification.'
            : 'Demonstration payment failed as simulated.',
      );
    } catch (err) {
      next(err);
    }
  },
);

paymentsRouter.get('/my', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const payments = await listMyPayments(req.currentUser!.id);
    return sendSuccess(res, payments);
  } catch (err) {
    next(err);
  }
});

paymentsRouter.get('/:id', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const payment = await getPaymentByIdForActor(String(req.params.id), {
      id: req.currentUser!.id,
      role: req.currentUser!.role,
    });
    return sendSuccess(res, payment);
  } catch (err) {
    next(err);
  }
});

adminPaymentsRouter.get('/', requireAuth, requireRole('ADMIN'), async (_req, res, next) => {
  try {
    const payments = await listAllPaymentsAdmin();
    return sendSuccess(res, payments);
  } catch (err) {
    next(err);
  }
});

adminPaymentsRouter.patch(
  '/:id/verify',
  requireAuth,
  requireRole('ADMIN'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const payment = await verifyPendingPaymentAdmin(String(req.params.id), req.currentUser!.id);
      return sendSuccess(res, payment, 200, undefined, 'Payment verified and booking confirmed.');
    } catch (err) {
      next(err);
    }
  },
);
