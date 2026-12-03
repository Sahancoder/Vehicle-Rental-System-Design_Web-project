import { Router } from 'express';
import { createBookingSchema, updateBookingStatusSchema } from '@drivego/shared';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/errorHandler.js';
import { sendSuccess } from '../../utils/errors.js';
import {
  cancelBooking,
  createBooking,
  getBookingByIdForActor,
  listAllBookingsAdmin,
  listCustomerBookings,
  updateBookingStatusAdmin,
} from './bookings.service.js';

export const bookingsRouter = Router();
export const adminBookingsRouter = Router();

bookingsRouter.post(
  '/',
  requireAuth,
  validateBody(createBookingSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const booking = await createBooking(req.currentUser!.id, req.body);
      return sendSuccess(
        res,
        booking,
        201,
        undefined,
        'Reservation created. Complete simulated payment to confirm.',
      );
    } catch (err) {
      next(err);
    }
  },
);

bookingsRouter.get('/my', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const bookings = await listCustomerBookings(req.currentUser!.id);
    return sendSuccess(res, bookings);
  } catch (err) {
    next(err);
  }
});

bookingsRouter.get('/:id', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const booking = await getBookingByIdForActor(String(req.params.id), {
      id: req.currentUser!.id,
      role: req.currentUser!.role,
    });
    return sendSuccess(res, booking);
  } catch (err) {
    next(err);
  }
});

bookingsRouter.patch('/:id/cancel', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const booking = await cancelBooking(String(req.params.id), {
      id: req.currentUser!.id,
      role: req.currentUser!.role,
    });
    return sendSuccess(res, booking, 200, undefined, 'Booking cancelled successfully.');
  } catch (err) {
    next(err);
  }
});

adminBookingsRouter.get(
  '/',
  requireAuth,
  requireRole('ADMIN'),
  async (req, res, next) => {
    try {
      const result = await listAllBookingsAdmin({
        status: req.query.status ? String(req.query.status) : undefined,
        page: req.query.page ? Number(req.query.page) : 1,
        limit: req.query.limit ? Number(req.query.limit) : 25,
      });
      return sendSuccess(res, result.items, 200, result.meta);
    } catch (err) {
      next(err);
    }
  },
);

adminBookingsRouter.patch(
  '/:id/status',
  requireAuth,
  requireRole('ADMIN'),
  validateBody(updateBookingStatusSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const booking = await updateBookingStatusAdmin(
        String(req.params.id),
        req.body.bookingStatus,
        req.currentUser!.id,
        req.body.notes,
      );
      return sendSuccess(res, booking, 200, undefined, 'Booking status updated.');
    } catch (err) {
      next(err);
    }
  },
);
