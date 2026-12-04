import { Router } from 'express';
import { MAINTENANCE_STATUSES, USER_STATUSES, maintenanceSchema } from '@drivego/shared';
import { prisma } from '../../database/prisma.js';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/errorHandler.js';
import { AppError, sendSuccess } from '../../utils/errors.js';
import { expireStalePendingBookings } from '../availability/availability.service.js';

import { getAdminDashboard } from './admin.dashboard.js';
import {
  createMaintenance,
  listMaintenance,
  updateMaintenanceStatus,
} from './admin.maintenance.js';

function parseStatus<T extends string>(value: unknown, allowed: readonly T[]): T {
  const normalized = typeof value === 'string' ? value.trim().toUpperCase() : '';
  const status = allowed.find((candidate) => candidate === normalized);
  if (!status)
    throw new AppError(400, 'INVALID_STATUS', `Status must be one of: ${allowed.join(', ')}.`);
  return status;
}

function decodeMetadata(value: string | null): unknown {
  try {
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('ADMIN'));

adminRouter.get('/dashboard', async (_req, res, next) => {
  try {
    return sendSuccess(res, await getAdminDashboard());
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/customers', async (_req, res, next) => {
  try {
    const customers = await prisma.user.findMany({
      where: { role: 'CUSTOMER' },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { bookings: true } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    return sendSuccess(res, customers);
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/customers/:id/status', async (req: AuthenticatedRequest, res, next) => {
  try {
    const status = parseStatus(req.body?.status, USER_STATUSES);
    const customer = await prisma.$transaction(async (tx) => {
      const customer = await tx.user.update({
        where: { id: String(req.params.id), role: 'CUSTOMER' },
        data: { status },
        select: { id: true, fullName: true, email: true, status: true },
      });
      await tx.auditLog.create({
        data: {
          userId: req.currentUser!.id,
          action: 'CUSTOMER_STATUS_UPDATED',
          entityType: 'User',
          entityId: customer.id,
          metadata: JSON.stringify({ status }),
        },
      });
      return customer;
    });
    return sendSuccess(res, customer, 200, undefined, 'Customer status updated.');
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/maintenance', async (_req, res, next) => {
  try {
    return sendSuccess(res, await listMaintenance());
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/maintenance',
  validateBody(maintenanceSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const record = await createMaintenance(req.body, req.currentUser!.id);
      return sendSuccess(res, record, 201, undefined, 'Maintenance record created.');
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch('/maintenance/:id/status', async (req: AuthenticatedRequest, res, next) => {
  try {
    const status = parseStatus(req.body?.status, MAINTENANCE_STATUSES);
    const record = await updateMaintenanceStatus(
      String(req.params.id),
      status,
      req.currentUser!.id,
    );
    return sendSuccess(res, record, 200, undefined, 'Maintenance status updated.');
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/reports', async (_req, res, next) => {
  try {
    await expireStalePendingBookings();
    // Infer each groupBy selection before the queries enter the transaction tuple.
    const bookingsByStatusQuery = prisma.booking.groupBy({
      by: ['bookingStatus'],
      orderBy: { bookingStatus: 'asc' },
      _count: { id: true },
      _sum: { totalAmount: true },
    });
    const paymentsByMethodQuery = prisma.payment.groupBy({
      by: ['method', 'status'],
      orderBy: [{ method: 'asc' }, { status: 'asc' }],
      _count: { id: true },
      _sum: { amount: true },
    });
    const topVehiclesQuery = prisma.booking.groupBy({
      by: ['vehicleId'],
      _count: { id: true },
      _sum: { totalAmount: true },
      orderBy: [{ _count: { id: 'desc' } }, { vehicleId: 'asc' }],
      take: 5,
    });
    const [bookingsByStatus, paymentsByMethod, topVehicles] = await prisma.$transaction([
      bookingsByStatusQuery,
      paymentsByMethodQuery,
      topVehiclesQuery,
    ]);

    const vehicleIds = topVehicles.map((t) => t.vehicleId);
    const vehicleLookup = await prisma.vehicle.findMany({
      where: { id: { in: vehicleIds } },
      select: { id: true, brand: true, model: true, registrationNumber: true },
    });
    const vMap = new Map(vehicleLookup.map((v) => [v.id, v]));

    return sendSuccess(res, {
      bookingsByStatus: bookingsByStatus.map((row) => ({
        status: row.bookingStatus,
        count: row._count.id,
        totalAmount: row._sum.totalAmount || 0,
      })),
      paymentsByMethod: paymentsByMethod.map((row) => ({
        method: row.method,
        status: row.status,
        count: row._count.id,
        amount: row._sum.amount || 0,
      })),
      topVehicles: topVehicles.map((row) => ({
        vehicleId: row.vehicleId,
        vehicle: vMap.get(row.vehicleId) || null,
        bookingCount: row._count.id,
        revenue: row._sum.totalAmount || 0,
      })),
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/audit-logs', async (req, res, next) => {
  try {
    const rawLimit = req.query.limit;
    if (
      rawLimit !== undefined &&
      (typeof rawLimit !== 'string' ||
        !/^-?\d+$/.test(rawLimit) ||
        !Number.isSafeInteger(Number(rawLimit)))
    ) {
      throw new AppError(400, 'INVALID_LIMIT', 'Audit log limit must be a whole number.');
    }
    const limit = Math.min(100, Math.max(1, Number(rawLimit ?? 50)));
    const logs = await prisma.auditLog.findMany({
      take: limit,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: {
        user: { select: { id: true, fullName: true, email: true, role: true } },
      },
    });
    return sendSuccess(
      res,
      logs.map((log) => ({ ...log, metadata: decodeMetadata(log.metadata) })),
    );
  } catch (err) {
    next(err);
  }
});
