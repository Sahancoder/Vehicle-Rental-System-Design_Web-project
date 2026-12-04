import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../apps/backend/src/app.js';
import { prisma } from '../../apps/backend/src/database/prisma.js';

// Own email domain and vehicle so cleanup never touches data from other test files
const stamp = Date.now();
const domain = `@customer-${stamp}.test-drivego-customer.lk`;
const registration = `CUS-${stamp}`;
const categoryName = `Customer Test Category ${stamp}`;
const url = '/api/v1/customer/dashboard';

describe('Customer Dashboard API', () => {
  const app = createApp();
  const customerA = request.agent(app);
  const customerB = request.agent(app);
  const admin = request.agent(app);
  let customerAId = '';

  async function register(agent: ReturnType<typeof request.agent>, name: string) {
    const res = await agent.post('/api/v1/auth/register').send({
      fullName: `Customer ${name}`,
      email: `${name}${domain}`,
      phone: '+94 77 555 6666',
      password: 'Password123',
    });
    expect(res.status).toBe(201);
    return res.body.data.user.id as string;
  }

  async function cleanUp() {
    const users = await prisma.user.findMany({
      where: { email: { endsWith: domain } },
      select: { id: true },
    });
    for (const { id } of users) {
      await prisma.session.deleteMany({ where: { data: { contains: `"userId":"${id}"` } } });
      await prisma.auditLog.deleteMany({ where: { userId: id } });
    }
    await prisma.payment.deleteMany({
      where: { booking: { vehicle: { registrationNumber: registration } } },
    });
    await prisma.booking.deleteMany({ where: { vehicle: { registrationNumber: registration } } });
    await prisma.vehicle.deleteMany({ where: { registrationNumber: registration } });
    await prisma.vehicleCategory.deleteMany({ where: { name: categoryName } });
    await prisma.user.deleteMany({ where: { email: { endsWith: domain } } });
  }

  beforeAll(async () => {
    await cleanUp();
    customerAId = await register(customerA, 'a');
    await register(customerB, 'b');

    // The session re-reads the role from the database, so promoting this user makes it an admin
    const adminId = await register(admin, 'admin');
    await prisma.user.update({ where: { id: adminId }, data: { role: 'ADMIN' } });

    const category = await prisma.vehicleCategory.create({
      data: { name: categoryName, description: 'Customer dashboard tests' },
    });
    const vehicle = await prisma.vehicle.create({
      data: {
        categoryId: category.id,
        registrationNumber: registration,
        brand: 'Toyota',
        model: 'Aqua Test',
        year: 2021,
        description: 'Vehicle used only by customer dashboard tests.',
        transmission: 'AUTOMATIC',
        fuelType: 'HYBRID',
        seatingCapacity: 5,
        dailyRate: 1000000,
        securityDeposit: 1000000,
        imageUrl: '/images/toyota-aqua.jpg',
        status: 'ACTIVE',
      },
    });

    // Customer A: one confirmed and paid booking, one completed and paid booking
    const statuses = ['CONFIRMED', 'COMPLETED'];
    for (const [i, bookingStatus] of statuses.entries()) {
      await prisma.booking.create({
        data: {
          bookingReference: `CUS-A${i}-${stamp}`,
          customerId: customerAId,
          vehicleId: vehicle.id,
          pickupDate: new Date(Date.UTC(2030, 0, 1 + i * 10)),
          returnDate: new Date(Date.UTC(2030, 0, 3 + i * 10)),
          rentalDays: 2,
          pickupLocation: 'Colombo',
          returnLocation: 'Colombo',
          dailyRateSnapshot: 1000000,
          rentalCharge: 2000000,
          serviceFee: 0,
          discount: 0,
          deposit: 1000000,
          totalAmount: 3000000,
          bookingStatus,
          paymentStatus: 'PAID',
          payments: {
            create: {
              paymentReference: `CUS-PAY-A${i}-${stamp}`,
              amount: 3000000,
              method: 'CASH',
              status: 'PAID',
            },
          },
        },
      });
    }
  });

  afterAll(cleanUp);

  it('rejects a request without a login', async () => {
    const res = await request(app).get(url);
    expect(res.status).toBe(401);
  });

  it('rejects an admin, because the dashboard is for customers only', async () => {
    const res = await admin.get(url);
    expect(res.status).toBe(403);
  });

  it('returns the correct summary for the logged-in customer', async () => {
    const res = await customerA.get(url);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      totalBookings: 2,
      upcomingBookings: 1,
      completedBookings: 1,
      totalSpent: 6000000,
    });
    for (const booking of res.body.data.recentBookings) {
      expect(booking.customerId).toBe(customerAId);
    }
  });

  it("never shows one customer another customer's bookings or payments", async () => {
    const res = await customerB.get(url);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      totalBookings: 0,
      upcomingBookings: 0,
      completedBookings: 0,
      totalSpent: 0,
      recentBookings: [],
    });
  });

  it('ignores a customerId sent in the query string', async () => {
    const res = await customerB.get(`${url}?customerId=${customerAId}`);
    expect(res.status).toBe(200);
    expect(res.body.data.totalBookings).toBe(0);
  });
});
