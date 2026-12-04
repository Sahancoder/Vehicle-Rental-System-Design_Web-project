import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  findMany: vi.fn(),
  count: vi.fn(),
  expireStalePendingBookings: vi.fn(),
  validateRentalDateRange: vi.fn(),
}));

vi.mock('../../apps/backend/src/database/prisma.js', () => ({
  prisma: {
    vehicle: {
      findMany: mocks.findMany,
      count: mocks.count,
    },
  },
}));

vi.mock('../../apps/backend/src/modules/availability/availability.service.js', () => ({
  expireStalePendingBookings: mocks.expireStalePendingBookings,
  validateRentalDateRange: mocks.validateRentalDateRange,
}));

import { searchRouter } from '../../apps/backend/src/modules/search/search.routes.js';

describe('vehicle search integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.findMany.mockResolvedValue([]);
    mocks.count.mockResolvedValue(0);
  });

  it('resolves the static search endpoint before a parameterized vehicle route', async () => {
    const app = express();
    const vehicleById = vi.fn((_req, res) => res.status(404).send('Vehicle not found'));

    // Express checks routes in registration order; mount search before /vehicles/:id.
    app.use('/vehicles', searchRouter);
    app.get('/vehicles/:id', vehicleById);

    const response = await request(app).get('/vehicles/search?brand=Honda');

    expect(response.status).toBe(200);
    expect(vehicleById).not.toHaveBeenCalled();
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: 'ACTIVE',
          brand: { contains: 'Honda' },
        }),
      }),
    );
  });
});
