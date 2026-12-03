import {
  ACTIVE_BLOCKING_BOOKING_STATUSES,
  ACTIVE_BLOCKING_MAINTENANCE_STATUSES,
  calculateRentalDays,
  parseUtcDate,
} from '@drivego/shared';
import { prisma } from '../../database/prisma.js';
import { AppError } from '../../utils/errors.js';

export async function expireStalePendingBookings() {
  const now = new Date();
  await prisma.booking.updateMany({
    where: {
      bookingStatus: 'PENDING_PAYMENT',
      expiresAt: { lte: now },
    },
    data: {
      bookingStatus: 'EXPIRED',
    },
  });
}

export function validateRentalDateRange(pickupStr: string, returnStr: string, allowToday = true) {
  const pickupDate = parseUtcDate(pickupStr);
  const returnDate = parseUtcDate(returnStr);

  if (Number.isNaN(pickupDate.getTime()) || Number.isNaN(returnDate.getTime())) {
    throw new AppError(400, 'INVALID_DATES', 'Pickup and return dates must be valid dates.');
  }

  for (const [input, date] of [
    [pickupStr, pickupDate],
    [returnStr, returnDate],
  ] as const) {
    const dateOnly = input.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateOnly) && date.toISOString().slice(0, 10) !== dateOnly) {
      throw new AppError(400, 'INVALID_DATES', 'Pickup and return dates must be valid dates.');
    }
  }

  const startOfTodayUtc = new Date();
  startOfTodayUtc.setUTCHours(0, 0, 0, 0);

  if (allowToday ? pickupDate < startOfTodayUtc : pickupDate <= startOfTodayUtc) {
    throw new AppError(400, 'PAST_PICKUP_DATE', 'Pickup date cannot be in the past.');
  }

  if (pickupDate >= returnDate) {
    throw new AppError(400, 'INVALID_DATE_ORDER', 'Pickup date must be strictly before return date.');
  }

  const rentalDays = calculateRentalDays(pickupDate, returnDate);
  if (rentalDays < 1 || rentalDays > 365) {
    throw new AppError(400, 'INVALID_DURATION', 'Rental duration must be between 1 and 365 days.');
  }

  return { pickupDate, returnDate, rentalDays };
}

/**
 * Checks real-time availability using half-open interval convention:
 * Overlap exists iff requestedStart < existingEnd AND requestedEnd > existingStart
 */
export async function checkVehicleAvailability(params: {
  vehicleId: string;
  pickupDate: string;
  returnDate: string;
}) {
  await expireStalePendingBookings();
  const { pickupDate, returnDate, rentalDays } = validateRentalDateRange(
    params.pickupDate,
    params.returnDate,
  );

  const vehicle = await prisma.vehicle.findUnique({ where: { id: params.vehicleId } });
  if (!vehicle) {
    throw new AppError(404, 'VEHICLE_NOT_FOUND', 'Vehicle not found.');
  }

  if (vehicle.status !== 'ACTIVE') {
    return {
      vehicleId: vehicle.id,
      available: false,
      pickupDate: pickupDate.toISOString(),
      returnDate: returnDate.toISOString(),
      rentalDays,
      reason: `Vehicle is currently ${vehicle.status.toLowerCase()}.`,
      conflictingBookingCount: 0,
      conflictingMaintenanceCount: 0,
    };
  }

  const [conflictingBookingCount, conflictingMaintenanceCount] = await Promise.all([
    prisma.booking.count({
      where: {
        vehicleId: vehicle.id,
        bookingStatus: { in: ACTIVE_BLOCKING_BOOKING_STATUSES },
        pickupDate: { lt: returnDate },
        returnDate: { gt: pickupDate },
      },
    }),
    prisma.maintenance.count({
      where: {
        vehicleId: vehicle.id,
        status: { in: ACTIVE_BLOCKING_MAINTENANCE_STATUSES },
        startDate: { lt: returnDate },
        endDate: { gt: pickupDate },
      },
    }),
  ]);

  const available = conflictingBookingCount === 0 && conflictingMaintenanceCount === 0;
  let reason: string | undefined;
  if (conflictingMaintenanceCount > 0) {
    reason = 'Vehicle is scheduled for maintenance during the selected dates.';
  } else if (conflictingBookingCount > 0) {
    reason = 'Vehicle is already reserved during the selected dates.';
  }

  return {
    vehicleId: vehicle.id,
    available,
    pickupDate: pickupDate.toISOString(),
    returnDate: returnDate.toISOString(),
    rentalDays,
    reason,
    conflictingBookingCount,
    conflictingMaintenanceCount,
  };
}

export async function listAvailableVehiclesForPeriod(pickupStr: string, returnStr: string) {
  await expireStalePendingBookings();
  const { pickupDate, returnDate, rentalDays } = validateRentalDateRange(pickupStr, returnStr);

  const vehicles = await prisma.vehicle.findMany({
    where: {
      status: 'ACTIVE',
      bookings: {
        none: {
          bookingStatus: { in: ACTIVE_BLOCKING_BOOKING_STATUSES },
          pickupDate: { lt: returnDate },
          returnDate: { gt: pickupDate },
        },
      },
      maintenances: {
        none: {
          status: { in: ACTIVE_BLOCKING_MAINTENANCE_STATUSES },
          startDate: { lt: returnDate },
          endDate: { gt: pickupDate },
        },
      },
    },
    include: { category: true },
    orderBy: { dailyRate: 'asc' },
  });

  return {
    pickupDate: pickupDate.toISOString(),
    returnDate: returnDate.toISOString(),
    rentalDays,
    count: vehicles.length,
    vehicles,
  };
}
