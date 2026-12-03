import { Router } from 'express';
import { categorySchema, vehicleSchema } from '@drivego/shared';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/errorHandler.js';
import { sendSuccess } from '../../utils/errors.js';
import {
  createCategory,
  createVehicle,
  deleteCategory,
  deleteOrDeactivateVehicle,
  getVehicleById,
  listCategories,
  listVehicles,
  updateCategory,
  updateVehicle,
} from './vehicles.service.js';

export const vehiclesRouter = Router();
export const categoriesRouter = Router();

vehiclesRouter.get('/', async (req, res, next) => {
  try {
    const result = await listVehicles({
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 12,
      status: req.query.status ? String(req.query.status) : undefined,
      categoryId: req.query.categoryId ? String(req.query.categoryId) : undefined,
    });
    return sendSuccess(res, result.items, 200, result.meta);
  } catch (err) {
    next(err);
  }
});

vehiclesRouter.get('/:id', async (req, res, next) => {
  try {
    const vehicle = await getVehicleById(req.params.id);
    return sendSuccess(res, vehicle);
  } catch (err) {
    next(err);
  }
});

vehiclesRouter.post(
  '/',
  requireAuth,
  requireRole('ADMIN'),
  validateBody(vehicleSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const vehicle = await createVehicle(req.body, req.currentUser!.id);
      return sendSuccess(res, vehicle, 201, undefined, 'Vehicle created successfully.');
    } catch (err) {
      next(err);
    }
  },
);

vehiclesRouter.put(
  '/:id',
  requireAuth,
  requireRole('ADMIN'),
  validateBody(vehicleSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const vehicle = await updateVehicle(String(req.params.id), req.body, req.currentUser!.id);
      return sendSuccess(res, vehicle, 200, undefined, 'Vehicle updated successfully.');
    } catch (err) {
      next(err);
    }
  },
);

vehiclesRouter.delete(
  '/:id',
  requireAuth,
  requireRole('ADMIN'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const result = await deleteOrDeactivateVehicle(String(req.params.id), req.currentUser!.id);
      if (result.mode === 'DELETED') {
        return res.status(204).send();
      }
      return sendSuccess(
        res,
        result,
        200,
        undefined,
        'Vehicle has historical bookings and was safely deactivated.',
      );
    } catch (err) {
      next(err);
    }
  },
);

categoriesRouter.get('/', async (_req, res, next) => {
  try {
    const categories = await listCategories();
    return sendSuccess(res, categories);
  } catch (err) {
    next(err);
  }
});

categoriesRouter.post(
  '/',
  requireAuth,
  requireRole('ADMIN'),
  validateBody(categorySchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const category = await createCategory(req.body, req.currentUser!.id);
      return sendSuccess(res, category, 201, undefined, 'Category created successfully.');
    } catch (err) {
      next(err);
    }
  },
);

categoriesRouter.put(
  '/:id',
  requireAuth,
  requireRole('ADMIN'),
  validateBody(categorySchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const category = await updateCategory(String(req.params.id), req.body, req.currentUser!.id);
      return sendSuccess(res, category, 200, undefined, 'Category updated successfully.');
    } catch (err) {
      next(err);
    }
  },
);

categoriesRouter.delete(
  '/:id',
  requireAuth,
  requireRole('ADMIN'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      await deleteCategory(String(req.params.id), req.currentUser!.id);
      return res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
);
