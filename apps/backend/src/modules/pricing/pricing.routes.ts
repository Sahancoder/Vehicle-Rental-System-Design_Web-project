import { Router } from 'express';
import { pricingQuoteSchema } from '@drivego/shared';
import { prisma } from '../../database/prisma.js';
import { validateBody } from '../../middleware/errorHandler.js';
import { AppError, sendSuccess } from '../../utils/errors.js';
import { validateRentalDateRange } from '../availability/availability.service.js';
import { invokeSoapCalculateRentalCost, invokeSoapGetPricingPolicy } from './soapClient.js';

export const pricingRouter = Router();

/**
 * Authoritative pricing quote: fetches vehicle dailyRate & deposit from database
 * (never trusts client-submitted prices) and invokes the independent SOAP service.
 */
export async function computeAuthoritativeQuote(input: {
  vehicleId: string;
  pickupDate: string;
  returnDate: string;
  promoCode?: string;
  includeSoapTrace?: boolean;
}) {
  const { pickupDate, returnDate, rentalDays } = validateRentalDateRange(
    input.pickupDate,
    input.returnDate,
  );

  // "summer10 " and "SUMMER10" must behave the same.
  const promoCode = input.promoCode?.trim().toUpperCase() || undefined;

  const vehicle = await prisma.vehicle.findUnique({
    where: { id: input.vehicleId },
    include: { category: true },
  });

  if (!vehicle) {
    throw new AppError(404, 'VEHICLE_NOT_FOUND', 'Vehicle not found.');
  }

  // Deactivated vehicles (soft-deleted by the vehicles module) cannot be quoted.
  // Keep only the check that matches your Prisma schema, then drop the `as any` cast.
  if ((vehicle as any).status === 'INACTIVE' || (vehicle as any).isActive === false) {
    throw new AppError(409, 'VEHICLE_UNAVAILABLE', 'This vehicle is not available for rental.');
  }

  const soapResult = await invokeSoapCalculateRentalCost({
    dailyRate: vehicle.dailyRate,
    rentalDays,
    baseDeposit: vehicle.securityDeposit,
    categoryName: vehicle.category.name,
    promoCode,
  });

  // The SOAP service must agree with our own validated rental duration.
  if (soapResult.rentalDays !== rentalDays) {
    throw new AppError(
      502,
      'SOAP_BAD_RESPONSE',
      'Pricing service returned an unexpected rental duration.',
    );
  }

  return {
    vehicleId: vehicle.id,
    vehicleLabel: `${vehicle.brand} ${vehicle.model} (${vehicle.year})`,
    pickupDate: pickupDate.toISOString(),
    returnDate: returnDate.toISOString(),
    rentalDays: soapResult.rentalDays,
    dailyRate: soapResult.dailyRate,
    rentalCharge: soapResult.rentalCharge,
    serviceFee: soapResult.serviceFee,
    discount: soapResult.discount,
    discountReason: soapResult.discountReason,
    deposit: soapResult.securityDeposit,
    totalAmount: soapResult.totalAmount,
    currency: soapResult.currency,
    source: 'SOAP_SERVICE' as const,
    soapOperation: 'CalculateRentalCost',
    soapEndpoint: soapResult.soapEndpoint,
    soapDurationMs: soapResult.soapDurationMs,
    ...(input.includeSoapTrace
      ? {
          soapRequestXml: soapResult.soapRequestXml,
          soapResponseXml: soapResult.soapResponseXml,
        }
      : {}),
  };
}

pricingRouter.post('/quote', validateBody(pricingQuoteSchema), async (req, res, next) => {
  try {
    const quote = await computeAuthoritativeQuote(req.body);
    return sendSuccess(res, quote);
  } catch (err) {
    next(err);
  }
});

pricingRouter.get('/policy', async (_req, res, next) => {
  try {
    const result = await invokeSoapGetPricingPolicy();
    return sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
});