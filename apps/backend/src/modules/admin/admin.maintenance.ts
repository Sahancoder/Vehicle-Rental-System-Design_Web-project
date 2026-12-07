import type { Prisma } from '@prisma/client';
import {
  ACTIVE_BLOCKING_BOOKING_STATUSES,
  ACTIVE_BLOCKING_MAINTENANCE_STATUSES,
  parseUtcDate,
  type MaintenanceStatus,
} from '@drivego/shared';
import { prisma } from '../../database/prisma.js';
import { AppError } from '../../utils/errors.js';
import { expireStalePendingBookings } from '../availability/availability.service.js';

const vehicleSummary = {
  select: { id: true, brand: true, model: true, registrationNumber: true },
};

export function listMaintenance() {
  return prisma.maintenance.findMany({
    include: { vehicle: vehicleSummary },
    orderBy: [{ startDate: 'desc' }, { id: 'desc' }],
  });
}

export function parseMaintenanceRange(start: string, end: string) {
  const startDate = parseUtcDate(start);
  const endDate = parseUtcDate(end);
  // JavaScript normalizes overflowing calendar dates such as February 30.
  const validDate = (input: string, date: Date) => {
    const value = input.trim();
    const day = value.slice(0, 10);
    return (
      /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(
        value,
      ) &&
      !Number.isNaN(date.getTime()) &&
      Number(value.slice(11, 13)) < 24 &&
      parseUtcDate(day).toISOString().slice(0, 10) === day
    );
  };
  if (!validDate(start, startDate) || !validDate(end, endDate) || startDate >= endDate) {
    throw new AppError(
      400,
      'INVALID_DATES',
      'Maintenance start and end must be valid and in order.',
    );
  }
  return { startDate, endDate };
}

async function checkBookingConflicts(
  tx: Prisma.TransactionClient,
  record: { vehicleId: string; startDate: Date; endDate: Date; status: string },
) {
  if (!ACTIVE_BLOCKING_MAINTENANCE_STATUSES.some((status) => status === record.status)) return;

  const conflict = await tx.booking.findFirst({
    where: {
      vehicleId: record.vehicleId,
      OR: [
        {
          bookingStatus: { in: ACTIVE_BLOCKING_BOOKING_STATUSES },
          pickupDate: { lt: record.endDate },
          returnDate: { gt: record.startDate },
        },
        ...(record.status === 'IN_PROGRESS' ? [{ bookingStatus: 'ACTIVE' }] : []),
      ],
    },
    select: { id: true },
  });

  if (conflict) {
    throw new AppError(409, 'BOOKING_CONFLICT', 'Maintenance conflicts with an existing rental.');
  }
}

async function markVehicleInMaintenance(tx: Prisma.TransactionClient, vehicleId: string) {
  await tx.vehicle.updateMany({
    where: { id: vehicleId, status: 'ACTIVE' },
    data: { status: 'MAINTENANCE' },
  });
}

export async function createMaintenance(
  input: {
    vehicleId: string;
    startDate: string;
    endDate: string;
    reason: string;
    status: MaintenanceStatus;
  },
  actorId: string,
) {
  const dates = parseMaintenanceRange(input.startDate, input.endDate);
  await expireStalePendingBookings();

  return prisma.$transaction(async (tx) => {
    const vehicle = await tx.vehicle.findUnique({
      where: { id: input.vehicleId },
      select: { id: true },
    });
    if (!vehicle) throw new AppError(404, 'VEHICLE_NOT_FOUND', 'Vehicle not found.');

    const record = await tx.maintenance.create({
      data: { vehicleId: input.vehicleId, ...dates, reason: input.reason, status: input.status },
      include: { vehicle: vehicleSummary },
    });
    await checkBookingConflicts(tx, record);
    if (record.status === 'IN_PROGRESS') await markVehicleInMaintenance(tx, record.vehicleId);

    await tx.auditLog.create({
      data: {
        userId: actorId,
        action: 'MAINTENANCE_CREATED',
        entityType: 'Maintenance',
        entityId: record.id,
        metadata: JSON.stringify({ vehicleId: record.vehicleId, status: record.status }),
      },
    });
    return record;
  });
}

export async function updateMaintenanceStatus(
  id: string,
  status: MaintenanceStatus,
  actorId: string,
) {
  await expireStalePendingBookings();

  return prisma.$transaction(async (tx) => {
    const previous = await tx.maintenance.findUniqueOrThrow({
      where: { id },
      include: { vehicle: true },
    });
    if (previous.status === status) return previous;

    const record = await tx.maintenance.update({ where: { id }, data: { status } });
    await checkBookingConflicts(tx, record);

    if (status === 'IN_PROGRESS') {
      await markVehicleInMaintenance(tx, record.vehicleId);
    } else if (previous.status === 'IN_PROGRESS') {
      await tx.vehicle.updateMany({
        where: {
          id: record.vehicleId,
          status: 'MAINTENANCE',
          maintenances: { none: { status: 'IN_PROGRESS' } },
        },
        data: { status: 'ACTIVE' },
      });
    }

    await tx.auditLog.create({
      data: {
        userId: actorId,
        action: 'MAINTENANCE_STATUS_UPDATED',
        entityType: 'Maintenance',
        entityId: record.id,
        metadata: JSON.stringify({ previousStatus: previous.status, status }),
      },
    });
    return tx.maintenance.findUniqueOrThrow({ where: { id }, include: { vehicle: true } });
  });
}
