import { Router } from 'express';
import { availabilityCheckSchema } from '@drivego/shared';
import { validateBody } from '../../middleware/errorHandler.js';
import { AppError, sendSuccess } from '../../utils/errors.js';
import {
  checkVehicleAvailability,
  listAvailableVehiclesForPeriod,
} from './availability.service.js';

export const availabilityRouter = Router();

availabilityRouter.get('/', async (req, res, next) => {
  try {
    const pickupDate = req.query.pickupDate ? String(req.query.pickupDate) : '';
    const returnDate = req.query.returnDate ? String(req.query.returnDate) : '';
    if (!pickupDate || !returnDate) {
      throw new AppError(
        400,
        'MISSING_DATES',
        'Both pickupDate and returnDate query parameters are required.',
      );
    }
    const result = await listAvailableVehiclesForPeriod(pickupDate, returnDate);
    return sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
});

availabilityRouter.post('/check', validateBody(availabilityCheckSchema), async (req, res, next) => {
  try {
    const result = await checkVehicleAvailability(req.body);
    return sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
});
