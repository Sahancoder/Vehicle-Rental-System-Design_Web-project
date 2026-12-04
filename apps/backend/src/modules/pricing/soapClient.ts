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

// node-soap async methods resolve to [result, rawResponse, soapHeader, rawRequest]
type SoapCallResult = [any, string, unknown, string];

function getSoapWsdlUrl(): string {
  return process.env.SOAP_WSDL_URL || env.SOAP_WSDL_URL;
}

function getSoapEndpointUrl(): string {
  return process.env.SOAP_SERVICE_URL || env.SOAP_SERVICE_URL;
}

function getTimeoutMs(): number {
  return Number(process.env.SOAP_TIMEOUT_MS || env.SOAP_TIMEOUT_MS || 5000);
}

const TIMEOUT_MESSAGE = 'The rental pricing service took too long to respond.';
const UNAVAILABLE_MESSAGE = 'Rental pricing service is currently unavailable.';

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new AppError(504, 'SOAP_TIMEOUT', TIMEOUT_MESSAGE)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

// Cached client so the WSDL is fetched once instead of on every request.
let clientPromise: Promise<soap.Client> | null = null;
let clientKey = '';

function getClient(): Promise<soap.Client> {
  const wsdlUrl = getSoapWsdlUrl();
  const endpoint = getSoapEndpointUrl();
  const timeoutMs = getTimeoutMs();
  const key = `${wsdlUrl}|${endpoint}`;

  if (!clientPromise || clientKey !== key) {
    clientKey = key;
    const created = withTimeout(
      soap.createClientAsync(wsdlUrl, {
        endpoint,
        wsdl_options: { timeout: timeoutMs },
      }),
      timeoutMs,
    ).catch((err: any) => {
      clientPromise = null; // allow a retry on the next request
      if (err instanceof AppError) throw err;
      console.warn('[soapClient] WSDL load failed:', err?.message);
      throw new AppError(503, 'SOAP_UNAVAILABLE', UNAVAILABLE_MESSAGE);
    });
    clientPromise = created;
  }
  return clientPromise;
}

function mapSoapError(err: any): AppError {
  if (err instanceof AppError) return err;

  const fault = err?.root?.Envelope?.Body?.Fault;
  if (fault) {
    const code = String(fault.faultcode ?? fault.Code?.Value ?? '');
    const text = String(fault.faultstring ?? fault.Reason?.Text ?? 'SOAP fault');
    if (/client|sender/i.test(code)) {
      return new AppError(400, 'SOAP_CLIENT_FAULT', text);
    }
    console.warn('[soapClient] server fault:', text);
    return new AppError(502, 'SOAP_SERVER_FAULT', 'Pricing service failed to process the request.');
  }

  if (['ECONNREFUSED', 'ENOTFOUND', 'ECONNRESET'].includes(err?.code)) {
    clientPromise = null;
    return new AppError(503, 'SOAP_UNAVAILABLE', UNAVAILABLE_MESSAGE);
  }
  if (['ECONNABORTED', 'ETIMEDOUT'].includes(err?.code)) {
    return new AppError(504, 'SOAP_TIMEOUT', TIMEOUT_MESSAGE);
  }

  console.warn('[soapClient] invocation error:', err?.message);
  return new AppError(502, 'SOAP_INVOCATION_ERROR', 'Pricing service error.');
}

function num(value: unknown, field: string): number {
  const n = Number(value);
  if (value === undefined || value === null || !Number.isFinite(n)) {
    throw new AppError(502, 'SOAP_BAD_RESPONSE', `Pricing service returned an invalid ${field}.`);
  }
  return n;
}

export async function invokeSoapCalculateRentalCost(input: {
  dailyRate: number;
  rentalDays: number;
  baseDeposit?: number;
  categoryName?: string;
  promoCode?: string;
}): Promise<SoapRentalCostResult> {
  const start = Date.now();
  const client = await getClient();
  const ms = getTimeoutMs();

  try {
    const [result, rawResponse, , rawRequest] = await withTimeout<SoapCallResult>(
      (client as any).CalculateRentalCostAsync(
        {
          dailyRate: input.dailyRate,
          rentalDays: input.rentalDays,
          baseDeposit: input.baseDeposit ?? 0,
          categoryName: input.categoryName ?? '',
          promoCode: input.promoCode ?? '',
        },
        { timeout: ms },
      ),
      ms,
    );

    return {
      dailyRate: num(result?.dailyRate, 'dailyRate'),
      rentalDays: num(result?.rentalDays, 'rentalDays'),
      rentalCharge: num(result?.rentalCharge, 'rentalCharge'),
      serviceFee: num(result?.serviceFee, 'serviceFee'),
      subtotal: num(result?.subtotal, 'subtotal'),
      discount: num(result?.discount, 'discount'),
      discountReason: String(result?.discountReason || 'No discount applicable'),
      securityDeposit: num(result?.securityDeposit, 'securityDeposit'),
      totalAmount: num(result?.totalAmount, 'totalAmount'),
      currency: String(result?.currency || 'LKR'),
      soapDurationMs: Date.now() - start,
      soapRequestXml: String(rawRequest ?? ''),
      soapResponseXml: String(rawResponse ?? ''),
      soapEndpoint: getSoapEndpointUrl(),
    };
  } catch (err) {
    throw mapSoapError(err);
  }
}

export async function invokeSoapGetPricingPolicy() {
  const start = Date.now();
  const client = await getClient();
  const ms = getTimeoutMs();

  try {
    const [result, rawResponse, , rawRequest] = await withTimeout<SoapCallResult>(
      (client as any).GetPricingPolicyAsync({}, { timeout: ms }),
      ms,
    );

    return {
      policy: {
        currency: String(result?.currency ?? 'LKR'),
        serviceFeeRate: num(result?.serviceFeeRate, 'serviceFeeRate'),
        weeklyDiscountRate: num(result?.weeklyDiscountRate, 'weeklyDiscountRate'),
        longTermDiscountRate: num(result?.longTermDiscountRate, 'longTermDiscountRate'),
        defaultDepositPercent: num(result?.defaultDepositPercent, 'defaultDepositPercent'),
        supportedPromoCodes: String(result?.supportedPromoCodes ?? ''),
        policyVersion: String(result?.policyVersion ?? ''),
      },
      soapDurationMs: Date.now() - start,
      soapRequestXml: String(rawRequest ?? ''),
      soapResponseXml: String(rawResponse ?? ''),
      soapEndpoint: getSoapEndpointUrl(),
      wsdlUrl: getSoapWsdlUrl(),
    };
  } catch (err) {
    throw mapSoapError(err);
  }
}