import { Router } from 'express';
import { prisma } from '../../database/prisma.js';
import { requireAuth, type AuthenticatedRequest } from '../../middleware/auth.js';
import { sendSuccess } from '../../utils/errors.js';
import { expireStalePendingBookings } from '../availability/availability.service.js';

export const customerRouter = Router();

customerRouter.get('/dashboard', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    await expireStalePendingBookings();
    const customerId = req.currentUser!.id;

    const [bookings, payments] = await Promise.all([
      prisma.booking.findMany({
        where: { customerId },
        include: {
          vehicle: {
            select: {
              id: true,
              brand: true,
              model: true,
              year: true,
              registrationNumber: true,
              imageUrl: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.payment.findMany({
        where: { booking: { customerId }, status: 'PAID' },
        select: { amount: true },
      }),
    ]);

    const summary = {
      totalBookings: bookings.length,
      upcomingBookings: bookings.filter((b) =>
        ['PENDING_PAYMENT', 'CONFIRMED', 'ACTIVE'].includes(b.bookingStatus),
      ).length,
      completedBookings: bookings.filter((b) => b.bookingStatus === 'COMPLETED').length,
      totalSpent: payments.reduce((sum, p) => sum + p.amount, 0),
      recentBookings: bookings.slice(0, 5),
    };

    return sendSuccess(res, summary);
  } catch (err) {
    next(err);
  }
});
