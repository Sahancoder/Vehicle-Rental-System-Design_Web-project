import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import soap from 'soap';
import {
  calculateDiscount,
  calculateRentalCost,
  calculateSecurityDeposit,
  getPricingPolicy,
} from './pricingEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function getWsdlPath(): string {
  return path.resolve(__dirname, '../wsdl/RentalPricingService.wsdl');
}

export function createSoapApp(endpointBaseUrl?: string) {
  const app = express();

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin: process.env.FRONTEND_URL || 'http://localhost:5173',
      credentials: false,
    }),
  );

  // XML security middleware: block oversized payloads and XXE / DOCTYPE declarations
  app.use('/soap/rental', express.text({ type: () => true, limit: '64kb' }));
  app.use('/soap/rental', (req, res, next) => {
    if (req.method !== 'POST') {
      return next();
    }
    const rawBody = typeof req.body === 'string' ? req.body : '';
    if (/<!DOCTYPE|<!ENTITY/i.test(rawBody)) {
      res
        .status(400)
        .type('text/xml')
        .send(
          `<?xml version="1.0" encoding="utf-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body><soap:Fault><faultcode>soap:Client</faultcode><faultstring>Unsafe XML declaration (DOCTYPE/ENTITY) rejected.</faultstring></soap:Fault></soap:Body></soap:Envelope>`,
        );
      return;
    }
    next();
  });

  app.get('/health', (_req, res) => {
    res.json({
      success: true,
      service: 'RentalPricingService',
      protocol: 'SOAP 1.1 / XML / WSDL',
      status: 'UP',
      wsdl: `${endpointBaseUrl || `http://localhost:${process.env.SOAP_PORT || 5001}`}/soap/rental?wsdl`,
      timestamp: new Date().toISOString(),
    });
  });

  let wsdlXml = fs.readFileSync(getWsdlPath(), 'utf8');
  if (endpointBaseUrl) {
    wsdlXml = wsdlXml.replace(
      'http://localhost:5001/soap/rental',
      `${endpointBaseUrl}/soap/rental`,
    );
  }

  const serviceDefinition = {
    RentalPricingService: {
      RentalPricingPort: {
        CalculateRentalCost(args: any) {
          return calculateRentalCost(args || {});
        },
        CalculateDiscount(args: any) {
          return calculateDiscount(args || {});
        },
        CalculateSecurityDeposit(args: any) {
          return calculateSecurityDeposit(args || {});
        },
        GetPricingPolicy() {
          return getPricingPolicy();
        },
      },
    },
  };

  soap.listen(app, '/soap/rental', serviceDefinition, wsdlXml);
  const server = http.createServer(app);

  return { app, server };
}
