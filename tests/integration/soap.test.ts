import type { AddressInfo } from 'node:net';
import http from 'node:http';
import { afterAll, beforeAll, describe, it, expect, vi } from 'vitest';
import soap from 'soap';
import { createSoapApp } from '../../apps/soap-service/src/app.js';

// Mutable env used only by the "service down" test (backend soapClient reads it).
const testEnv = vi.hoisted(() => ({
  SOAP_WSDL_URL: 'http://127.0.0.1:1/soap/rental?wsdl',
  SOAP_SERVICE_URL: 'http://127.0.0.1:1/soap/rental',
  SOAP_TIMEOUT_MS: 2000,
}));

vi.mock('../../apps/backend/src/config/env.js', () => ({ env: testEnv }));

const SOAP_NS = 'http://schemas.xmlsoap.org/soap/envelope/';

describe('Independent SOAP RentalPricingService Integration', () => {
  let server: http.Server;
  let baseUrl: string;
  let wsdlUrl: string;

  async function postXml(body: string) {
    return fetch(`${baseUrl}/soap/rental`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/xml; charset=utf-8', SOAPAction: '' },
      body,
    });
  }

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
    if (server.listening) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  // 1. WSDL loads
  it('exposes a valid WSDL document at /soap/rental?wsdl', async () => {
    const res = await fetch(wsdlUrl);
    expect(res.status).toBe(200);
    const xml = await res.text();
    expect(xml).toContain('RentalPricingService');
    expect(xml).toContain('CalculateRentalCost');
    expect(xml).toContain('GetPricingPolicy');
  });

  it('loads the WSDL through the SOAP client and lists both operations', async () => {
    const client = await soap.createClientAsync(wsdlUrl, {
      endpoint: `${baseUrl}/soap/rental`,
    });
    const description = client.describe();
    const operations = Object.values(description).flatMap((svc: any) =>
      Object.values(svc).flatMap((port: any) => Object.keys(port)),
    );
    expect(operations).toContain('CalculateRentalCost');
    expect(operations).toContain('GetPricingPolicy');
  });

  // 2. Valid quote works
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

  it('returns a valid quote for a short rental with no discount', async () => {
    const client = await soap.createClientAsync(wsdlUrl, {
      endpoint: `${baseUrl}/soap/rental`,
    });
    const [res] = await client.CalculateRentalCostAsync({
      dailyRate: 1000000,
      rentalDays: 3,
      baseDeposit: 500000,
      categoryName: 'Hybrid & Sedan',
    });
    expect(Number(res.rentalCharge)).toBe(3000000);
    expect(Number(res.discount)).toBe(0);
    expect(res.currency).toBe('LKR');
  });

  // 3. Malformed payload gets a Fault
  it('returns a SOAP Fault for invalid input (negative dailyRate)', async () => {
    const client = await soap.createClientAsync(wsdlUrl, {
      endpoint: `${baseUrl}/soap/rental`,
    });
    const err: any = await client
      .CalculateRentalCostAsync({ dailyRate: -500, rentalDays: 3 })
      .catch((e: unknown) => e);

    const fault = err?.root?.Envelope?.Body?.Fault;
    expect(fault).toBeDefined();
    expect(String(fault.faultcode)).toContain('Client');
  });

  it('returns a SOAP Fault envelope for a well-formed request with a non-numeric dailyRate', async () => {
    const res = await postXml(`<?xml version="1.0" encoding="UTF-8"?>
      <soap:Envelope xmlns:soap="${SOAP_NS}">
        <soap:Body>
          <CalculateRentalCostRequest>
            <dailyRate>abc</dailyRate>
            <rentalDays>3</rentalDays>
          </CalculateRentalCostRequest>
        </soap:Body>
      </soap:Envelope>`);

    expect(res.status).toBeGreaterThanOrEqual(400);
    const body = await res.text();
    expect(body).toContain('Fault');
  });

  it('returns an error for a malformed (non-XML) payload', async () => {
    const res = await postXml('<soap:Envelope><not-closed>');
    expect(res.status).toBeGreaterThanOrEqual(400);
    const body = await res.text();
    expect(body).not.toContain('/etc/passwd');
  });

  // 4. XXE payload is rejected
  it('rejects unsafe XXE / DOCTYPE XML payloads', async () => {
    const xxePayload = `<?xml version="1.0"?>
      <!DOCTYPE foo [ <!ENTITY xxe SYSTEM "file:///etc/passwd"> ]>
      <soap:Envelope xmlns:soap="${SOAP_NS}"><soap:Body><x>&xxe;</x></soap:Body></soap:Envelope>`;

    const res = await postXml(xxePayload);
    expect(res.status).toBe(400);
    const body = await res.text();
    expect(body).toContain('Unsafe XML declaration');
  });

  it('does not leak file contents when an XXE payload is rejected', async () => {
    const xxePayload = `<?xml version="1.0"?>
      <!DOCTYPE foo [ <!ENTITY xxe SYSTEM "file:///etc/passwd"> ]>
      <soap:Envelope xmlns:soap="${SOAP_NS}"><soap:Body><x>&xxe;</x></soap:Body></soap:Envelope>`;

    const res = await postXml(xxePayload);
    const body = await res.text();
    expect(body).not.toContain('root:');
  });

  it('rejects a payload that declares an internal entity (billion-laughs style)', async () => {
    const payload = `<?xml version="1.0"?>
      <!DOCTYPE lolz [ <!ENTITY lol "lol"> ]>
      <soap:Envelope xmlns:soap="${SOAP_NS}"><soap:Body><x>&lol;</x></soap:Body></soap:Envelope>`;

    const res = await postXml(payload);
    expect(res.status).toBe(400);
  });

  // 5. Service down returns 503
  it('returns 503 from the backend SOAP client when the service is down', async () => {
    // Point the backend client at this server, then shut the server down.
    const addr = server.address() as AddressInfo;
    testEnv.SOAP_WSDL_URL = `http://127.0.0.1:${addr.port}/soap/rental?wsdl`;
    testEnv.SOAP_SERVICE_URL = `http://127.0.0.1:${addr.port}/soap/rental`;

    await new Promise<void>((resolve) => server.close(() => resolve()));

    vi.resetModules();
    const { invokeSoapCalculateRentalCost } = await import(
      '../../apps/backend/src/modules/pricing/soapClient.js'
    );

    await expect(
      invokeSoapCalculateRentalCost({ dailyRate: 1000000, rentalDays: 3 }),
    ).rejects.toMatchObject({ statusCode: 503, code: 'SOAP_UNAVAILABLE' });
  });
});