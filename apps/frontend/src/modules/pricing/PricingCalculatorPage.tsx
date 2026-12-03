import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Calculator, Code2, ArrowRight } from 'lucide-react';
import { formatLkr, type PricingQuoteDto, type VehicleDto } from '@drivego/shared';
import { apiRequest } from '../../services/api';

function dateOffset(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function PricingCalculatorPage() {
  const [vehicleId, setVehicleId] = useState('');
  const [pickupDate, setPickupDate] = useState(dateOffset(1));
  const [returnDate, setReturnDate] = useState(dateOffset(8));
  const [promoCode, setPromoCode] = useState('SUSL10');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quote, setQuote] = useState<PricingQuoteDto | null>(null);

  const { data: vehicles } = useQuery({
    queryKey: ['vehicles', 'all-for-calc'],
    queryFn: async () => (await apiRequest<VehicleDto[]>('/vehicles?limit=50')).data,
  });

  const handleCalculate = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = vehicleId || vehicles?.[0]?.id;
    if (!targetId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<PricingQuoteDto>('/pricing/quote', {
        method: 'POST',
        body: {
          vehicleId: targetId,
          pickupDate,
          returnDate,
          promoCode: promoCode.trim() || undefined,
          includeSoapTrace: true,
        },
      });
      setQuote(res.data);
    } catch (err: any) {
      setError(err?.message || 'SOAP Pricing Service request failed.');
    } finally {
      setLoading(false);
    }
  };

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
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <form onSubmit={handleCalculate} className="card space-y-5 p-6 lg:col-span-5">
          <div>
            <label className="label">Select Vehicle</label>
            <select
              value={vehicleId || vehicles?.[0]?.id || ''}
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
                onChange={(e) => setPickupDate(e.target.value)}
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="label">Return Date</label>
              <input
                type="date"
                value={returnDate}
                min={pickupDate}
                onChange={(e) => setReturnDate(e.target.value)}
                className="input-field"
                required
              />
            </div>
          </div>

          <div>
            <label className="label">Promo Code (Try SUSL10 or DRIVEGO5)</label>
            <input
              type="text"
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value)}
              placeholder="Optional promo code"
              className="input-field uppercase"
            />
            <p className="mt-1 text-xs text-slate-500">
              Automatic discounts: 10% for 7+ days, 15% for 14+ days.
            </p>
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full">
            <Calculator className="h-4 w-4" />
            {loading ? 'Calling SOAP Service...' : 'Calculate Rental Quote'}
          </button>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
              {error}
            </div>
          )}
        </form>

        <div className="lg:col-span-7">
          {quote ? (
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
                  <dt className="text-slate-600">Platform Service Fee (5%)</dt>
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
                <Link
                  to={`/checkout/${quote.vehicleId}?pickupDate=${pickupDate}&returnDate=${returnDate}&promoCode=${encodeURIComponent(promoCode)}`}
                  className="btn-primary"
                >
                  Reserve This Vehicle
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="http://localhost:5001/soap/rental?wsdl"
                  target="_blank"
                  rel="noreferrer"
                  className="btn-secondary"
                >
                  View SOAP WSDL
                </a>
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
