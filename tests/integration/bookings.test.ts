import type { AddressInfo } from 'node:net';
import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createSoapApp } from '../../apps/soap-service/src/app.js';
import { createApp } from '../../apps/backend/src/app.js';
import { prisma } from '../../apps/backend/src/database/prisma.js';

function futureDate(daysAhead: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysAhead);
  return date.toISOString().slice(0, 10);
}

describe('Bookings lifecycle integration', () => {
  let soapServer: http.Server;
  let app: ReturnType<typeof createApp>;
  let customerAgent: ReturnType<typeof request.agent>;
  let vehicleId: string;
  let categoryId: string;
  const registrationNumber = `BOOK-${Date.now()}`;
  const customerEmail = `bookings-${Date.now()}@test-drivego.lk`;

  beforeAll(async () => {
    await new Promise<void>((resolve) => {
      const built = createSoapApp();
      soapServer = built.server;
      soapServer.listen(0, '127.0.0.1', () => {
        const address = soapServer.address() as AddressInfo;
        process.env.SOAP_SERVICE_URL = `http://127.0.0.1:${address.port}/soap/rental`;
        process.env.SOAP_WSDL_URL = `http://127.0.0.1:${address.port}/soap/rental?wsdl`;
        resolve();
      });
    });

    app = createApp();
    customerAgent = request.agent(app);

    const category = await prisma.vehicleCategory.create({
      data: {
        name: `Bookings Integration Sedan ${Date.now()}`,
        description: 'Category for booking lifecycle integration tests',
      },
    });
    categoryId = category.id;
    const vehicle = await prisma.vehicle.create({
      data: {
        categoryId: category.id,
        registrationNumber,
        brand: 'Toyota',
        model: 'Bookings Test',
        year: 2022,
        description: 'Vehicle for booking lifecycle integration tests',
        transmission: 'AUTOMATIC',
        fuelType: 'HYBRID',
        seatingCapacity: 5,
        dailyRate: 1200000,
        securityDeposit: 2000000,
        imageUrl: '/images/toyota-prius.jpg',
        status: 'ACTIVE',
      },
    });
    vehicleId = vehicle.id;

    const registration = await customerAgent.post('/api/v1/auth/register').send({
      fullName: 'Bookings Test Customer',
      email: customerEmail,
      phone: '+94 77 111 2222',
      password: 'Password123',
    });
    expect(registration.status).toBe(201);
  });

  afterAll(async () => {
    if (vehicleId) {
      await prisma.payment.deleteMany({ where: { booking: { vehicleId } } });
      await prisma.booking.deleteMany({ where: { vehicleId } });
      await prisma.vehicle.deleteMany({ where: { id: vehicleId } });
    }
    if (categoryId) {
      await prisma.vehicleCategory.delete({ where: { id: categoryId } });
    }
    await prisma.user.deleteMany({ where: { email: customerEmail } });
    if (soapServer) {
      await new Promise<void>((resolve) => soapServer.close(() => resolve()));
    }
  });

  it('cancels a pending reservation and expires an overdue pending reservation', async () => {
    const firstBookingResponse = await customerAgent.post('/api/v1/bookings').send({
      vehicleId,
      pickupDate: futureDate(40),
      returnDate: futureDate(43),
      pickupLocation: 'Colombo City Office (Colombo 03)',
      returnLocation: 'Colombo City Office (Colombo 03)',
    });
    expect(firstBookingResponse.status).toBe(201);

    const cancelledResponse = await customerAgent
      .patch(`/api/v1/bookings/${firstBookingResponse.body.data.id}/cancel`)
      .send();
    expect(cancelledResponse.status).toBe(200);
    expect(cancelledResponse.body.data.bookingStatus).toBe('CANCELLED');

    const secondBookingResponse = await customerAgent.post('/api/v1/bookings').send({
      vehicleId,
      pickupDate: futureDate(50),
      returnDate: futureDate(53),
      pickupLocation: 'Colombo City Office (Colombo 03)',
      returnLocation: 'Colombo City Office (Colombo 03)',
    });
    expect(secondBookingResponse.status).toBe(201);

    await prisma.booking.update({
      where: { id: secondBookingResponse.body.data.id },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    const bookingsResponse = await customerAgent.get('/api/v1/bookings/my');
    expect(bookingsResponse.status).toBe(200);
    expect(
      bookingsResponse.body.data.find(
        (booking: { id: string }) => booking.id === secondBookingResponse.body.data.id,
      ).bookingStatus,
    ).toBe('EXPIRED');
  });
});
