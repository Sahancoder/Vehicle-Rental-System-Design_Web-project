import soap from 'soap';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/errors.js';

export interface SoapRentalCostResult {
  dailyRate: number;
  rentalDays: number;
  rentalCharge: number;
  serviceFee: number;
  subtotal: number;
  discount: number;
  discountReason: string;
  securityDeposit: number;
  totalAmount: number;
  currency: string;
  soapDurationMs: number;
  soapRequestXml: string;
  soapResponseXml: string;
  soapEndpoint: string;
}

function getSoapWsdlUrl(): string {
  return process.env.SOAP_WSDL_URL || env.SOAP_WSDL_URL;
}

function getSoapEndpointUrl(): string {
  return process.env.SOAP_SERVICE_URL || env.SOAP_SERVICE_URL;
}

async function createClientWithTimeout(): Promise<soap.Client> {
  const wsdlUrl = getSoapWsdlUrl();
  const timeoutMs = Number(process.env.SOAP_TIMEOUT_MS || env.SOAP_TIMEOUT_MS || 5000);

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(
        new AppError(
          503,
          'SOAP_TIMEOUT',
          'The rental pricing SOAP service timed out while loading WSDL.',
        ),
      );
    }, timeoutMs);

    soap
      .createClientAsync(wsdlUrl, {
        endpoint: getSoapEndpointUrl(),
        wsdl_options: { timeout: timeoutMs },
      })
      .then((client) => {
        clearTimeout(timer);
        resolve(client);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(
          new AppError(
            503,
            'SOAP_UNAVAILABLE',
            `Rental pricing SOAP service is currently unavailable: ${err?.message || 'Connection refused'}`,
          ),
        );
      });
  });
}

export async function invokeSoapCalculateRentalCost(input: {
  dailyRate: number;
  rentalDays: number;
  baseDeposit?: number;
  categoryName?: string;
  promoCode?: string;
}): Promise<SoapRentalCostResult> {
  const start = Date.now();
  const client = await createClientWithTimeout();

  try {
    const [result] = await client.CalculateRentalCostAsync({
      dailyRate: input.dailyRate,
      rentalDays: input.rentalDays,
      baseDeposit: input.baseDeposit ?? 0,
      categoryName: input.categoryName ?? '',
      promoCode: input.promoCode ?? '',
    });

    const soapDurationMs = Date.now() - start;

    return {
      dailyRate: Number(result.dailyRate),
      rentalDays: Number(result.rentalDays),
      rentalCharge: Number(result.rentalCharge),
      serviceFee: Number(result.serviceFee),
      subtotal: Number(result.subtotal),
      discount: Number(result.discount),
      discountReason: String(result.discountReason || 'No discount applicable'),
      securityDeposit: Number(result.securityDeposit),
      totalAmount: Number(result.totalAmount),
      currency: String(result.currency || 'LKR'),
      soapDurationMs,
      soapRequestXml: client.lastRequest || '',
      soapResponseXml: client.lastResponse || '',
      soapEndpoint: getSoapEndpointUrl(),
    };
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    const faultText =
      err?.root?.Envelope?.Body?.Fault?.Reason?.Text ||
      err?.root?.Envelope?.Body?.Fault?.faultstring ||
      err?.message ||
      'SOAP invocation failed';

    if (String(faultText).toLowerCase().includes('invalid')) {
      throw new AppError(400, 'SOAP_CLIENT_FAULT', String(faultText));
    }

    throw new AppError(503, 'SOAP_INVOCATION_ERROR', `SOAP pricing error: ${faultText}`);
  }
}

export async function invokeSoapGetPricingPolicy() {
  const start = Date.now();
  const client = await createClientWithTimeout();
  const [result] = await client.GetPricingPolicyAsync({});
  return {
    policy: {
      currency: String(result.currency),
      serviceFeeRate: Number(result.serviceFeeRate),
      weeklyDiscountRate: Number(result.weeklyDiscountRate),
      longTermDiscountRate: Number(result.longTermDiscountRate),
      defaultDepositPercent: Number(result.defaultDepositPercent),
      supportedPromoCodes: String(result.supportedPromoCodes),
      policyVersion: String(result.policyVersion),
    },
    soapDurationMs: Date.now() - start,
    soapRequestXml: client.lastRequest || '',
    soapResponseXml: client.lastResponse || '',
    soapEndpoint: getSoapEndpointUrl(),
    wsdlUrl: getSoapWsdlUrl(),
  };
}
