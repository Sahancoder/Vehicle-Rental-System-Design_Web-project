import type { AddressInfo } from 'node:net';
import http from 'node:http';
import { afterAll, beforeAll, describe, it, expect } from 'vitest';
import soap from 'soap';
import { createSoapApp } from '../../apps/soap-service/src/app.js';

describe('Independent SOAP RentalPricingService Integration', () => {
  let server: http.Server;
  let baseUrl: string;
  let wsdlUrl: string;

  beforeAll(async () => {
    await new Promise<void>((resolve) => {
      const tempServer = createSoapApp();
      server = tempServer.server;
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        wsdlUrl = `${baseUrl}/soap/rental?wsdl`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('exposes a valid WSDL document at /soap/rental?wsdl', async () => {
    const res = await fetch(wsdlUrl);
    expect(res.status).toBe(200);
    const xml = await res.text();
    expect(xml).toContain('RentalPricingService');
    expect(xml).toContain('CalculateRentalCost');
    expect(xml).toContain('GetPricingPolicy');
  });

  it('executes CalculateRentalCost and GetPricingPolicy over SOAP XML', async () => {
    const client = await soap.createClientAsync(wsdlUrl, {
      endpoint: `${baseUrl}/soap/rental`,
    });

    const [costRes] = await client.CalculateRentalCostAsync({
      dailyRate: 1350000,
      rentalDays: 7,
      baseDeposit: 2500000,
      categoryName: 'Hybrid & Sedan',
      promoCode: 'SUSL10',
    });

    expect(Number(costRes.rentalCharge)).toBe(9450000);
    expect(Number(costRes.discount)).toBe(945000);
    expect(Number(costRes.totalAmount)).toBe(11477500);
    expect(client.lastRequest).toContain('CalculateRentalCostRequest');
    expect(client.lastResponse).toContain('CalculateRentalCostResponse');

    const [policyRes] = await client.GetPricingPolicyAsync({});
    expect(policyRes.currency).toBe('LKR');
  });

  it('rejects unsafe XXE / DOCTYPE XML payloads', async () => {
    const xxePayload = `<?xml version="1.0"?>
      <!DOCTYPE foo [ <!ENTITY xxe SYSTEM "file:///etc/passwd"> ]>
      <soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body><x>&xxe;</x></soap:Body></soap:Envelope>`;

    const res = await fetch(`${baseUrl}/soap/rental`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/xml' },
      body: xxePayload,
    });
    expect(res.status).toBe(400);
    const body = await res.text();
    expect(body).toContain('Unsafe XML declaration');
  });
});
