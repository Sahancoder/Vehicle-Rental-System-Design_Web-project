import { describe, it, expect } from 'vitest';
import {
  calculateRentalDays,
  formatLkr,
  intervalsOverlap,
  parseUtcDate,
} from '../../packages/shared/src/utils.js';
import {
  calculateDiscount,
  calculateRentalCost,
  calculateSecurityDeposit,
  getPricingPolicy,
} from '../../apps/soap-service/src/pricingEngine.js';

describe('Shared Utilities & Availability Interval Logic', () => {
  it('formats LKR minor units accurately', () => {
    expect(formatLkr(1350000)).toContain('13,500.00');
    expect(formatLkr(0)).toContain('0.00');
  });

  it('calculates rental days using half-open intervals', () => {
    const start = parseUtcDate('2026-12-10');
    const end = parseUtcDate('2026-12-15');
    expect(calculateRentalDays(start, end)).toBe(5);
  });

  it('detects overlapping intervals and allows adjacent back-to-back bookings', () => {
    const aStart = parseUtcDate('2026-12-10');
    const aEnd = parseUtcDate('2026-12-14');

    // Back-to-back: [14, 17) should NOT overlap [10, 14)
    expect(intervalsOverlap(parseUtcDate('2026-12-14'), parseUtcDate('2026-12-17'), aStart, aEnd)).toBe(false);
    // Overlapping: [13, 16) DOES overlap [10, 14)
    expect(intervalsOverlap(parseUtcDate('2026-12-13'), parseUtcDate('2026-12-16'), aStart, aEnd)).toBe(true);
  });
});

describe('SOAP Pricing Engine Unit Tests', () => {
  it('computes rental cost with weekly discount and authoritative deposit', () => {
    const res = calculateRentalCost({
      dailyRate: 1000000, // LKR 10,000
      rentalDays: 7,
      baseDeposit: 2000000, // LKR 20,000
      categoryName: 'Hybrid & Sedan',
    });

    expect(res.rentalCharge).toBe(7000000);
    expect(res.serviceFee).toBe(350000); // 5%
    expect(res.discount).toBe(700000); // 10% weekly
    expect(res.securityDeposit).toBe(2000000);
    expect(res.totalAmount).toBe(7000000 + 350000 - 700000 + 2000000);
  });

  it('applies SUSL10 promo code for short rentals', () => {
    const disc = calculateDiscount({
      rentalCharge: 4000000,
      rentalDays: 3,
      promoCode: 'SUSL10',
    });
    expect(disc.discountAmount).toBe(400000);
    expect(disc.reason).toContain('SUSL10');
  });

  it('calculates policy security deposit when baseDeposit is omitted', () => {
    const dep = calculateSecurityDeposit({
      rentalCharge: 10000000,
      categoryName: 'SUV & Crossover',
    });
    expect(dep.securityDeposit).toBe(3000000);
  });

  it('rejects negative dailyRate with a SOAP Fault object', () => {
    expect(() => calculateRentalCost({ dailyRate: -500, rentalDays: 3 })).toThrow();
  });

  it('returns active pricing policy', () => {
    const policy = getPricingPolicy();
    expect(policy.currency).toBe('LKR');
    expect(policy.serviceFeeRate).toBeGreaterThan(0);
  });
});
