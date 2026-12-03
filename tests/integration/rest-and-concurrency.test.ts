import type { AddressInfo } from 'node:net';
import http from 'node:http';
import { afterAll, beforeAll, describe, it, expect } from 'vitest';
import request from 'supertest';
import { createSoapApp } from '../../apps/soap-service/src/app.js';
import { createApp } from '../../apps/backend/src/app.js';
import { prisma } from '../../apps/backend/src/database/prisma.js';

function futureDate(daysAhead: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

describe('DriveGo REST API, SOAP Consumption, Auth, Payments & Concurrency Integration', () => {
  let soapServer: http.Server;
  let app: ReturnType<typeof createApp>;
  let customerAgent: ReturnType<typeof request.agent>;
  let secondCustomerAgent: ReturnType<typeof request.agent>;
  let vehicleId: string;

  beforeAll(async () => {
    // Start ephemeral SOAP service and point backend env to it
    await new Promise<void>((resolve) => {
      const built = createSoapApp();
      soapServer = built.server;
      soapServer.listen(0, '127.0.0.1', () => {
        const addr = soapServer.address() as AddressInfo;
        process.env.SOAP_SERVICE_URL = `http://127.0.0.1:${addr.port}/soap/rental`;
        process.env.SOAP_WSDL_URL = `http://127.0.0.1:${addr.port}/soap/rental?wsdl`;
        resolve();
      });
    });

    app = createApp();
    customerAgent = request.agent(app);
    secondCustomerAgent = request.agent(app);

    // Ensure at least one category & active vehicle exist
    const cat = await prisma.vehicleCategory.upsert({
      where: { name: 'Integration Test Sedan' },
      update: {},
      create: { name: 'Integration Test Sedan', description: 'Category for integration tests' },
    });

    const v = await prisma.vehicle.upsert({
      where: { registrationNumber: 'TST-9901' },
      update: { status: 'ACTIVE' },
      create: {
        categoryId: cat.id,
        registrationNumber: 'TST-9901',
        brand: 'Toyota',
        model: 'Prius Test',
        year: 2022,
        description: 'Automated test vehicle for REST and concurrency integration tests.',
        transmission: 'AUTOMATIC',
        fuelType: 'HYBRID',
        seatingCapacity: 5,
        dailyRate: 1200000,
        securityDeposit: 2000000,
        imageUrl: '/images/toyota-prius.jpg',
        status: 'ACTIVE',
      },
    });
    vehicleId = v.id;
  });

  afterAll(async () => {
    await prisma.payment.deleteMany({ where: { booking: { vehicleId } } });
    await prisma.booking.deleteMany({ where: { vehicleId } });
    await prisma.vehicle.deleteMany({ where: { registrationNumber: 'TST-9901' } });
    await prisma.user.deleteMany({ where: { email: { endsWith: '@test-drivego.lk' } } });
    await new Promise<void>((resolve) => soapServer.close(() => resolve()));
  });

  it('registers and authenticates two customers with HTTP-only session cookies', async () => {
    const email1 = `cust1-${Date.now()}@test-drivego.lk`;
    const email2 = `cust2-${Date.now()}@test-drivego.lk`;

    const r1 = await customerAgent.post('/api/v1/auth/register').send({
      fullName: 'Test Customer One',
      email: email1,
      phone: '+94 77 111 2222',
      password: 'Password123',
    });
    expect(r1.status).toBe(201);
    expect(r1.body.data.user.role).toBe('CUSTOMER');

    const r2 = await secondCustomerAgent.post('/api/v1/auth/register').send({
      fullName: 'Test Customer Two',
      email: email2,
      phone: '+94 77 333 4444',
      password: 'Password123',
    });
    expect(r2.status).toBe(201);
  });

  it('rejects unauthenticated access to protected endpoints and admin access for customers', async () => {
    const unauth = await request(app).get('/api/v1/bookings/my');
    expect(unauth.status).toBe(401);

    const forbidden = await customerAgent.get('/api/v1/admin/dashboard');
    expect(forbidden.status).toBe(403);
  });

  it('computes authoritative rental quote via live SOAP service', async () => {
    const quoteRes = await request(app)
      .post('/api/v1/pricing/quote')
      .send({
        vehicleId,
        pickupDate: futureDate(30),
        returnDate: futureDate(35),
        includeSoapTrace: true,
      });

    expect(quoteRes.status).toBe(200);
    expect(quoteRes.body.data.source).toBe('SOAP_SERVICE');
    expect(quoteRes.body.data.rentalDays).toBe(5);
    expect(quoteRes.body.data.rentalCharge).toBe(6000000);
    expect(quoteRes.body.data.soapRequestXml).toContain('CalculateRentalCost');
  });

  it('prevents double-booking under two simultaneous concurrent reservation requests', async () => {
    const pickupDate = futureDate(45);
    const returnDate = futureDate(49);
    const payload = {
      vehicleId,
      pickupDate,
      returnDate,
      pickupLocation: 'Colombo City Office (Colombo 03)',
      returnLocation: 'Colombo City Office (Colombo 03)',
    };

    const [resA, resB] = await Promise.all([
      customerAgent.post('/api/v1/bookings').send(payload),
      secondCustomerAgent.post('/api/v1/bookings').send(payload),
    ]);

    const statuses = [resA.status, resB.status].sort();
    expect(statuses).toEqual([201, 409]);

    const winningBooking = resA.status === 201 ? resA.body.data : resB.body.data;
    const losingAgent = resA.status === 201 ? secondCustomerAgent : customerAgent;
    const winningAgent = resA.status === 201 ? customerAgent : secondCustomerAgent;

    // Customer ownership check: other customer cannot read this booking
    const stealAttempt = await losingAgent.get(`/api/v1/bookings/${winningBooking.id}`);
    expect(stealAttempt.status).toBe(403);

    // Simulated payment with idempotency key
    const idemKey = `test-idem-${Date.now()}`;
    const pay1 = await winningAgent.post('/api/v1/payments').send({
      bookingId: winningBooking.id,
      method: 'ONLINE_DEMO',
      simulateOutcome: 'SUCCESS',
      idempotencyKey: idemKey,
    });
    expect(pay1.status).toBe(201);
    expect(pay1.body.data.status).toBe('PAID');

    // Duplicate idempotent request returns same payment record without double-charging
    const pay2 = await winningAgent.post('/api/v1/payments').send({
      bookingId: winningBooking.id,
      method: 'ONLINE_DEMO',
      simulateOutcome: 'SUCCESS',
      idempotencyKey: idemKey,
    });
    expect(pay2.body.data.paymentReference).toBe(pay1.body.data.paymentReference);
  });
});
