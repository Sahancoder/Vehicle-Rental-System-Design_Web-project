import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  BACKEND_PORT: z.coerce.number().int().positive().default(5000),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  SOAP_SERVICE_URL: z.string().default('http://localhost:5001/soap/rental'),
  SOAP_WSDL_URL: z.string().default('http://localhost:5001/soap/rental?wsdl'),
  SOAP_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),
  SESSION_SECRET: z.string().min(16).default('drivego-local-dev-session-secret-key'),
  CSRF_SECRET: z.string().min(12).default('drivego-local-dev-csrf-secret'),
  SESSION_MAX_AGE_MS: z.coerce.number().int().positive().default(86400000),
  PENDING_BOOKING_EXPIRY_MINUTES: z.coerce.number().int().positive().default(30),
  DATABASE_URL: z.string().default('file:./dev.db'),
});

export const env = envSchema.parse(process.env);
