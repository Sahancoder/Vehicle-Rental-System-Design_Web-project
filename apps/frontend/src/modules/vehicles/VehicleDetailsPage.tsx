import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Users,
  Fuel,
  Settings2,
  Calendar,
  Shield,
  CheckCircle2,
  XCircle,
  Calculator,
} from 'lucide-react';
import {
  formatLkr,
  type AvailabilityResultDto,
  type PricingQuoteDto,
  type VehicleDto,
} from '@drivego/shared';
import { apiRequest } from '../../services/api';
import { ErrorState, StatusBadge } from '../../components/UiPrimitives';

function dateOffset(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function VehicleDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [pickupDate, setPickupDate] = useState(dateOffset(1));
  const [returnDate, setReturnDate] = useState(dateOffset(4));
  const [promoCode, setPromoCode] = useState('');
  const [availability, setAvailability] = useState<AvailabilityResultDto | null>(null);
  const [quote, setQuote] = useState<PricingQuoteDto | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);

  const {
    data: vehicle,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['vehicle', id],
    queryFn: async () => (await apiRequest<VehicleDto>(`/vehicles/${id}`)).data,
    enabled: Boolean(id),
  });

  const handleCheckAndQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setChecking(true);
    setCheckError(null);
    setAvailability(null);
    setQuote(null);
    try {
      const availRes = await apiRequest<AvailabilityResultDto>('/availability/check', {
        method: 'POST',
        body: { vehicleId: id, pickupDate, returnDate },
      });
      setAvailability(availRes.data);

      const quoteRes = await apiRequest<PricingQuoteDto>('/pricing/quote', {
        method: 'POST',
        body: {
          vehicleId: id,
          pickupDate,
          returnDate,
          promoCode: promoCode.trim() || undefined,
        },
      });
      setQuote(quoteRes.data);
    } catch (err: any) {
      setCheckError(err?.message || 'Unable to check availability or calculate SOAP quote.');
    } finally {
      setChecking(false);
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="card h-96 animate-pulse bg-slate-200" />
      </div>
    );
  }

  if (isError || !vehicle) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        to="/vehicles"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Catalogue
      </Link>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left Details */}
        <div className="lg:col-span-7">
          <div className="card overflow-hidden">
            <img
              src={vehicle.imageUrl}
              alt={`${vehicle.brand} ${vehicle.model}`}
              className="h-80 w-full object-cover sm:h-96"
            />
            <div className="p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={vehicle.status} />
                    {vehicle.category && (
                      <span className="text-xs font-semibold text-brand-600">
                        {vehicle.category.name}
                      </span>
                    )}
                  </div>
                  <h1 className="mt-2 text-3xl font-extrabold text-navy-900">
                    {vehicle.brand} {vehicle.model} ({vehicle.year})
                  </h1>
                  <p className="mt-1 text-sm text-slate-500">
                    Registration: {vehicle.registrationNumber}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-extrabold text-brand-700">
                    {formatLkr(vehicle.dailyRate)}
                  </p>
                  <p className="text-xs text-slate-500">per day</p>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-4">
                <div>
                  <p className="text-xs text-slate-500">Transmission</p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-navy-900">
                    <Settings2 className="h-4 w-4 text-brand-600" />
                    {vehicle.transmission}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Fuel</p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-navy-900">
                    <Fuel className="h-4 w-4 text-brand-600" />
                    {vehicle.fuelType}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Capacity</p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-navy-900">
                    <Users className="h-4 w-4 text-brand-600" />
                    {vehicle.seatingCapacity} Seats
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Base Deposit</p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-navy-900">
                    <Shield className="h-4 w-4 text-brand-600" />
                    {formatLkr(vehicle.securityDeposit)}
                  </p>
                </div>
              </div>

              <div className="mt-6">
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                  Overview
                </h2>
                <p className="mt-2 leading-relaxed text-slate-700">{vehicle.description}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Live Availability + SOAP Quote Panel */}
        <div className="lg:col-span-5">
          <div className="card sticky top-24 p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold text-navy-900">
              <Calculator className="h-5 w-5 text-brand-600" />
              Availability &amp; SOAP Quote
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Checks real-time database availability and invokes the independent SOAP
              RentalPricingService.
            </p>

            <form onSubmit={handleCheckAndQuote} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label text-xs">Pickup Date</label>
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
                  <label className="label text-xs">Return Date</label>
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
                <label className="label text-xs">Promo Code (Optional: SUSL10 or DRIVEGO5)</label>
                <input
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  placeholder="SUSL10"
                  className="input-field uppercase"
                />
              </div>

              <button type="submit" disabled={checking} className="btn-navy w-full">
                <Calendar className="h-4 w-4" />
                {checking ? 'Checking Availability & Calling SOAP...' : 'Check Availability & Quote'}
              </button>
            </form>

            {checkError && (
              <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                {checkError}
              </div>
            )}

            {availability && (
              <div
                className={`mt-4 flex items-start gap-2.5 rounded-lg border p-3.5 text-sm ${
                  availability.available
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-rose-200 bg-rose-50 text-rose-900'
                }`}
              >
                {availability.available ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                )}
                <div>
                  <p className="font-semibold">
                    {availability.available
                      ? `Available for ${availability.rentalDays} day(s)`
                      : 'Not available for selected dates'}
                  </p>
                  {availability.reason && <p className="mt-0.5 text-xs">{availability.reason}</p>}
                </div>
              </div>
            )}

            {quote && (
              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>SOAP Operation: {quote.soapOperation}</span>
                  <span>{quote.soapDurationMs} ms</span>
                </div>
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-slate-600">
                      Rental ({quote.rentalDays}d × {formatLkr(quote.dailyRate)})
                    </dt>
                    <dd className="font-medium text-slate-900">{formatLkr(quote.rentalCharge)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-600">Service Fee</dt>
                    <dd className="font-medium text-slate-900">{formatLkr(quote.serviceFee)}</dd>
                  </div>
                  {quote.discount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <dt>{quote.discountReason}</dt>
                      <dd className="font-medium">- {formatLkr(quote.discount)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <dt className="text-slate-600">Refundable Security Deposit</dt>
                    <dd className="font-medium text-slate-900">{formatLkr(quote.deposit)}</dd>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-navy-900">
                    <dt>Total Payable</dt>
                    <dd>{formatLkr(quote.totalAmount)}</dd>
                  </div>
                </dl>

                {availability?.available && (
                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        `/checkout/${vehicle.id}?pickupDate=${pickupDate}&returnDate=${returnDate}&promoCode=${encodeURIComponent(promoCode)}`,
                      )
                    }
                    className="btn-primary mt-4 w-full"
                  >
                    Proceed to Booking Checkout
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
