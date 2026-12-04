import { describe, expect, it } from 'vitest';
import { validateRentalDateRange } from '../../../apps/backend/src/modules/availability/availability.service.js';

function utcDateOffset(daysAhead: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysAhead);
  return date.toISOString().slice(0, 10);
}

describe('Booking rental date validation', () => {
  it('accepts a valid future rental period and calculates its duration', () => {
    const rental = validateRentalDateRange(utcDateOffset(2), utcDateOffset(5));

    expect(rental.rentalDays).toBe(3);
  });

  it('rejects past pickup dates', () => {
    expect(() => validateRentalDateRange(utcDateOffset(-1), utcDateOffset(2))).toThrow(
      'Pickup date cannot be in the past.',
    );
  });

  it('rejects invalid date order and rentals longer than 365 days', () => {
    const pickupDate = utcDateOffset(2);

    expect(() => validateRentalDateRange(pickupDate, pickupDate)).toThrow(
      'Pickup date must be strictly before return date.',
    );
    expect(() => validateRentalDateRange(pickupDate, utcDateOffset(368))).toThrow(
      'Rental duration must be between 1 and 365 days.',
    );
  });
});
