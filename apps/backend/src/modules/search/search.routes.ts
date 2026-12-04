import { Router } from 'express';
import {
  ACTIVE_BLOCKING_BOOKING_STATUSES,
  ACTIVE_BLOCKING_MAINTENANCE_STATUSES,
} from '@drivego/shared';
import { prisma } from '../../database/prisma.js';
import { sendSuccess } from '../../utils/errors.js';
import {
  expireStalePendingBookings,
  validateRentalDateRange,
} from '../availability/availability.service.js';

export const searchRouter = Router();

searchRouter.get('/search', async (req, res, next) => {
  try {
    const q = req.query.q ? String(req.query.q).trim() : '';
    const categoryId = req.query.categoryId ? String(req.query.categoryId) : undefined;
    const brand = req.query.brand ? String(req.query.brand).trim() : undefined;
    const transmission = req.query.transmission ? String(req.query.transmission).toUpperCase() : undefined;
    const fuelType = req.query.fuelType ? String(req.query.fuelType).toUpperCase() : undefined;
    const minSeats = req.query.seatingCapacity ? Number(req.query.seatingCapacity) : undefined;
    const minPrice = req.query.minPrice ? Number(req.query.minPrice) : undefined;
    const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : undefined;
    const pickupDateStr = req.query.pickupDate ? String(req.query.pickupDate) : undefined;
    const returnDateStr = req.query.returnDate ? String(req.query.returnDate) : undefined;
    const sortBy = req.query.sortBy ? String(req.query.sortBy) : 'dailyRate_asc';
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 12)));

    const where: Record<string, any> = {
      status: 'ACTIVE',
    };

    if (categoryId) where.categoryId = categoryId;
    if (brand) where.brand = { contains: brand };
    if (transmission) where.transmission = transmission;
    if (fuelType) where.fuelType = fuelType;
    if (minSeats && Number.isFinite(minSeats)) where.seatingCapacity = { gte: minSeats };

    const hasMinPrice = minPrice !== undefined && Number.isFinite(minPrice);
    const hasMaxPrice = maxPrice !== undefined && Number.isFinite(maxPrice);
    if (hasMinPrice || hasMaxPrice) {
      where.dailyRate = {
        ...(hasMinPrice ? { gte: minPrice } : {}),
        ...(hasMaxPrice ? { lte: maxPrice } : {}),
      };
    }

    if (q) {
      where.OR = [
        { brand: { contains: q } },
        { model: { contains: q } },
        { description: { contains: q } },
        { registrationNumber: { contains: q } },
      ];
    }

    if (pickupDateStr && returnDateStr) {
      await expireStalePendingBookings();
      const { pickupDate, returnDate } = validateRentalDateRange(pickupDateStr, returnDateStr);
      // Half-open intervals allow back-to-back rentals without treating them as overlapping.
      where.bookings = {
        none: {
          bookingStatus: { in: ACTIVE_BLOCKING_BOOKING_STATUSES },
          pickupDate: { lt: returnDate },
          returnDate: { gt: pickupDate },
        },
      };
      where.maintenances = {
        none: {
          status: { in: ACTIVE_BLOCKING_MAINTENANCE_STATUSES },
          startDate: { lt: returnDate },
          endDate: { gt: pickupDate },
        },
      };
    }

    let orderBy: Record<string, 'asc' | 'desc'> = { dailyRate: 'asc' };
    if (sortBy === 'dailyRate_desc') orderBy = { dailyRate: 'desc' };
    if (sortBy === 'year_desc') orderBy = { year: 'desc' };
    if (sortBy === 'seats_desc') orderBy = { seatingCapacity: 'desc' };

    const [items, total] = await Promise.all([
      prisma.vehicle.findMany({
        where,
        include: { category: true },
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.vehicle.count({ where }),
    ]);

    return sendSuccess(res, items, 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    next(err);
  }
});
