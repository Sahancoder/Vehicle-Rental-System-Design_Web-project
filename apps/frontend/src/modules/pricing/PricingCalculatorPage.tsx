import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Calculator, Code2, ArrowRight, Terminal } from 'lucide-react';
import { formatLkr, type PricingQuoteDto, type VehicleDto } from '@drivego/shared';
import { apiRequest } from '../../services/api';

// Thresholds are not part of the /pricing/policy response, so they are named here once.
const WEEKLY_DISCOUNT_MIN_DAYS = 7;
const LONG_TERM_DISCOUNT_MIN_DAYS = 14;

function dateOffset(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function addDays(dateStr: string, days: number) {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

// Accepts 0.05 or 5 and returns 5.
function pct(rate: number) {
  return Math.round((rate <= 1 ? rate * 100 : rate) * 100) / 100;
}

function friendlyError(err: unknown): string {
  const e = err as any;
  const code = e?.code || e?.rawBody?.error?.code || e?.rawBody?.code;
  switch (code) {
    case 'SOAP_UNAVAILABLE':
      return 'The pricing service (port 5001) is not reachable. Start it with START.bat and try again.';
    case 'SOAP_TIMEOUT':
      return 'The pricing service took too long to respond. Please try again.';
    case 'SOAP_SERVER_FAULT':
    case 'SOAP_INVOCATION_ERROR':
    case 'SOAP_BAD_RESPONSE':
      return 'The pricing service returned an error. Please try again shortly.';
    case 'VEHICLE_UNAVAILABLE':
      return 'This vehicle is not available for rental.';
    case 'VEHICLE_NOT_FOUND':
      return 'Vehicle not found.';
    default:
      return e?.message || 'SOAP Pricing Service request failed.';
  }
}

interface QuotedInputs {
  pickupDate: string;
  returnDate: string;
  promoCode: string;
}

interface PricingPolicyResponse {
  policy: {
    serviceFeeRate: number;
    weeklyDiscountRate: number;
    longTermDiscountRate: number;
    supportedPromoCodes: string;
    policyVersion: string;
  };
}

export function PricingCalculatorPage() {
  const [vehicleId, setVehicleId] = useState('');
  const [pickupDate, setPickupDate] = useState(dateOffset(1));
  const [returnDate, setReturnDate] = useState(dateOffset(8));
  const [promoCode, setPromoCode] = useState('SUSL10');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ quote: PricingQuoteDto; inputs: QuotedInputs } | null>(
    null,
  );

  const { data: vehicles } = useQuery({
    queryKey: ['vehicles', 'all-for-calc'],
    queryFn: async () => {
      const list = (await apiRequest<VehicleDto[]>('/vehicles?limit=50')).data;
      const active = list.filter((v) => v.status === 'ACTIVE');
      return active.length ? active : list;
    },
  });

  const { data: policyData } = useQuery({
    queryKey: ['pricing', 'policy'],
    queryFn: async () => (await apiRequest<PricingPolicyResponse>('/pricing/policy')).data,
    retry: false,
  });
  const policy = policyData?.policy;

  const selectedId = vehicleId || vehicles?.[0]?.id || '';

  const handlePickupChange = (value: string) => {
    setPickupDate(value);
    if (returnDate <= value) setReturnDate(addDays(value, 1));
  };

  const handleCalculate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || loading) return;
    const cleanPromo = promoCode.trim().toUpperCase();
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<PricingQuoteDto>('/pricing/quote', {
        method: 'POST',
        body: {
          vehicleId: selectedId,
          pickupDate,
          returnDate,
          promoCode: cleanPromo || undefined,
          includeSoapTrace: true,
        },
      });
      setResult({ quote: res.data, inputs: { pickupDate, returnDate, promoCode: cleanPromo } });
    } catch (err) {
      setResult(null);
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  const quote = result?.quote;
  const quoted = result?.inputs;
  const wsdlUrl = `${quote?.soapEndpoint || 'http://localhost:5001/soap/rental'}?wsdl`;
  const checkoutParams = quoted
    ? `pickupDate=${quoted.pickupDate}&returnDate=${quoted.returnDate}` +
      (quoted.promoCode ? `&promoCode=${encodeURIComponent(quoted.promoCode)}` : '')
    : '';

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
          <Code2 className="h-3.5 w-3.5" />
          REST → Node.js SOAP Client → Independent XML SOAP Service
        </span>
        <h1 className="mt-3 text-3xl font-extrabold text-navy-900">Rental Pricing Calculator</h1>
        <p className="mt-2 text-sm text-slate-600">
          Authoritative rental rates are fetched from SQLite on the backend and computed via the
          independent SOAP <code>RentalPricingService</code> on port 5001.
        </p>
        <Link
          to="/inspector"
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:underline"
        >
          <Terminal className="h-3.5 w-3.5" />
          See the raw SOAP XML in the Web Service Inspector
        </Link>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <form onSubmit={handleCalculate} className="card space-y-5 p-6 lg:col-span-5">
          <div>
            <label className="label">Select Vehicle</label>
            <select
              value={selectedId}
              onChange={(e) => setVehicleId(e.target.value)}
              className="input-field"
              required
            >
              {(vehicles || []).map((v) => (
                <option key={v.id} value={v.id}>
                  {v.brand} {v.model} ({v.year}) — {formatLkr(v.dailyRate)}/day
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Pickup Date</label>
              <input
                type="date"
                value={pickupDate}
                min={dateOffset(0)}
                onChange={(e) => handlePickupChange(e.target.value)}
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="label">Return Date</label>
              <input
                type="date"
                value={returnDate}
                min={addDays(pickupDate, 1)}
                onChange={(e) => setReturnDate(e.target.value)}
                className="input-field"
                required
              />
            </div>
          </div>

          <div>
            <label className="label">
              Promo Code
              {policy?.supportedPromoCodes ? ` (Try ${policy.supportedPromoCodes})` : ''}
            </label>
            <input
              type="text"
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
              placeholder="Optional promo code"
              className="input-field uppercase"
            />
            <p className="mt-1 text-xs text-slate-500">
              {policy
                ? `Automatic discounts: ${pct(policy.weeklyDiscountRate)}% for ${WEEKLY_DISCOUNT_MIN_DAYS}+ days, ${pct(policy.longTermDiscountRate)}% for ${LONG_TERM_DISCOUNT_MIN_DAYS}+ days (policy ${policy.policyVersion}).`
                : 'Automatic discounts for longer rentals are applied by the pricing service.'}
            </p>
          </div>

          <button type="submit" disabled={loading || !selectedId} className="btn-primary w-full">
            <Calculator className="h-4 w-4" />
            {loading ? 'Calling SOAP Service...' : 'Calculate Rental Quote'}
          </button>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
            >
              {error}
            </div>
          )}
        </form>

        <div className="lg:col-span-7">
          {quote && quoted ? (
            <div className="card p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-navy-900">{quote.vehicleLabel}</h2>
                  <p className="text-xs text-slate-500">
                    Computed via SOAP <code>{quote.soapOperation}</code> in {quote.soapDurationMs}ms
                  </p>
                </div>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  Live SOAP Response
                </span>
              </div>

              <dl className="mt-5 space-y-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-600">Daily Rate (Authoritative DB Value)</dt>
                  <dd className="font-semibold text-slate-900">{formatLkr(quote.dailyRate)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Rental Duration</dt>
                  <dd className="font-semibold text-slate-900">{quote.rentalDays} day(s)</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Base Rental Charge</dt>
                  <dd className="font-semibold text-slate-900">{formatLkr(quote.rentalCharge)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">
                    Platform Service Fee{policy ? ` (${pct(policy.serviceFeeRate)}%)` : ''}
                  </dt>
                  <dd className="font-semibold text-slate-900">{formatLkr(quote.serviceFee)}</dd>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <dt>Discount ({quote.discountReason})</dt>
                  <dd className="font-semibold">- {formatLkr(quote.discount)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Refundable Security Deposit</dt>
                  <dd className="font-semibold text-slate-900">{formatLkr(quote.deposit)}</dd>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-3 text-lg font-extrabold text-navy-900">
                  <dt>Estimated Total</dt>
                  <dd>{formatLkr(quote.totalAmount)}</dd>
                </div>
              </dl>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link to={`/checkout/${quote.vehicleId}?${checkoutParams}`} className="btn-primary">
                  Reserve This Vehicle
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a href={wsdlUrl} target="_blank" rel="noreferrer" className="btn-secondary">
                  View SOAP WSDL
                </a>
                <Link to="/inspector" className="btn-secondary">
                  Inspect SOAP XML
                </Link>
              </div>
            </div>
          ) : (
            <div className="card flex h-full flex-col items-center justify-center p-10 text-center">
              <Calculator className="mb-3 h-10 w-10 text-slate-300" />
              <h3 className="text-base font-semibold text-slate-800">
                Ready to calculate your quote
              </h3>
              <p className="mt-1 max-w-sm text-sm text-slate-500">
                Select a vehicle and rental window on the left to invoke the SOAP pricing service.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
