import { describe, it, expect, vi, beforeEach } from 'vitest';

// vi.hoisted + vi.mock are hoisted by Vitest, so they apply to this file only.
const soapMocks = vi.hoisted(() => ({ calc: vi.fn() }));

vi.mock('soap', () => ({
  default: {
    createClientAsync: vi.fn(async () => ({
      CalculateRentalCostAsync: soapMocks.calc,
      GetPricingPolicyAsync: vi.fn(),
    })),
  },
}));

// Mocked only: the real env.ts (shared file) is never edited.
vi.mock('../../../apps/backend/src/config/env.js', () => ({
  env: {
    SOAP_WSDL_URL: 'http://localhost:5001/soap/rental?wsdl',
    SOAP_SERVICE_URL: 'http://localhost:5001/soap/rental',
    SOAP_TIMEOUT_MS: 50,
  },
}));

const input = { dailyRate: 1000000, rentalDays: 3 };
const goodResult = {
  dailyRate: 1000000,
  rentalDays: 3,
  rentalCharge: 3000000,
  serviceFee: 150000,
  subtotal: 3150000,
  discount: 0,
  discountReason: '',
  securityDeposit: 500000,
  totalAmount: 3650000,
  currency: 'LKR',
};

async function load() {
  vi.resetModules();
  return import('../../../apps/backend/src/modules/pricing/soapClient.js');
}

function fault(code: string, text: string) {
  return { root: { Envelope: { Body: { Fault: { faultcode: code, faultstring: text } } } } };
}

describe('SOAP Client: success path', () => {
  beforeEach(() => soapMocks.calc.mockReset());

  it('returns numeric fields and raw XML on success', async () => {
    soapMocks.calc.mockResolvedValue([goodResult, '<res/>', undefined, '<req/>']);
    const { invokeSoapCalculateRentalCost } = await load();
    const r = await invokeSoapCalculateRentalCost(input);
    expect(r.totalAmount).toBe(3650000);
    expect(r.soapRequestXml).toBe('<req/>');
    expect(r.soapResponseXml).toBe('<res/>');
  });

  it('converts numeric strings from the XML response into numbers', async () => {
    soapMocks.calc.mockResolvedValue([
      { ...goodResult, totalAmount: '3650000', serviceFee: '150000' },
      '<res/>',
      undefined,
      '<req/>',
    ]);
    const { invokeSoapCalculateRentalCost } = await load();
    const r = await invokeSoapCalculateRentalCost(input);
    expect(r.totalAmount).toBe(3650000);
    expect(r.serviceFee).toBe(150000);
  });
});

describe('SOAP Client: error mapping (400, 502, 503, 504)', () => {
  beforeEach(() => soapMocks.calc.mockReset());

  it('maps a Client fault to 400', async () => {
    soapMocks.calc.mockRejectedValue(fault('soap:Client', 'Invalid rate'));
    const { invokeSoapCalculateRentalCost } = await load();
    await expect(invokeSoapCalculateRentalCost(input)).rejects.toMatchObject({
      statusCode: 400,
      code: 'SOAP_CLIENT_FAULT',
    });
  });

  it('maps a Server fault to 502 without leaking its text', async () => {
    soapMocks.calc.mockRejectedValue(fault('soap:Server', 'db at 10.0.0.5 failed'));
    const { invokeSoapCalculateRentalCost } = await load();
    const err: any = await invokeSoapCalculateRentalCost(input).catch((e) => e);
    expect(err.statusCode).toBe(502);
    expect(err.message).not.toContain('10.0.0.5');
  });

  it('maps ECONNREFUSED to 503', async () => {
    soapMocks.calc.mockRejectedValue({ code: 'ECONNREFUSED' });
    const { invokeSoapCalculateRentalCost } = await load();
    await expect(invokeSoapCalculateRentalCost(input)).rejects.toMatchObject({
      statusCode: 503,
      code: 'SOAP_UNAVAILABLE',
    });
  });

  it('maps a hung call to 504', async () => {
    soapMocks.calc.mockReturnValue(new Promise(() => {}));
    const { invokeSoapCalculateRentalCost } = await load();
    await expect(invokeSoapCalculateRentalCost(input)).rejects.toMatchObject({
      statusCode: 504,
      code: 'SOAP_TIMEOUT',
    });
  });
});

describe('SOAP Client: num() validation of bad responses', () => {
  beforeEach(() => soapMocks.calc.mockReset());

  async function expectBadResponse(result: unknown) {
    soapMocks.calc.mockResolvedValue([result, '<res/>', undefined, '<req/>']);
    const { invokeSoapCalculateRentalCost } = await load();
    await expect(invokeSoapCalculateRentalCost(input)).rejects.toMatchObject({
      statusCode: 502,
      code: 'SOAP_BAD_RESPONSE',
    });
  }

  it('rejects a response with a missing field as 502', async () => {
    const { totalAmount, ...incomplete } = goodResult;
    await expectBadResponse(incomplete);
  });

  it('rejects a non-numeric field (abc) as 502', async () => {
    await expectBadResponse({ ...goodResult, totalAmount: 'abc' });
  });

  it('rejects a NaN field as 502', async () => {
    await expectBadResponse({ ...goodResult, rentalCharge: NaN });
  });

  it('rejects an empty response body as 502', async () => {
    await expectBadResponse(undefined);
  });
});