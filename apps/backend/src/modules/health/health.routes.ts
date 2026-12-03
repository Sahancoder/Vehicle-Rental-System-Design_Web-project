import { Router } from 'express';
import { env } from '../../config/env.js';
import { prisma } from '../../database/prisma.js';
import { sendSuccess } from '../../utils/errors.js';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  return sendSuccess(res, {
    service: 'DriveGo REST API',
    status: 'UP',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  });
});

healthRouter.get('/services', async (_req, res) => {
  let databaseStatus: 'UP' | 'DOWN' = 'DOWN';
  let soapStatus: 'UP' | 'DOWN' = 'DOWN';
  let soapLatencyMs: number | null = null;

  try {
    await prisma.$queryRaw`SELECT 1`;
    databaseStatus = 'UP';
  } catch {
    databaseStatus = 'DOWN';
  }

  const soapWsdlUrl = process.env.SOAP_WSDL_URL || env.SOAP_WSDL_URL;
  const soapStart = Date.now();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const resp = await fetch(soapWsdlUrl, { signal: controller.signal });
    clearTimeout(timer);
    if (resp.ok) {
      soapStatus = 'UP';
      soapLatencyMs = Date.now() - soapStart;
    }
  } catch {
    soapStatus = 'DOWN';
  }

  const overall = databaseStatus === 'UP' && soapStatus === 'UP' ? 'UP' : 'DEGRADED';

  return res.status(overall === 'UP' ? 200 : 503).json({
    success: overall === 'UP',
    data: {
      overall,
      services: {
        restApi: { status: 'UP', url: `http://localhost:${env.BACKEND_PORT}/api/v1` },
        database: { status: databaseStatus, engine: 'SQLite (Prisma)' },
        soapPricingService: {
          status: soapStatus,
          wsdlUrl: soapWsdlUrl,
          latencyMs: soapLatencyMs,
        },
      },
      timestamp: new Date().toISOString(),
    },
  });
});
