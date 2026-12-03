import crypto from 'node:crypto';
import {
  ACTIVE_BLOCKING_BOOKING_STATUSES,
  ACTIVE_BLOCKING_MAINTENANCE_STATUSES,
  ALLOWED_BOOKING_TRANSITIONS,
  type BookingStatus,
} from '@drivego/shared';
import { env } from '../../config/env.js';
import { prisma } from '../../database/prisma.js';
import { AppError } from '../../utils/errors.js';
import { writeAuditLog } from '../../utils/audit.js';
import {
  expireStalePendingBookings,
  validateRentalDateRange,
} from '../availability/availability.service.js';
import { computeAuthoritativeQuote } from '../pricing/pricing.routes.js';

/**
 * Per-vehicle promise mutex to serialize concurrent reservation transactions on SQLite,
 * preventing race conditions and guaranteeing double-booking prevention.
 */
const vehicleLocks = new Map<string, Promise<unknown>>();

async function withVehicleLock<T>(vehicleId: string, fn: () => Promise<T>): Promise<T> {
  const previous = vehicleLocks.get(vehicleId) || Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = previous.then(() => current);
  vehicleLocks.set(vehicleId, chained);

  await previous;
  try {
    return await fn();
  } finally {
    release();
    if (vehicleLocks.get(vehicleId) === chained) {
      vehicleLocks.delete(vehicleId);
    }
  }
}

function generateBookingReference(): string {
  const year = new Date().getUTCFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `DG-${year}-${suffix}`;
}

export async function createBooking(
  customerId: string,
  input: {
    vehicleId: string;
    pickupDate: string;
    returnDate: string;
    pickupLocation: string;
    returnLocation: string;
    promoCode?: string;
  },
) {
  const { pickupDate, returnDate } = validateRentalDateRange(input.pickupDate, input.returnDate);

  // Authoritative SOAP pricing recalculation before locking DB write
  const quote = await computeAuthoritativeQuote({
    vehicleId: input.vehicleId,
    pickupDate: input.pickupDate,
    returnDate: input.returnDate,
    promoCode: input.promoCode,
  });

  const expiryMinutes = env.PENDING_BOOKING_EXPIRY_MINUTES;
  const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000);

  return withVehicleLock(input.vehicleId, async () => {
    await expireStalePendingBookings();

    const booking = await prisma.$transaction(async (tx) => {
      const vehicle = await tx.vehicle.findUnique({ where: { id: input.vehicleId } });
      if (!vehicle) {
        throw new AppError(404, 'VEHICLE_NOT_FOUND', 'Vehicle not found.');
      }
      if (vehicle.status !== 'ACTIVE') {
        throw new AppError(
          409,
          'VEHICLE_UNAVAILABLE',
          `Vehicle is currently ${vehicle.status.toLowerCase()} and cannot be reserved.`,
        );
      }

      const [overlappingBookings, overlappingMaintenance] = await Promise.all([
        tx.booking.count({
          where: {
            vehicleId: input.vehicleId,
            bookingStatus: { in: ACTIVE_BLOCKING_BOOKING_STATUSES },
            pickupDate: { lt: returnDate },
            returnDate: { gt: pickupDate },
          },
        }),
        tx.maintenance.count({
          where: {
            vehicleId: input.vehicleId,
            status: { in: ACTIVE_BLOCKING_MAINTENANCE_STATUSES },
            startDate: { lt: returnDate },
            endDate: { gt: pickupDate },
          },
        }),
      ]);

      if (overlappingMaintenance > 0) {
        throw new AppError(
          409,
          'MAINTENANCE_CONFLICT',
          'Vehicle is scheduled for maintenance during the selected dates.',
        );
      }

      if (overlappingBookings > 0) {
        throw new AppError(
          409,
          'BOOKING_CONFLICT',
          'Vehicle is already reserved for the selected dates. Please choose another period or vehicle.',
        );
      }

      return tx.booking.create({
        data: {
          bookingReference: generateBookingReference(),
          customerId,
          vehicleId: input.vehicleId,
          pickupDate,
          returnDate,
          rentalDays: quote.rentalDays,
          pickupLocation: input.pickupLocation,
          returnLocation: input.returnLocation,
          dailyRateSnapshot: quote.dailyRate,
          rentalCharge: quote.rentalCharge,
          serviceFee: quote.serviceFee,
          discount: quote.discount,
          deposit: quote.deposit,
          totalAmount: quote.totalAmount,
          bookingStatus: 'PENDING_PAYMENT',
          paymentStatus: 'PENDING',
          expiresAt,
        },
        include: {
          vehicle: {
            select: {
              id: true,
              brand: true,
              model: true,
              year: true,
              registrationNumber: true,
              imageUrl: true,
              transmission: true,
              fuelType: true,
            },
          },
          customer: {
            select: { id: true, fullName: true, email: true, phone: true },
          },
        },
      });
    });

    await writeAuditLog({
      userId: customerId,
      action: 'BOOKING_CREATED',
      entityType: 'Booking',
      entityId: booking.id,
      metadata: {
        bookingReference: booking.bookingReference,
        vehicleId: booking.vehicleId,
        totalAmount: booking.totalAmount,
      },
    });

    return booking;
  });
}

