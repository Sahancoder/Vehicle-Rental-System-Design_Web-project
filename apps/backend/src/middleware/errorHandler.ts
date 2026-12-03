import type { NextFunction, Request, Response } from 'express';
import { ZodError, type ZodTypeAny } from 'zod';
import { AppError, sendError } from '../utils/errors.js';

export function validateBody<T extends ZodTypeAny>(schema: T) {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        return next(
          new AppError(422, 'VALIDATION_ERROR', 'Request validation failed.', err.flatten().fieldErrors),
        );
      }
      next(err);
    }
  };
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.code, err.message, err.details);
  }

  if (err instanceof ZodError) {
    return sendError(
      res,
      422,
      'VALIDATION_ERROR',
      'Request validation failed.',
      err.flatten().fieldErrors,
    );
  }

  // Prisma unique constraint error
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const prismaCode = (err as { code?: string }).code;
    if (prismaCode === 'P2002') {
      return sendError(res, 409, 'CONFLICT', 'A record with this unique value already exists.');
    }
    if (prismaCode === 'P2025') {
      return sendError(res, 404, 'NOT_FOUND', 'The requested resource was not found.');
    }
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('[Unhandled Error]', err);
  }

  return sendError(
    res,
    500,
    'INTERNAL_SERVER_ERROR',
    'An unexpected server error occurred. Please try again later.',
  );
}
