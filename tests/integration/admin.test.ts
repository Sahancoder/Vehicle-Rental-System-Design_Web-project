import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const prefix = '/api/v1/admin';
const password = 'Password123';

describe('Admin REST API with SQLite', () => {
  const directory = mkdtempSync(join(tmpdir(), 'drivego-admin-'));
  const databaseUrl = `file:${join(directory, 'admin.db')}`;
  const prisma = new PrismaClient({ datasourceUrl: databaseUrl });
  let app: ReturnType<typeof import('../../apps/backend/src/app.js').createApp>;
  let admin: ReturnType<typeof request.agent>;
  let customer: ReturnType<typeof request.agent>;
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const previousMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const monthKey = monthStart.toISOString().slice(0, 7);
  const previousMonthKey = previousMonth.toISOString().slice(0, 7);
  let adminId: string;
  let customerId: string;
  let rentedVehicleId: string;
  let workshopVehicleId: string;
  let inactiveVehicleId: string;
  let paidBookingId: string;

  beforeAll(async () => {
    const root = fileURLToPath(new URL('../../', import.meta.url));
    execFileSync(
      process.execPath,
      [
        join(root, 'node_modules/prisma/build/index.js'),
        'migrate',
        'deploy',
        '--schema=prisma/schema.prisma',
      ],
      { cwd: root, env: { ...process.env, DATABASE_URL: databaseUrl }, stdio: 'pipe' },
    );

    vi.doMock('../../apps/backend/src/database/prisma.js', () => ({ prisma }));
    const { createApp } = await import('../../apps/backend/src/app.js');
    app = createApp();
    admin = request.agent(app);
    customer = request.agent(app);

    const passwordHash = await bcrypt.hash(password, 4);
    const adminEmail = 'admin@example.test';
    const customerEmail = 'customer@example.test';
    const [adminUser, customerUser] = await Promise.all([
      prisma.user.create({
        data: {
          email: adminEmail,
          passwordHash,
          fullName: 'Fleet Admin',
          phone: '+94771111111',
          role: 'ADMIN',
        },
      }),
      prisma.user.create({
        data: {
          email: customerEmail,
          passwordHash,
          fullName: 'Fleet Customer',
          phone: '+94772222222',
        },
      }),
    ]);
    adminId = adminUser.id;
    customerId = customerUser.id;
    await admin.post('/api/v1/auth/login').send({ email: adminEmail, password }).expect(200);
    await customer.post('/api/v1/auth/login').send({ email: customerEmail, password }).expect(200);

    const category = await prisma.vehicleCategory.create({
      data: { name: 'Sedan', description: 'Test sedans' },
    });
    await prisma.vehicleCategory.create({ data: { name: 'SUV', description: 'Empty category' } });
    const vehicle = {
      categoryId: category.id,
      brand: 'Toyota',
      model: 'Corolla',
      year: 2022,
      description: 'Admin test vehicle',
      transmission: 'AUTOMATIC',
      fuelType: 'PETROL',
      seatingCapacity: 5,
      dailyRate: 100_000,
      securityDeposit: 20_000,
      imageUrl: '/images/corolla.jpg',
    };
    const [rented, workshop, inactive] = await Promise.all([
      prisma.vehicle.create({ data: { ...vehicle, registrationNumber: 'ADMIN-101' } }),
      prisma.vehicle.create({ data: { ...vehicle, registrationNumber: 'ADMIN-102' } }),
      prisma.vehicle.create({
        data: { ...vehicle, registrationNumber: 'ADMIN-103', status: 'INACTIVE' },
      }),
    ]);
    rentedVehicleId = rented.id;
    workshopVehicleId = workshop.id;
    inactiveVehicleId = inactive.id;

    const booking = {
      customerId,
      vehicleId: rentedVehicleId,
      pickupDate: new Date('2035-06-01'),
      returnDate: new Date('2035-06-03'),
      rentalDays: 2,
      pickupLocation: 'Colombo',
      returnLocation: 'Kandy',
      dailyRateSnapshot: 100_000,
      rentalCharge: 200_000,
      serviceFee: 0,
      discount: 0,
      deposit: 20_000,
      totalAmount: 220_000,
    };
    const paidBooking = await prisma.booking.create({
      data: {
        ...booking,
        bookingReference: 'ADMIN-ACTIVE-1',
        createdAt: previousMonth,
        bookingStatus: 'ACTIVE',
        paymentStatus: 'PAID',
      },
    });
    paidBookingId = paidBooking.id;
    await prisma.booking.createMany({
      data: [
        {
          ...booking,
          bookingReference: 'ADMIN-ACTIVE-2',
          createdAt: previousMonth,
          bookingStatus: 'ACTIVE',
        },
        {
          ...booking,
          bookingReference: 'ADMIN-EXPIRED',
          createdAt: monthStart,
          expiresAt: new Date(0),
        },
        { ...booking, bookingReference: 'ADMIN-PENDING', createdAt: monthStart },
        {
          ...booking,
          bookingReference: 'ADMIN-CONFIRMED',
          createdAt: monthStart,
          bookingStatus: 'CONFIRMED',
        },
        {
          ...booking,
          bookingReference: 'ADMIN-COMPLETED',
          createdAt: monthStart,
          bookingStatus: 'COMPLETED',
        },
      ],
    });
    await prisma.payment.createMany({
      data: [
        {
          bookingId: paidBookingId,
          paymentReference: 'ADMIN-PAY-1',
          method: 'CASH',
          status: 'PAID',
          amount: 101,
          createdAt: monthStart,
        },
        {
          bookingId: paidBookingId,
          paymentReference: 'ADMIN-PAY-2',
          method: 'ONLINE_DEMO',
          status: 'FAILED',
          amount: 500,
          createdAt: monthStart,
        },
        {
          bookingId: paidBookingId,
          paymentReference: 'ADMIN-PAY-3',
          method: 'CASH',
          status: 'PAID',
          amount: 900,
          isDemoPayment: false,
          createdAt: monthStart,
        },
      ],
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
    vi.doUnmock('../../apps/backend/src/database/prisma.js');
    rmSync(directory, { recursive: true, force: true });
  });

  it.each(['/dashboard', '/customers', '/maintenance', '/reports', '/audit-logs'])(
    'requires an admin session for %s',
    async (endpoint) => {
      await request(app)
        .get(prefix + endpoint)
        .expect(401);
      await customer.get(prefix + endpoint).expect(403);
    },
  );

  it('aggregates the live fleet, reservations and paid demo payments', async () => {
    const response = await admin.get(prefix + '/dashboard').expect(200);
    expect(response.body.data.stats).toEqual({
      totalVehicles: 3,
      activeVehicles: 2,
      currentlyRentedVehicles: 1,
      maintenanceVehicles: 0,
      totalCustomers: 1,
      pendingBookings: 1,
      confirmedBookings: 1,
      completedBookings: 1,
      simulatedRevenue: 101,
    });
    expect(response.body.data.categoryDistribution).toEqual([
      { category: 'SUV', count: 0 },
      { category: 'Sedan', count: 3 },
    ]);
    const trends = response.body.data.monthlyTrends;
    expect(trends).toHaveLength(6);
    expect(
      trends
        .slice(0, 4)
        .every(
          (row: { bookings: number; revenue: number }) => row.bookings === 0 && row.revenue === 0,
        ),
    ).toBe(true);
    expect(trends.slice(-2)).toEqual([
      { month: previousMonthKey, bookings: 2, revenue: 0 },
      { month: monthKey, bookings: 4, revenue: 101 },
    ]);
    expect(response.body.data.recentReservations).toHaveLength(6);

    const payment = await prisma.payment.create({
      data: {
        bookingId: paidBookingId,
        paymentReference: 'ADMIN-PAY-4',
        method: 'BANK_TRANSFER_DEMO',
        status: 'PAID',
        amount: 157,
        createdAt: monthStart,
      },
    });
    try {
      const updated = await admin.get(prefix + '/dashboard').expect(200);
      expect(updated.body.data.stats.simulatedRevenue).toBe(258);
      expect(updated.body.data.monthlyTrends.at(-1).revenue).toBe(258);
    } finally {
      await prisma.payment.delete({ where: { id: payment.id } });
    }
  });

  it('groups report totals and ranks vehicles by booking count', async () => {
    const { body } = await admin.get(prefix + '/reports').expect(200);
    expect(body.data.bookingsByStatus).toEqual(
      expect.arrayContaining([
        { status: 'ACTIVE', count: 2, totalAmount: 440_000 },
        { status: 'EXPIRED', count: 1, totalAmount: 220_000 },
      ]),
    );
    expect(body.data.paymentsByMethod).toEqual([
      { method: 'CASH', status: 'PAID', count: 2, amount: 1_001 },
      { method: 'ONLINE_DEMO', status: 'FAILED', count: 1, amount: 500 },
    ]);
    expect(body.data.topVehicles[0]).toMatchObject({
      vehicleId: rentedVehicleId,
      bookingCount: 6,
      revenue: 1_320_000,
    });
  });

  it('updates maintenance, fleet status and audit events together', async () => {
    const path = prefix + '/maintenance';
    const input = {
      vehicleId: workshopVehicleId,
      startDate: '2035-06-01',
      endDate: '2035-06-03',
      reason: 'Brake inspection',
    };
    await admin
      .post(path)
      .send({ ...input, vehicleId: 'missing' })
      .expect(404);
    await admin
      .post(path)
      .send({ ...input, vehicleId: rentedVehicleId })
      .expect(409);
    await admin
      .post(path)
      .send({ ...input, endDate: '2035-02-30' })
      .expect(400);
    expect(await prisma.maintenance.count()).toBe(0);

    const first = await admin.post(path).send(input).expect(201);
    const firstId = first.body.data.id;
    expect(first.body.data.status).toBe('SCHEDULED');
    const patch = (id: string, status: string) =>
      admin.patch(`${path}/${id}/status`).send({ status });
    await patch(firstId, 'IN_PROGRESS').expect(200);
    const second = await admin
      .post(path)
      .send({ ...input, status: 'IN_PROGRESS' })
      .expect(201);
    expect((await admin.get(path).expect(200)).body.data).toHaveLength(2);
    expect(
      (await admin.get(prefix + '/dashboard').expect(200)).body.data.stats.maintenanceVehicles,
    ).toBe(1);
    expect((await patch(firstId, 'COMPLETED').expect(200)).body.data.vehicle.status).toBe(
      'MAINTENANCE',
    );
    expect(
      (await patch(second.body.data.id, 'CANCELLED').expect(200)).body.data.vehicle.status,
    ).toBe('ACTIVE');
    await patch(second.body.data.id, 'CANCELLED').expect(200);

    const inactive = await admin
      .post(path)
      .send({ ...input, vehicleId: inactiveVehicleId, status: 'IN_PROGRESS' })
      .expect(201);
    expect(
      (await patch(inactive.body.data.id, 'COMPLETED').expect(200)).body.data.vehicle.status,
    ).toBe('INACTIVE');

    const logs = (await admin.get(prefix + '/audit-logs').expect(200)).body.data;
    expect(
      logs.filter((row: { entityId: string }) => row.entityId === second.body.data.id),
    ).toHaveLength(2);
    expect(logs).toContainEqual(
      expect.objectContaining({
        action: 'MAINTENANCE_STATUS_UPDATED',
        userId: adminId,
        entityId: firstId,
        metadata: { previousStatus: 'IN_PROGRESS', status: 'COMPLETED' },
      }),
    );
  });

  it('exposes only customer accounts and limits the audit feed', async () => {
    const list = await admin.get(prefix + '/customers').expect(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0]).toMatchObject({ id: customerId, _count: { bookings: 6 } });
    expect(list.body.data[0]).not.toHaveProperty('passwordHash');
    await admin
      .patch(`${prefix}/customers/${adminId}/status`)
      .send({ status: 'SUSPENDED' })
      .expect(404);
    await admin
      .patch(`${prefix}/customers/${customerId}/status`)
      .send({ status: 'SUSPENDED' })
      .expect(200);
    await customer.get('/api/v1/auth/me').expect(401);
    await admin.get(prefix + '/audit-logs?limit=1.5').expect(400);
    await prisma.auditLog.create({
      data: {
        action: 'LEGACY',
        entityType: 'System',
        metadata: 'invalid JSON',
        createdAt: new Date('2035-01-01'),
      },
    });
    const latest = await admin.get(prefix + '/audit-logs?limit=1').expect(200);
    expect(latest.body.data).toEqual([
      expect.objectContaining({ action: 'LEGACY', metadata: null }),
    ]);
  });
});
