import { describe, expect, it } from 'vitest';
import { validateRentalDateRange } from '../../../apps/backend/src/modules/availability/availability.service.js';

function futureDate(daysAhead: number) {
  const date = new Date();
  // Use UTC dates so these test inputs stay stable across local time zones.
  date.setUTCDate(date.getUTCDate() + daysAhead);
  return date.toISOString().slice(0, 10);
}

describe('Availability rental date validation', () => {
  it('accepts a valid future date-only range and calculates its duration', () => {
    const result = validateRentalDateRange(futureDate(10), futureDate(13));

    // Rental duration counts whole days between the pickup and exclusive return dates.
    expect(result.rentalDays).toBe(3);
    expect(result.pickupDate.toISOString().slice(0, 10)).toBe(futureDate(10));
  });

  it('rejects impossible calendar dates instead of normalizing them', () => {
    const year = new Date().getUTCFullYear() + 1;

    // JavaScript date parsing may normalize February 31; validation must reject it.
    expect(() => validateRentalDateRange(`${year}-02-31`, `${year}-03-03`)).toThrow(
      'Pickup and return dates must be valid dates.',
    );
  });

  it('rejects same-day and reversed ranges', () => {
    const pickupDate = futureDate(10);

    expect(() => validateRentalDateRange(pickupDate, pickupDate)).toThrow(
      'Pickup date must be strictly before return date.',
    );
    expect(() => validateRentalDateRange(futureDate(11), pickupDate)).toThrow(
      'Pickup date must be strictly before return date.',
    );
  });

  it('rejects rental periods longer than 365 days', () => {
    expect(() => validateRentalDateRange(futureDate(10), futureDate(376))).toThrow(
      'Rental duration must be between 1 and 365 days.',
    );
  });
});
