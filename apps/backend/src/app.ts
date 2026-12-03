import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import session from 'express-session';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env.js';
import { openApiSpec } from './config/swagger.js';
import { PrismaSessionStore } from './database/sessionStore.js';
import { csrfProtection } from './middleware/auth.js';
import { errorHandler } from './middleware/errorHandler.js';
import { sendError } from './utils/errors.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { categoriesRouter, vehiclesRouter } from './modules/vehicles/vehicles.routes.js';
import { searchRouter } from './modules/search/search.routes.js';
import { availabilityRouter } from './modules/availability/availability.routes.js';
import { pricingRouter } from './modules/pricing/pricing.routes.js';
import { adminBookingsRouter, bookingsRouter } from './modules/bookings/bookings.routes.js';
import { adminPaymentsRouter, paymentsRouter } from './modules/payments/payments.routes.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { customerRouter } from './modules/customer/customer.routes.js';
import { healthRouter } from './modules/health/health.routes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use(
    cors({
      origin: env.FRONTEND_URL,
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use(cookieParser());

  const sessionStore = new PrismaSessionStore(env.SESSION_MAX_AGE_MS);
  app.use(
    session({
      name: 'drivego.sid',
      secret: env.SESSION_SECRET,
      store: sessionStore,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: env.NODE_ENV === 'production',
        maxAge: env.SESSION_MAX_AGE_MS,
      },
    }),
  );

  // Swagger API Docs
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));
  app.get('/api/docs.json', (_req, res) => res.json(openApiSpec));

  // CSRF protection on state-changing authenticated API v1 routes
  app.use('/api/v1', csrfProtection);

  // Mount versioned REST API v1 routes
  app.use('/api/v1/health', healthRouter);
  app.use('/api/v1/auth', authRouter);
  // IMPORTANT: /vehicles/search registered BEFORE /vehicles/:id
  app.use('/api/v1/vehicles', searchRouter);
  app.use('/api/v1/vehicles', vehiclesRouter);
  app.use('/api/v1/categories', categoriesRouter);
  app.use('/api/v1/availability', availabilityRouter);
  app.use('/api/v1/pricing', pricingRouter);
  app.use('/api/v1/bookings', bookingsRouter);
  app.use('/api/v1/payments', paymentsRouter);
  app.use('/api/v1/customer', customerRouter);
  app.use('/api/v1/admin/bookings', adminBookingsRouter);
  app.use('/api/v1/admin/payments', adminPaymentsRouter);
  app.use('/api/v1/admin', adminRouter);

  // Convenience root health alias
  app.use('/health', healthRouter);

  // 404 fallback
  app.use((_req, res) => {
    return sendError(res, 404, 'ROUTE_NOT_FOUND', 'The requested API endpoint does not exist.');
  });

  app.use(errorHandler);

  return app;
}
