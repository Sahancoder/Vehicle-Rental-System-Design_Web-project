import type { AddressInfo } from 'node:net';
import http from 'node:http';
import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, describe, it, expect } from 'vitest';
import request from 'supertest';
import { createSoapApp } from '../../apps/soap-service/src/app.js';
import { createApp } from '../../apps/backend/src/app.js';
import { prisma } from '../../apps/backend/src/database/prisma.js';

const TEST_REG = 'TST-PAY-08';
const EMAIL_DOMAIN = '@test-payments.drivego.lk';
const PASSWORD = 'Password123';

function futureDate(daysAhead: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

describe('Payments module: double payment, pending expiry, idempotency ownership', () => {
  let soapServer: http.Server;
  let app: ReturnType<typeof createApp>;
  let owner: ReturnType<typeof request.agent>;
  let otherCustomer: ReturnType<typeof request.agent>;
  let admin: ReturnType<typeof request.agent>;
  let vehicleId: string;
  let nextOffset = 60;

  async function createBooking(): Promise<{ id: string }> {
    // Each booking gets its own non-overlapping 2-day window.
    const start = nextOffset;
    nextOffset += 3;
    const res = await owner.post('/api/v1/bookings').send({
      vehicleId,
      pickupDate: futureDate(start),
      returnDate: futureDate(start + 2),
      pickupLocation: 'Colombo City Office (Colombo 03)',
      returnLocation: 'Colombo City Office (Colombo 03)',
    });
    expect(res.status).toBe(201);
    return res.body.data;
  }

  function pay(
    agent: ReturnType<typeof request.agent>,
    bookingId: string,
    simulateOutcome: 'SUCCESS' | 'PENDING' | 'FAILED',
    idempotencyKey?: string,
  ) {
    return agent.post('/api/v1/payments').send({
      bookingId,
      method: 'ONLINE_DEMO',
      simulateOutcome,
      ...(idempotencyKey ? { idempotencyKey } : {}),
    });
  }

  async function paidCount(bookingId: string) {
    return prisma.payment.count({ where: { bookingId, status: 'PAID' } });
  }

  beforeAll(async () => {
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
    owner = request.agent(app);
    otherCustomer = request.agent(app);
    admin = request.agent(app);

    const cat = await prisma.vehicleCategory.upsert({
      where: { name: 'Integration Test Sedan' },
      update: {},
      create: { name: 'Integration Test Sedan', description: 'Category for integration tests' },
    });
    const v = await prisma.vehicle.upsert({
      where: { registrationNumber: TEST_REG },
      update: { status: 'ACTIVE' },
      create: {
        categoryId: cat.id,
        registrationNumber: TEST_REG,
        brand: 'Toyota',
        model: 'Aqua Payments Test',
        year: 2022,
        description: 'Automated test vehicle for payments integration tests.',
        transmission: 'AUTOMATIC',
        fuelType: 'HYBRID',
        seatingCapacity: 5,
        dailyRate: 1000000,
        securityDeposit: 2000000,
        imageUrl: '/images/toyota-prius.jpg',
        status: 'ACTIVE',
      },
    });
    vehicleId = v.id;

    const stamp = Date.now();
    for (const [agent, name] of [
      [owner, 'owner'],
      [otherCustomer, 'other'],
    ] as const) {
      const r = await agent.post('/api/v1/auth/register').send({
        fullName: `Payments Test ${name}`,
        email: `${name}-${stamp}${EMAIL_DOMAIN}`,
        phone: '+94 77 555 6666',
        password: PASSWORD,
      });
      expect(r.status).toBe(201);
    }

    const adminEmail = `admin-${stamp}${EMAIL_DOMAIN}`;
    await prisma.user.create({
      data: {
        fullName: 'Payments Test Admin',
        email: adminEmail,
        phone: '+94 77 000 0000',
        passwordHash: await bcrypt.hash(PASSWORD, 10),
        role: 'ADMIN',
      },
    });
    const login = await admin
      .post('/api/v1/auth/login')
      .send({ email: adminEmail, password: PASSWORD });
    expect(login.status).toBe(200);
  });

  afterAll(async () => {
    await prisma.payment.deleteMany({ where: { booking: { vehicleId } } });
    await prisma.booking.deleteMany({ where: { vehicleId } });
    await prisma.vehicle.deleteMany({ where: { registrationNumber: TEST_REG } });
    await prisma.auditLog.deleteMany({ where: { user: { email: { endsWith: EMAIL_DOMAIN } } } });
    await prisma.user.deleteMany({ where: { email: { endsWith: EMAIL_DOMAIN } } });
    await new Promise<void>((resolve) => soapServer.close(() => resolve()));
  });

  it('rejects a second payment while one is pending, and admin verify confirms only once', async () => {
    const booking = await createBooking();

    const pending = await pay(owner, booking.id, 'PENDING');
    expect(pending.status).toBe(201);
    expect(pending.body.data.status).toBe('PENDING');

    const second = await pay(owner, booking.id, 'SUCCESS');
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('PAYMENT_PENDING_VERIFICATION');

    const verify = await admin.patch(`/api/v1/admin/payments/${pending.body.data.id}/verify`);
    expect(verify.status).toBe(200);
    expect(await paidCount(booking.id)).toBe(1);

    const after = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
    expect(after.paymentStatus).toBe('PAID');
    expect(after.bookingStatus).toBe('CONFIRMED');
  });

  it('refuses admin verification when the booking was already paid by another payment', async () => {
    const booking = await createBooking();

    // Simulate legacy data: a pending payment left behind on an already-paid booking.
    const pending = await pay(owner, booking.id, 'PENDING');
    expect(pending.status).toBe(201);
    await prisma.payment.create({
      data: {
        bookingId: booking.id,
        paymentReference: `PAY-TEST-${Date.now()}`,
        amount: pending.body.data.amount,
        method: 'ONLINE_DEMO',
        status: 'PAID',
      },
    });
    await prisma.booking.update({
      where: { id: booking.id },
      data: { paymentStatus: 'PAID', bookingStatus: 'CONFIRMED' },
    });

    const verify = await admin.patch(`/api/v1/admin/payments/${pending.body.data.id}/verify`);
    expect(verify.status).toBe(409);
    expect(await paidCount(booking.id)).toBe(1);
  });

  it('allows only one PAID payment under concurrent SUCCESS requests', async () => {
    const booking = await createBooking();

    const results = await Promise.all([
      pay(owner, booking.id, 'SUCCESS'),
      pay(owner, booking.id, 'SUCCESS'),
      pay(owner, booking.id, 'SUCCESS'),
    ]);

    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(2);
    expect(await paidCount(booking.id)).toBe(1);
  });

  it('keeps a booking with a pending payment from expiring', async () => {
    const booking = await createBooking();
    const before = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
    expect(before.expiresAt).not.toBeNull();

    const pending = await pay(owner, booking.id, 'PENDING');
    expect(pending.status).toBe(201);

    const after = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
    expect(after.expiresAt).toBeNull();
    expect(after.bookingStatus).toBe('PENDING_PAYMENT');
  });

  it('refuses admin verification for a cancelled or expired booking', async () => {
    for (const status of ['CANCELLED', 'EXPIRED'] as const) {
      const booking = await createBooking();
      const pending = await pay(owner, booking.id, 'PENDING');
      expect(pending.status).toBe(201);

      await prisma.booking.update({ where: { id: booking.id }, data: { bookingStatus: status } });

      const verify = await admin.patch(`/api/v1/admin/payments/${pending.body.data.id}/verify`);
      expect(verify.status).toBe(409);

      const after = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
      expect(after.paymentStatus).not.toBe('PAID');
      expect(after.bookingStatus).toBe(status);
    }
  });

  it('never returns another customer payment through a reused idempotency key', async () => {
    const ownersBooking = await createBooking();
    const key = `idem-owner-${Date.now()}`;

    const first = await pay(owner, ownersBooking.id, 'SUCCESS', key);
    expect(first.status).toBe(201);

    // Another customer replays the key against the owner's booking: forbidden, no data leaked.
    const steal = await pay(otherCustomer, ownersBooking.id, 'SUCCESS', key);
    expect(steal.status).toBe(403);
    expect(JSON.stringify(steal.body)).not.toContain(first.body.data.paymentReference);

    // Owner reuses the same key on a different booking: rejected rather than returning the old payment.
    const secondBooking = await createBooking();
    const reuse = await pay(owner, secondBooking.id, 'SUCCESS', key);
    expect(reuse.status).toBe(409);
    expect(JSON.stringify(reuse.body)).not.toContain(first.body.data.paymentReference);

    // A genuine retry by the owner still replays the original payment.
    const retry = await pay(owner, ownersBooking.id, 'SUCCESS', key);
    expect(retry.body.data.paymentReference).toBe(first.body.data.paymentReference);
    expect(await paidCount(ownersBooking.id)).toBe(1);
  });
});