export async function listCustomerBookings(customerId: string) {
  await expireStalePendingBookings();
  return prisma.booking.findMany({
    where: { customerId },
    include: {
      vehicle: {
        select: {
          id: true,
          brand: true,
          model: true,
          year: true,
          registrationNumber: true,
          imageUrl: true,
          transmission: true,
          fuelType: true,
        },
      },
      payments: { orderBy: { createdAt: 'desc' } },
    },
    orderBy: { createdAt: 'desc' },
  });
}

export async function getBookingByIdForActor(
  bookingId: string,
  actor: { id: string; role: string },
) {
  await expireStalePendingBookings();
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      vehicle: {
        include: { category: true },
      },
      customer: {
        select: { id: true, fullName: true, email: true, phone: true },
      },
      payments: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!booking) {
    throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found.');
  }

  if (actor.role !== 'ADMIN' && booking.customerId !== actor.id) {
    throw new AppError(403, 'FORBIDDEN', 'You are not authorized to access this booking.');
  }

  return booking;
}

export async function cancelBooking(bookingId: string, actor: { id: string; role: string }) {
  await expireStalePendingBookings();
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });

  if (!booking) {
    throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found.');
  }

  if (actor.role !== 'ADMIN' && booking.customerId !== actor.id) {
    throw new AppError(403, 'FORBIDDEN', 'You can only cancel your own reservations.');
  }

  const currentStatus = booking.bookingStatus as BookingStatus;
  if (!ALLOWED_BOOKING_TRANSITIONS[currentStatus].includes('CANCELLED')) {
    throw new AppError(
      409,
      'INVALID_STATUS_TRANSITION',
      `Cannot cancel a booking with status ${currentStatus}.`,
    );
  }

  const updated = await prisma.booking.update({
    where: { id: bookingId },
    data: {
      bookingStatus: 'CANCELLED',
      paymentStatus: booking.paymentStatus === 'PAID' ? 'REFUNDED' : booking.paymentStatus,
    },
    include: {
      vehicle: {
        select: {
          id: true,
          brand: true,
          model: true,
          year: true,
          registrationNumber: true,
          imageUrl: true,
        },
      },
    },
  });

  await writeAuditLog({
    userId: actor.id,
    action: 'BOOKING_CANCELLED',
    entityType: 'Booking',
    entityId: bookingId,
    metadata: { bookingReference: booking.bookingReference, previousStatus: currentStatus },
  });

  return updated;
}

export async function listAllBookingsAdmin(params: { status?: string; page?: number; limit?: number }) {
  await expireStalePendingBookings();
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(100, Math.max(1, params.limit || 20));

  const where: Record<string, unknown> = {};
  if (params.status) where.bookingStatus = params.status;

  const [items, total] = await Promise.all([
    prisma.booking.findMany({
      where,
      include: {
        vehicle: {
          select: {
            id: true,
            brand: true,
            model: true,
            year: true,
            registrationNumber: true,
            imageUrl: true,
          },
        },
        customer: {
          select: { id: true, fullName: true, email: true, phone: true },
        },
        payments: { orderBy: { createdAt: 'desc' } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.booking.count({ where }),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function updateBookingStatusAdmin(
  bookingId: string,
  nextStatus: BookingStatus,
  actorId: string,
  notes?: string,
) {
  await expireStalePendingBookings();
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking) {
    throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found.');
  }

  const currentStatus = booking.bookingStatus as BookingStatus;
  if (!ALLOWED_BOOKING_TRANSITIONS[currentStatus].includes(nextStatus)) {
    throw new AppError(
      409,
      'INVALID_STATUS_TRANSITION',
      `Transition from ${currentStatus} to ${nextStatus} is not permitted.`,
    );
  }

  const updated = await prisma.booking.update({
    where: { id: bookingId },
    data: {
      bookingStatus: nextStatus,
      ...(nextStatus === 'CONFIRMED' ? { expiresAt: null } : {}),
    },
    include: {
      vehicle: {
        select: { id: true, brand: true, model: true, registrationNumber: true },
      },
      customer: {
        select: { id: true, fullName: true, email: true },
      },
    },
  });

  await writeAuditLog({
    userId: actorId,
    action: 'BOOKING_STATUS_UPDATED',
    entityType: 'Booking',
    entityId: bookingId,
    metadata: {
      bookingReference: booking.bookingReference,
      from: currentStatus,
      to: nextStatus,
      notes,
    },
  });

  return updated;
}
