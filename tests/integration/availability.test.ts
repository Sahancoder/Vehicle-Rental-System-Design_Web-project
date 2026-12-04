import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../apps/backend/src/app.js';
import { prisma } from '../../apps/backend/src/database/prisma.js';

function futureDate(daysAhead: number) {
  const date = new Date();
  // Use UTC arithmetic to keep API date strings consistent across machine time zones.
  date.setUTCDate(date.getUTCDate() + daysAhead);
  return date.toISOString().slice(0, 10);
}

function asUtcDate(date: string) {
  // Match the UTC-midnight timestamps stored for date-only rental periods.
  return new Date(`${date}T00:00:00.000Z`);
}

describe('Availability REST API', () => {
  const app = createApp();
  // Unique fixture names prevent collisions with parallel or repeated test runs.
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  let vehicleId: string;

  beforeAll(async () => {
    const category = await prisma.vehicleCategory.create({
      data: {
        name: `Availability Test ${suffix}`,
        description: 'Category for availability integration tests',
      },
    });
    const vehicle = await prisma.vehicle.create({
      data: {
        categoryId: category.id,
        registrationNumber: `AV-${suffix}`,
        brand: 'Test',
        model: 'Availability Vehicle',
        year: 2024,
        description: 'Vehicle for availability integration tests',
        transmission: 'AUTOMATIC',
        fuelType: 'HYBRID',
        seatingCapacity: 5,
        dailyRate: 100000,
        securityDeposit: 200000,
        imageUrl: '/images/test-vehicle.jpg',
        status: 'ACTIVE',
      },
    });
    vehicleId = vehicle.id;
  });

  afterEach(async () => {
    // Remove dependent records before the next case so each request starts clean.
    await prisma.booking.deleteMany({ where: { vehicleId } });
    await prisma.maintenance.deleteMany({ where: { vehicleId } });
    await prisma.user.deleteMany({ where: { email: `availability-${suffix}@test-drivego.lk` } });
  });

  afterAll(async () => {
    await prisma.vehicle.deleteMany({ where: { id: vehicleId } });
    await prisma.vehicleCategory.deleteMany({ where: { name: `Availability Test ${suffix}` } });
  });

  it('requires both dates and rejects invalid calendar dates on the search endpoint', async () => {
    const missingDates = await request(app).get('/api/v1/availability');
    expect(missingDates.status).toBe(400);

    const invalidDate = await request(app)
      .get('/api/v1/availability')
      .query({ pickupDate: '2099-02-31', returnDate: '2099-03-05' });
    // Invalid calendar dates must be rejected rather than silently normalized.
    expect(invalidDate.status).toBe(400);
    expect(invalidDate.body.error.code).toBe('INVALID_DATES');
  });

  it('checks booking and maintenance conflicts using half-open intervals', async () => {
    const start = futureDate(30);
    const bookingStart = futureDate(32);
    const bookingEnd = futureDate(35);
    const maintenanceStart = futureDate(37);
    const maintenanceEnd = futureDate(39);
    const customer = await prisma.user.create({
      data: {
        fullName: 'Availability Test Customer',
        email: `availability-${suffix}@test-drivego.lk`,
        phone: '+94 77 000 0000',
        passwordHash: 'not-used-by-this-test',
      },
    });

    await prisma.booking.create({
      data: {
        bookingReference: `AV-${suffix}`,
        customerId: customer.id,
        vehicleId,
        pickupDate: asUtcDate(bookingStart),
        returnDate: asUtcDate(bookingEnd),
        rentalDays: 3,
        pickupLocation: 'Test pickup',
        returnLocation: 'Test return',
        dailyRateSnapshot: 100000,
        rentalCharge: 300000,
        serviceFee: 15000,
        discount: 0,
        deposit: 200000,
        totalAmount: 515000,
        bookingStatus: 'CONFIRMED',
        paymentStatus: 'PAID',
      },
    });
    await prisma.maintenance.create({
      data: {
        vehicleId,
        startDate: asUtcDate(maintenanceStart),
        endDate: asUtcDate(maintenanceEnd),
        reason: 'Availability integration test',
        status: 'SCHEDULED',
      },
    });

    const bookingAdjacent = await request(app)
      .post('/api/v1/availability/check')
      .send({ vehicleId, pickupDate: bookingEnd, returnDate: futureDate(36) });
    // Starting on the booking's exclusive return date is back-to-back, not a conflict.
    expect(bookingAdjacent.status).toBe(200);
    expect(bookingAdjacent.body.data.available).toBe(true);

    const bookingOverlap = await request(app)
      .post('/api/v1/availability/check')
      .send({ vehicleId, pickupDate: futureDate(34), returnDate: futureDate(36) });
    expect(bookingOverlap.status).toBe(200);
    expect(bookingOverlap.body.data.available).toBe(false);
    expect(bookingOverlap.body.data.conflictingBookingCount).toBe(1);

    const maintenanceAdjacent = await request(app)
      .post('/api/v1/availability/check')
      .send({ vehicleId, pickupDate: maintenanceEnd, returnDate: futureDate(41) });
    // The same half-open boundary applies when maintenance ends.
    expect(maintenanceAdjacent.status).toBe(200);
    expect(maintenanceAdjacent.body.data.available).toBe(true);

    const maintenanceOverlap = await request(app)
      .post('/api/v1/availability/check')
      .send({ vehicleId, pickupDate: futureDate(38), returnDate: futureDate(40) });
    expect(maintenanceOverlap.status).toBe(200);
    expect(maintenanceOverlap.body.data.available).toBe(false);
    expect(maintenanceOverlap.body.data.conflictingMaintenanceCount).toBe(1);

    const search = await request(app)
      .get('/api/v1/availability')
      .query({ pickupDate: start, returnDate: futureDate(41) });
    expect(search.status).toBe(200);
    expect(search.body.data.vehicles.map((vehicle: { id: string }) => vehicle.id)).not.toContain(
      vehicleId,
    );
  });
});
