import { Router } from 'express';
import { maintenanceSchema, parseUtcDate } from '@drivego/shared';
import { prisma } from '../../database/prisma.js';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/errorHandler.js';
import { AppError, sendSuccess } from '../../utils/errors.js';
import { writeAuditLog } from '../../utils/audit.js';
import { expireStalePendingBookings } from '../availability/availability.service.js';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('ADMIN'));

adminRouter.get('/dashboard', async (_req, res, next) => {
  try {
    await expireStalePendingBookings();

    const [
      totalVehicles,
      activeVehicles,
      maintenanceVehicles,
      currentlyRentedBookings,
      totalCustomers,
      pendingBookings,
      confirmedBookings,
      completedBookings,
      paidPayments,
      allBookings,
      categories,
      recentReservations,
    ] = await Promise.all([
      prisma.vehicle.count(),
      prisma.vehicle.count({ where: { status: 'ACTIVE' } }),
      prisma.vehicle.count({ where: { status: 'MAINTENANCE' } }),
      prisma.booking.findMany({
        where: { bookingStatus: 'ACTIVE' },
        select: { vehicleId: true },
        distinct: ['vehicleId'],
      }),
      prisma.user.count({ where: { role: 'CUSTOMER' } }),
      prisma.booking.count({ where: { bookingStatus: 'PENDING_PAYMENT' } }),
      prisma.booking.count({ where: { bookingStatus: 'CONFIRMED' } }),
      prisma.booking.count({ where: { bookingStatus: 'COMPLETED' } }),
      prisma.payment.aggregate({
        where: { status: 'PAID' },
        _sum: { amount: true },
      }),
      prisma.booking.findMany({
        select: { createdAt: true, totalAmount: true, paymentStatus: true },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.vehicleCategory.findMany({
        include: { _count: { select: { vehicles: true } } },
        orderBy: { name: 'asc' },
      }),
      prisma.booking.findMany({
        take: 8,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: { select: { id: true, fullName: true, email: true, phone: true } },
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
      }),
    ]);

    // Aggregate monthly trends from actual DB bookings
    const monthlyMap = new Map<string, { month: string; bookings: number; revenue: number }>();
    for (const b of allBookings) {
      const key = b.createdAt.toISOString().slice(0, 7); // YYYY-MM
      const entry = monthlyMap.get(key) || { month: key, bookings: 0, revenue: 0 };
      entry.bookings += 1;
      if (b.paymentStatus === 'PAID') {
        entry.revenue += Math.round(b.totalAmount / 100);
      }
      monthlyMap.set(key, entry);
    }

    const monthlyTrends = Array.from(monthlyMap.values()).slice(-6);

    const categoryDistribution = categories.map((c) => ({
      category: c.name,
      count: c._count.vehicles,
    }));

    return sendSuccess(res, {
      stats: {
        totalVehicles,
        activeVehicles,
        currentlyRentedVehicles: currentlyRentedBookings.length,
        maintenanceVehicles,
        totalCustomers,
        pendingBookings,
        confirmedBookings,
        completedBookings,
        simulatedRevenue: paidPayments._sum.amount || 0,
      },
      monthlyTrends,
      categoryDistribution,
      recentReservations,
    });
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
      orderBy: { createdAt: 'desc' },
    });
    return sendSuccess(res, customers);
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/customers/:id/status', async (req: AuthenticatedRequest, res, next) => {
  try {
    const status = String(req.body.status || '').toUpperCase();
    if (!['ACTIVE', 'SUSPENDED'].includes(status)) {
      throw new AppError(400, 'INVALID_STATUS', 'Status must be ACTIVE or SUSPENDED.');
    }
    const customer = await prisma.user.update({
      where: { id: String(req.params.id) },
      data: { status },
      select: { id: true, fullName: true, email: true, status: true },
    });
    await writeAuditLog({
      userId: req.currentUser!.id,
      action: 'CUSTOMER_STATUS_UPDATED',
      entityType: 'User',
      entityId: customer.id,
      metadata: { status },
    });
    return sendSuccess(res, customer, 200, undefined, 'Customer status updated.');
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/maintenance', async (_req, res, next) => {
  try {
    const records = await prisma.maintenance.findMany({
      include: {
        vehicle: { select: { id: true, brand: true, model: true, registrationNumber: true } },
      },
      orderBy: { startDate: 'desc' },
    });
    return sendSuccess(res, records);
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/maintenance',
  validateBody(maintenanceSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const startDate = parseUtcDate(req.body.startDate);
      const endDate = parseUtcDate(req.body.endDate);
      if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || startDate >= endDate) {
        throw new AppError(400, 'INVALID_DATES', 'Maintenance start date must be before end date.');
      }

      const record = await prisma.maintenance.create({
        data: {
          vehicleId: req.body.vehicleId,
          startDate,
          endDate,
          reason: req.body.reason,
          status: req.body.status || 'SCHEDULED',
        },
        include: {
          vehicle: { select: { id: true, brand: true, model: true, registrationNumber: true } },
        },
      });

      if (record.status === 'IN_PROGRESS') {
        await prisma.vehicle.update({
          where: { id: req.body.vehicleId },
          data: { status: 'MAINTENANCE' },
        });
      }

      await writeAuditLog({
        userId: req.currentUser!.id,
        action: 'MAINTENANCE_CREATED',
        entityType: 'Maintenance',
        entityId: record.id,
        metadata: { vehicleId: record.vehicleId, status: record.status },
      });

      return sendSuccess(res, record, 201, undefined, 'Maintenance record created.');
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch('/maintenance/:id/status', async (req: AuthenticatedRequest, res, next) => {
  try {
    const status = String(req.body.status || '').toUpperCase();
    if (!['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'].includes(status)) {
      throw new AppError(400, 'INVALID_STATUS', 'Invalid maintenance status.');
    }
    const record = await prisma.maintenance.update({
      where: { id: String(req.params.id) },
      data: { status },
      include: { vehicle: true },
    });

    if (status === 'IN_PROGRESS') {
      await prisma.vehicle.update({
        where: { id: record.vehicleId },
        data: { status: 'MAINTENANCE' },
      });
    } else if (status === 'COMPLETED' || status === 'CANCELLED') {
      const otherInProgress = await prisma.maintenance.count({
        where: { vehicleId: record.vehicleId, status: 'IN_PROGRESS' },
      });
      if (otherInProgress === 0 && record.vehicle.status === 'MAINTENANCE') {
        await prisma.vehicle.update({
          where: { id: record.vehicleId },
          data: { status: 'ACTIVE' },
        });
      }
    }

    await writeAuditLog({
      userId: req.currentUser!.id,
      action: 'MAINTENANCE_STATUS_UPDATED',
      entityType: 'Maintenance',
      entityId: record.id,
      metadata: { status },
    });

    return sendSuccess(res, record, 200, undefined, 'Maintenance status updated.');
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/reports', async (_req, res, next) => {
  try {
    const [bookingsByStatus, paymentsByMethod, topVehicles] = await Promise.all([
      prisma.booking.groupBy({
        by: ['bookingStatus'],
        _count: { id: true },
        _sum: { totalAmount: true },
      }),
      prisma.payment.groupBy({
        by: ['method', 'status'],
        _count: { id: true },
        _sum: { amount: true },
      }),
      prisma.booking.groupBy({
        by: ['vehicleId'],
        _count: { id: true },
        _sum: { totalAmount: true },
        orderBy: { _count: { id: 'desc' } },
        take: 5,
      }),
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
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 50)));
    const logs = await prisma.auditLog.findMany({
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, fullName: true, email: true, role: true } },
      },
    });
    return sendSuccess(
      res,
      logs.map((l) => ({
        ...l,
        metadata: l.metadata ? JSON.parse(l.metadata) : null,
      })),
    );
  } catch (err) {
    next(err);
  }
});
