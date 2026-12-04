import { prisma } from '../../database/prisma.js';
import { expireStalePendingBookings } from '../availability/availability.service.js';

export function recentUtcMonths(now: Date) {
  return Array.from({ length: 6 }, (_, index) => {
    const monthOffset = now.getUTCMonth() - 5 + index;
    const start = new Date(Date.UTC(now.getUTCFullYear(), monthOffset, 1));
    const end = new Date(Date.UTC(now.getUTCFullYear(), monthOffset + 1, 1));
    return { month: start.toISOString().slice(0, 7), start, end };
  });
}

export async function getAdminDashboard() {
  await expireStalePendingBookings();
  const months = recentUtcMonths(new Date());
  const paidDemo = { status: 'PAID', isDemoPayment: true };

  const [
    vehiclesByStatus,
    currentlyRentedVehicles,
    totalCustomers,
    bookingsByStatus,
    paidPayments,
    categories,
    recentReservations,
    monthlyTrends,
  ] = await prisma.$transaction((tx) =>
    Promise.all([
      tx.vehicle.groupBy({ by: ['status'], _count: { _all: true } }),
      tx.vehicle.count({ where: { bookings: { some: { bookingStatus: 'ACTIVE' } } } }),
      tx.user.count({ where: { role: 'CUSTOMER' } }),
      tx.booking.groupBy({ by: ['bookingStatus'], _count: { _all: true } }),
      tx.payment.aggregate({ where: paidDemo, _sum: { amount: true } }),
      tx.vehicleCategory.findMany({
        select: { name: true, _count: { select: { vehicles: true } } },
        orderBy: { name: 'asc' },
      }),
      tx.booking.findMany({
        take: 8,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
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
      Promise.all(
        months.map(async ({ month, start, end }) => {
          const createdAt = { gte: start, lt: end };
          const [bookings, payments] = await Promise.all([
            tx.booking.count({ where: { createdAt } }),
            tx.payment.aggregate({ where: { ...paidDemo, createdAt }, _sum: { amount: true } }),
          ]);
          return { month, bookings, revenue: payments._sum.amount ?? 0 };
        }),
      ),
    ]),
  );

  const vehicleCounts = new Map(vehiclesByStatus.map((row) => [row.status, row._count._all]));
  const bookingCounts = new Map(
    bookingsByStatus.map((row) => [row.bookingStatus, row._count._all]),
  );

  return {
    stats: {
      totalVehicles: vehiclesByStatus.reduce((sum, row) => sum + row._count._all, 0),
      activeVehicles: vehicleCounts.get('ACTIVE') ?? 0,
      currentlyRentedVehicles,
      maintenanceVehicles: vehicleCounts.get('MAINTENANCE') ?? 0,
      totalCustomers,
      pendingBookings: bookingCounts.get('PENDING_PAYMENT') ?? 0,
      confirmedBookings: bookingCounts.get('CONFIRMED') ?? 0,
      completedBookings: bookingCounts.get('COMPLETED') ?? 0,
      simulatedRevenue: paidPayments._sum.amount ?? 0,
    },
    monthlyTrends,
    categoryDistribution: categories.map((row) => ({
      category: row.name,
      count: row._count.vehicles,
    })),
    recentReservations,
  };
}
