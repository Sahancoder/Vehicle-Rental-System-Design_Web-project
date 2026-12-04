import { describe, it, expect, vi, beforeEach } from 'vitest';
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

  it('charges dailyRate × days for a same-day (1 day) rental with no discount', () => {
    const res = calculateRentalCost({ dailyRate: 1000000, rentalDays: 1 });
    expect(res.rentalCharge).toBe(1000000);
    expect(res.discount).toBe(0);
  });

  it('gives no automatic discount at 6 days', () => {
    const d = calculateDiscount({ rentalCharge: 6000000, rentalDays: 6 });
    expect(d.discountAmount).toBe(0);
  });

  it('keeps the 10% weekly discount at 13 days', () => {
    const d = calculateDiscount({ rentalCharge: 13000000, rentalDays: 13 });
    expect(d.discountAmount).toBe(1300000);
  });

  it('gives the 15% long-term discount at exactly 14 days', () => {
    const d = calculateDiscount({ rentalCharge: 14000000, rentalDays: 14 });
    expect(d.discountAmount).toBe(2100000);
  });

  it('ignores an unknown promo code', () => {
    const d = calculateDiscount({ rentalCharge: 3000000, rentalDays: 3, promoCode: 'FAKE99' });
    expect(d.discountAmount).toBe(0);
  });

  it('rejects zero and negative rental days', () => {
    expect(() => calculateRentalCost({ dailyRate: 1000000, rentalDays: 0 })).toThrow();
    expect(() => calculateRentalCost({ dailyRate: 1000000, rentalDays: -2 })).toThrow();
  });

  it('rejects a zero or non-numeric dailyRate', () => {
    expect(() => calculateRentalCost({ dailyRate: 0, rentalDays: 3 })).toThrow();
    expect(() => calculateRentalCost({ dailyRate: NaN, rentalDays: 3 })).toThrow();
  });
});

const soapMocks = vi.hoisted(() => ({ calc: vi.fn() }));

vi.mock('soap', () => ({
  default: {
    createClientAsync: vi.fn(async () => ({
      CalculateRentalCostAsync: soapMocks.calc,
      GetPricingPolicyAsync: vi.fn(),
    })),
  },
}));

vi.mock('../../apps/backend/src/config/env.js', () => ({
  env: {
    SOAP_WSDL_URL: 'http://localhost:5001/soap/rental?wsdl',
    SOAP_SERVICE_URL: 'http://localhost:5001/soap/rental',
    SOAP_TIMEOUT_MS: 50,
  },
}));

describe('SOAP Client Error Mapping & num() Validation', () => {
  const input = { dailyRate: 1000000, rentalDays: 3 };
  const goodResult = {
    dailyRate: 1000000, rentalDays: 3, rentalCharge: 3000000, serviceFee: 150000,
    subtotal: 3150000, discount: 0, discountReason: '', securityDeposit: 500000,
    totalAmount: 3650000, currency: 'LKR',
  };

  async function load() {
    vi.resetModules();
    return import('../../apps/backend/src/modules/pricing/soapClient.js');
  }

  beforeEach(() => soapMocks.calc.mockReset());

  it('returns numeric fields and raw XML on success', async () => {
    soapMocks.calc.mockResolvedValue([goodResult, '<res/>', undefined, '<req/>']);
    const { invokeSoapCalculateRentalCost } = await load();
    const r = await invokeSoapCalculateRentalCost(input);
    expect(r.totalAmount).toBe(3650000);
    expect(r.soapRequestXml).toBe('<req/>');
    expect(r.soapResponseXml).toBe('<res/>');
  });

  it('converts numeric strings from the SOAP response into numbers', async () => {
    soapMocks.calc.mockResolvedValue([{ ...goodResult, totalAmount: '3650000' }, '<res/>', undefined, '<req/>']);
    const { invokeSoapCalculateRentalCost } = await load();
    const r = await invokeSoapCalculateRentalCost(input);
    expect(r.totalAmount).toBe(3650000);
  });

  it('maps a Client fault to 400', async () => {
    soapMocks.calc.mockRejectedValue({
      root: { Envelope: { Body: { Fault: { faultcode: 'soap:Client', faultstring: 'Invalid rate' } } } },
    });
    const { invokeSoapCalculateRentalCost } = await load();
    await expect(invokeSoapCalculateRentalCost(input)).rejects.toMatchObject({
      statusCode: 400, code: 'SOAP_CLIENT_FAULT',
    });
  });

  it('maps a Server fault to 502 without leaking its text', async () => {
    soapMocks.calc.mockRejectedValue({
      root: { Envelope: { Body: { Fault: { faultcode: 'soap:Server', faultstring: 'db at 10.0.0.5 failed' } } } },
    });
    const { invokeSoapCalculateRentalCost } = await load();
    const err: any = await invokeSoapCalculateRentalCost(input).catch((e) => e);
    expect(err.statusCode).toBe(502);
    expect(err.message).not.toContain('10.0.0.5');
  });

  it('maps ECONNREFUSED to 503', async () => {
    soapMocks.calc.mockRejectedValue({ code: 'ECONNREFUSED' });
    const { invokeSoapCalculateRentalCost } = await load();
    await expect(invokeSoapCalculateRentalCost(input)).rejects.toMatchObject({
      statusCode: 503, code: 'SOAP_UNAVAILABLE',
    });
  });

  it('maps a hung call to 504', async () => {
    soapMocks.calc.mockReturnValue(new Promise(() => {}));
    const { invokeSoapCalculateRentalCost } = await load();
    await expect(invokeSoapCalculateRentalCost(input)).rejects.toMatchObject({
      statusCode: 504, code: 'SOAP_TIMEOUT',
    });
  });

  it('rejects a response with a missing numeric field as 502', async () => {
    const { totalAmount, ...incomplete } = goodResult;
    soapMocks.calc.mockResolvedValue([incomplete, '<res/>', undefined, '<req/>']);
    const { invokeSoapCalculateRentalCost } = await load();
    await expect(invokeSoapCalculateRentalCost(input)).rejects.toMatchObject({
      statusCode: 502, code: 'SOAP_BAD_RESPONSE',
    });
  });

  it('rejects a non-numeric field (num() check) as 502', async () => {
    soapMocks.calc.mockResolvedValue([{ ...goodResult, totalAmount: 'abc' }, '<res/>', undefined, '<req/>']);
    const { invokeSoapCalculateRentalCost } = await load();
    await expect(invokeSoapCalculateRentalCost(input)).rejects.toMatchObject({
      statusCode: 502, code: 'SOAP_BAD_RESPONSE',
    });
  });
});