import { prisma } from '../../database/prisma.js';
import { expireStalePendingBookings } from '../availability/availability.service.js';

const UPCOMING_STATUSES = ['PENDING_PAYMENT', 'CONFIRMED', 'ACTIVE'];
const RECENT_LIMIT = 5;

/** Builds the dashboard numbers. Bookings must be sorted newest first. */
export function summarizeDashboard<T extends { bookingStatus: string }>(
  bookings: T[],
  paidPayments: { amount: number }[],
) {
  return {
    totalBookings: bookings.length,
    upcomingBookings: bookings.filter((b) => UPCOMING_STATUSES.includes(b.bookingStatus)).length,
    completedBookings: bookings.filter((b) => b.bookingStatus === 'COMPLETED').length,
    totalSpent: paidPayments.reduce((sum, p) => sum + p.amount, 0),
    recentBookings: bookings.slice(0, RECENT_LIMIT),
  };
}

/**
 * customerId always comes from the logged-in session, never from the request,
 * and every query is filtered by it, so a customer only ever sees their own data.
 */
export async function getCustomerDashboard(customerId: string) {
  await expireStalePendingBookings();

  const [bookings, paidPayments] = await Promise.all([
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

  return summarizeDashboard(bookings, paidPayments);
}
