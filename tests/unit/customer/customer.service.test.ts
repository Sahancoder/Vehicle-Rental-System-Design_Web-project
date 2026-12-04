import { describe, expect, it } from 'vitest';
import { summarizeDashboard } from '../../../apps/backend/src/modules/customer/customer.service.js';

describe('Customer dashboard summary', () => {
  it('counts each booking status group and adds up paid amounts', () => {
    const bookings = [
      'PENDING_PAYMENT',
      'CONFIRMED',
      'ACTIVE',
      'COMPLETED',
      'COMPLETED',
      'CANCELLED',
      'EXPIRED',
    ].map((bookingStatus, i) => ({ id: `b${i}`, bookingStatus }));

    const summary = summarizeDashboard(bookings, [{ amount: 1500000 }, { amount: 250000 }]);

    expect(summary.totalBookings).toBe(7);
    expect(summary.upcomingBookings).toBe(3);
    expect(summary.completedBookings).toBe(2);
    expect(summary.totalSpent).toBe(1750000);
  });

  it('keeps only the 5 newest bookings as recent, in the given order', () => {
    const bookings = Array.from({ length: 8 }, (_, i) => ({
      id: `b${i}`,
      bookingStatus: 'CONFIRMED',
    }));

    const summary = summarizeDashboard(bookings, []);

    expect(summary.recentBookings.map((b) => b.id)).toEqual(['b0', 'b1', 'b2', 'b3', 'b4']);
  });

  it('returns zeros for a new customer with no bookings', () => {
    expect(summarizeDashboard([], [])).toEqual({
      totalBookings: 0,
      upcomingBookings: 0,
      completedBookings: 0,
      totalSpent: 0,
      recentBookings: [],
    });
  });
});
