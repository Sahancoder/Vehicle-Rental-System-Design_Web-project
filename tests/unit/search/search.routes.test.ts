import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  findMany: vi.fn(),
  count: vi.fn(),
  expireStalePendingBookings: vi.fn(),
  validateRentalDateRange: vi.fn(),
}));

// Isolate route filtering from database and availability-service state.
vi.mock('../../../apps/backend/src/database/prisma.js', () => ({
  prisma: {
    vehicle: {
      findMany: mocks.findMany,
      count: mocks.count,
    },
  },
}));

vi.mock('../../../apps/backend/src/modules/availability/availability.service.js', () => ({
  expireStalePendingBookings: mocks.expireStalePendingBookings,
  validateRentalDateRange: mocks.validateRentalDateRange,
}));

import { searchRouter } from '../../../apps/backend/src/modules/search/search.routes.js';

describe('vehicle search route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.findMany.mockResolvedValue([]);
    mocks.count.mockResolvedValue(0);
    mocks.validateRentalDateRange.mockReturnValue({
      pickupDate: new Date('2026-12-10T00:00:00.000Z'),
      returnDate: new Date('2026-12-12T00:00:00.000Z'),
    });
  });

  it('combines catalogue criteria and date availability filters', async () => {
    const app = express();
    app.use('/vehicles', searchRouter);

    const response = await request(app).get(
      '/vehicles/search?q=civic&brand=Honda&categoryId=category-1&transmission=automatic&fuelType=hybrid&seatingCapacity=5&minPrice=500000&maxPrice=2000000&pickupDate=2026-12-10&returnDate=2026-12-12&sortBy=dailyRate_desc&limit=24',
    );

    expect(response.status).toBe(200);
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: 'ACTIVE',
          categoryId: 'category-1',
          brand: { contains: 'Honda' },
          transmission: 'AUTOMATIC',
          fuelType: 'HYBRID',
          seatingCapacity: { gte: 5 },
          dailyRate: { gte: 500000, lte: 2000000 },
          OR: [
            { brand: { contains: 'civic' } },
            { model: { contains: 'civic' } },
            { description: { contains: 'civic' } },
            { registrationNumber: { contains: 'civic' } },
          ],
          bookings: {
            none: {
              bookingStatus: {
                in: expect.any(Array),
              },
              pickupDate: { lt: new Date('2026-12-12T00:00:00.000Z') },
              returnDate: { gt: new Date('2026-12-10T00:00:00.000Z') },
            },
          },
          maintenances: {
            none: {
              status: {
                in: expect.any(Array),
              },
              startDate: { lt: new Date('2026-12-12T00:00:00.000Z') },
              endDate: { gt: new Date('2026-12-10T00:00:00.000Z') },
            },
          },
        }),
        orderBy: { dailyRate: 'desc' },
        skip: 0,
        take: 24,
      }),
    );
    expect(mocks.expireStalePendingBookings).toHaveBeenCalledOnce();
  });

  it('keeps zero as a valid price bound', async () => {
    const app = express();
    app.use('/vehicles', searchRouter);

    const response = await request(app).get('/vehicles/search?minPrice=0&maxPrice=0');

    expect(response.status).toBe(200);
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          dailyRate: { gte: 0, lte: 0 },
        }),
      }),
    );
  });
});
