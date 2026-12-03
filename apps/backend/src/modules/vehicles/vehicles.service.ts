import { prisma } from '../../database/prisma.js';
import { AppError } from '../../utils/errors.js';
import { writeAuditLog } from '../../utils/audit.js';

export async function listVehicles(params: {
  page?: number;
  limit?: number;
  status?: string;
  categoryId?: string;
}) {
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(50, Math.max(1, params.limit || 12));
  const skip = (page - 1) * limit;

  const where: Record<string, unknown> = {};
  if (params.status) where.status = params.status;
  if (params.categoryId) where.categoryId = params.categoryId;

  const [items, total] = await Promise.all([
    prisma.vehicle.findMany({
      where,
      include: {
        category: true,
        images: { orderBy: { displayOrder: 'asc' } },
      },
      orderBy: [{ status: 'asc' }, { brand: 'asc' }, { model: 'asc' }],
      skip,
      take: limit,
    }),
    prisma.vehicle.count({ where }),
  ]);

  return {
    items,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getVehicleById(id: string) {
  const vehicle = await prisma.vehicle.findUnique({
    where: { id },
    include: {
      category: true,
      images: { orderBy: { displayOrder: 'asc' } },
      maintenances: {
        where: { status: { in: ['SCHEDULED', 'IN_PROGRESS'] } },
        orderBy: { startDate: 'asc' },
      },
    },
  });

  if (!vehicle) {
    throw new AppError(404, 'VEHICLE_NOT_FOUND', 'Vehicle not found.');
  }

  return vehicle;
}

export async function createVehicle(input: any, actorId: string) {
  const category = await prisma.vehicleCategory.findUnique({ where: { id: input.categoryId } });
  if (!category) {
    throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Selected vehicle category does not exist.');
  }

  const vehicle = await prisma.vehicle.create({
    data: {
      categoryId: input.categoryId,
      registrationNumber: input.registrationNumber.toUpperCase(),
      brand: input.brand,
      model: input.model,
      year: input.year,
      description: input.description,
      transmission: input.transmission,
      fuelType: input.fuelType,
      seatingCapacity: input.seatingCapacity,
      dailyRate: input.dailyRate,
      securityDeposit: input.securityDeposit,
      imageUrl: input.imageUrl,
      status: input.status || 'ACTIVE',
    },
    include: { category: true },
  });

  await writeAuditLog({
    userId: actorId,
    action: 'VEHICLE_CREATED',
    entityType: 'Vehicle',
    entityId: vehicle.id,
    metadata: { registrationNumber: vehicle.registrationNumber },
  });

  return vehicle;
}

export async function updateVehicle(id: string, input: any, actorId: string) {
  const existing = await prisma.vehicle.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'VEHICLE_NOT_FOUND', 'Vehicle not found.');
  }

  const vehicle = await prisma.vehicle.update({
    where: { id },
    data: {
      categoryId: input.categoryId,
      registrationNumber: input.registrationNumber.toUpperCase(),
      brand: input.brand,
      model: input.model,
      year: input.year,
      description: input.description,
      transmission: input.transmission,
      fuelType: input.fuelType,
      seatingCapacity: input.seatingCapacity,
      dailyRate: input.dailyRate,
      securityDeposit: input.securityDeposit,
      imageUrl: input.imageUrl,
      status: input.status,
    },
    include: { category: true },
  });

  await writeAuditLog({
    userId: actorId,
    action: 'VEHICLE_UPDATED',
    entityType: 'Vehicle',
    entityId: vehicle.id,
    metadata: { registrationNumber: vehicle.registrationNumber, status: vehicle.status },
  });

  return vehicle;
}

export async function deleteOrDeactivateVehicle(id: string, actorId: string) {
  const existing = await prisma.vehicle.findUnique({
    where: { id },
    include: { _count: { select: { bookings: true } } },
  });

  if (!existing) {
    throw new AppError(404, 'VEHICLE_NOT_FOUND', 'Vehicle not found.');
  }

  if (existing._count.bookings > 0) {
    // Safe soft-deactivation when referenced by historical bookings
    const deactivated = await prisma.vehicle.update({
      where: { id },
      data: { status: 'INACTIVE' },
    });
    await writeAuditLog({
      userId: actorId,
      action: 'VEHICLE_DEACTIVATED',
      entityType: 'Vehicle',
      entityId: id,
      metadata: { reason: 'Referenced by existing bookings', registrationNumber: existing.registrationNumber },
    });
    return { mode: 'DEACTIVATED', vehicle: deactivated };
  }

  await prisma.vehicle.delete({ where: { id } });
  await writeAuditLog({
    userId: actorId,
    action: 'VEHICLE_DELETED',
    entityType: 'Vehicle',
    entityId: id,
    metadata: { registrationNumber: existing.registrationNumber },
  });
  return { mode: 'DELETED' };
}

export async function listCategories() {
  const categories = await prisma.vehicleCategory.findMany({
    include: { _count: { select: { vehicles: true } } },
    orderBy: { name: 'asc' },
  });
  return categories.map((c) => ({
    id: c.id,
    name: c.name,
    description: c.description,
    vehicleCount: c._count.vehicles,
  }));
}

export async function createCategory(input: { name: string; description: string }, actorId: string) {
  const category = await prisma.vehicleCategory.create({ data: input });
  await writeAuditLog({
    userId: actorId,
    action: 'CATEGORY_CREATED',
    entityType: 'VehicleCategory',
    entityId: category.id,
    metadata: { name: category.name },
  });
  return category;
}

export async function updateCategory(
  id: string,
  input: { name: string; description: string },
  actorId: string,
) {
  const category = await prisma.vehicleCategory.update({ where: { id }, data: input });
  await writeAuditLog({
    userId: actorId,
    action: 'CATEGORY_UPDATED',
    entityType: 'VehicleCategory',
    entityId: category.id,
  });
  return category;
}

export async function deleteCategory(id: string, actorId: string) {
  const existing = await prisma.vehicleCategory.findUnique({
    where: { id },
    include: { _count: { select: { vehicles: true } } },
  });
  if (!existing) {
    throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
  }
  if (existing._count.vehicles > 0) {
    throw new AppError(
      409,
      'CATEGORY_IN_USE',
      'Cannot delete category while vehicles are assigned to it.',
    );
  }
  await prisma.vehicleCategory.delete({ where: { id } });
  await writeAuditLog({
    userId: actorId,
    action: 'CATEGORY_DELETED',
    entityType: 'VehicleCategory',
    entityId: id,
  });
}
