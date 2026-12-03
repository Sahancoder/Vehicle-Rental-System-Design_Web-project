import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Calendar,
  CreditCard,
  MapPin,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Receipt,
} from 'lucide-react';
import {
  SRI_LANKA_LOCATIONS,
  formatLkr,
  type BookingDto,
  type PaymentMethod,
  type PricingQuoteDto,
  type VehicleDto,
} from '@drivego/shared';
import { apiRequest } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';

function dateOffset(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function CheckoutPage() {
  const { vehicleId } = useParams<{ vehicleId: string }>();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [pickupDate, setPickupDate] = useState(searchParams.get('pickupDate') || dateOffset(1));
  const [returnDate, setReturnDate] = useState(searchParams.get('returnDate') || dateOffset(4));
  const [pickupLocation, setPickupLocation] = useState<string>(SRI_LANKA_LOCATIONS[0]);
  const [returnLocation, setReturnLocation] = useState<string>(SRI_LANKA_LOCATIONS[0]);
  const [promoCode, setPromoCode] = useState(searchParams.get('promoCode') || '');

  const [quote, setQuote] = useState<PricingQuoteDto | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [booking, setBooking] = useState<BookingDto | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Payment step state
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('ONLINE_DEMO');
  const [simulateOutcome, setSimulateOutcome] = useState<'SUCCESS' | 'PENDING' | 'FAILED'>(
    'SUCCESS',
  );
  const [paying, setPaying] = useState(false);
  const [paymentDone, setPaymentDone] = useState(false);

  const { data: vehicle, isLoading } = useQuery({
    queryKey: ['vehicle', vehicleId],
    queryFn: async () => (await apiRequest<VehicleDto>(`/vehicles/${vehicleId}`)).data,
    enabled: Boolean(vehicleId),
  });

  useEffect(() => {
    if (!vehicleId || !pickupDate || !returnDate) return;
    let cancelled = false;
    setQuoteError(null);

    apiRequest<PricingQuoteDto>('/pricing/quote', {
      method: 'POST',
      body: {
        vehicleId,
        pickupDate,
        returnDate,
        promoCode: promoCode.trim() || undefined,
      },
    })
      .then((res) => {
        if (!cancelled) setQuote(res.data);
      })
      .catch((err: any) => {
        if (!cancelled) {
          setQuote(null);
          setQuoteError(err?.message || 'Unable to fetch SOAP quote.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [vehicleId, pickupDate, returnDate, promoCode]);

  const handleCreateBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast('Please log in to complete your reservation.', 'info');
      navigate('/login', { state: { from: `/checkout/${vehicleId}` } });
      return;
    }
    if (!vehicleId) return;

    setSubmitting(true);
    try {
      const res = await apiRequest<BookingDto>('/bookings', {
        method: 'POST',
        body: {
          vehicleId,
          pickupDate,
          returnDate,
          pickupLocation,
          returnLocation,
          promoCode: promoCode.trim() || undefined,
        },
      });
      setBooking(res.data);
      toast('Reservation created! Proceed with simulated payment below.', 'success');
    } catch (err: any) {
      toast(err?.message || 'Unable to create reservation.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePay = async () => {
    if (!booking) return;
    setPaying(true);
    try {
      const idempotencyKey = `demo-${booking.id}-${Date.now()}`;
      const res = await apiRequest('/payments', {
        method: 'POST',
        body: {
          bookingId: booking.id,
          method: paymentMethod,
          simulateOutcome,
          idempotencyKey,
        },
      });
      if (simulateOutcome === 'FAILED') {
        toast('Simulated payment failed as selected. You can retry.', 'error');
      } else {
        setPaymentDone(true);
        toast(res.message || 'Demonstration payment recorded!', 'success');
      }
    } catch (err: any) {
      toast(err?.message || 'Payment failed.', 'error');
    } finally {
      setPaying(false);
    }
  };

  if (isLoading || !vehicle) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="card h-64 animate-pulse bg-slate-200" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-navy-900">Booking Checkout</h1>
        <p className="mt-1 text-sm text-slate-600">
          Step 1: Verify dates &amp; SOAP quotation → Step 2: Create reservation → Step 3: Complete
          local demonstration payment.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Main Flow */}
        <div className="space-y-6 lg:col-span-7">
          {!booking ? (
            <form onSubmit={handleCreateBooking} className="card space-y-5 p-6">
              <h2 className="flex items-center gap-2 text-lg font-bold text-navy-900">
                <Calendar className="h-5 w-5 text-brand-600" />
                1. Rental Details
              </h2>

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

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label">
                    <MapPin className="mr-1 inline h-3.5 w-3.5 text-brand-600" />
                    Pickup Location
                  </label>
                  <select
                    value={pickupLocation}
                    onChange={(e) => setPickupLocation(e.target.value)}
                    className="input-field"
                  >
                    {SRI_LANKA_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">
                    <MapPin className="mr-1 inline h-3.5 w-3.5 text-brand-600" />
                    Return Location
                  </label>
                  <select
                    value={returnLocation}
                    onChange={(e) => setReturnLocation(e.target.value)}
                    className="input-field"
                  >
                    {SRI_LANKA_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="label">Promo Code (Optional)</label>
                <input
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  placeholder="SUSL10 or DRIVEGO5"
                  className="input-field uppercase"
                />
              </div>

              {!user && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
                  You will be prompted to{' '}
                  <Link to="/login" className="font-semibold underline">
                    log in
                  </Link>{' '}
                  before finalizing the booking.
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !quote}
                className="btn-primary w-full py-3"
              >
                {submitting ? 'Creating Reservation...' : 'Confirm & Create Reservation'}
              </button>
            </form>
          ) : !paymentDone ? (
            <div className="card space-y-5 p-6">
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                    Pending Payment
                  </span>
                  <h2 className="mt-2 flex items-center gap-2 text-lg font-bold text-navy-900">
                    <CreditCard className="h-5 w-5 text-brand-600" />
                    2. Demonstration Payment Simulation
                  </h2>
                  <p className="text-xs text-slate-500">
                    Booking Reference: <strong>{booking.bookingReference}</strong>
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-lg border border-brand-200 bg-brand-50 p-3.5 text-xs text-brand-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                <span>
                  <strong>Academic Demonstration Notice:</strong> This is a local payment simulator.
                  Do NOT enter real credit card numbers or banking credentials.
                </span>
              </div>

              <div>
                <label className="label">Payment Method</label>
                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    { value: 'ONLINE_DEMO', label: 'Simulated Online' },
                    { value: 'BANK_TRANSFER_DEMO', label: 'Simulated Bank Transfer' },
                    { value: 'CASH', label: 'Cash at Pickup' },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setPaymentMethod(opt.value as PaymentMethod)}
                      className={`rounded-lg border p-3 text-left text-sm font-medium transition ${
                        paymentMethod === opt.value
                          ? 'border-brand-600 bg-brand-50 text-brand-900'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="label">Simulated Outcome (for Academic Demo)</label>
                <select
                  value={simulateOutcome}
                  onChange={(e) => setSimulateOutcome(e.target.value as any)}
                  className="input-field"
                >
                  <option value="SUCCESS">Success (Confirm booking immediately)</option>
                  <option value="PENDING">Pending (Requires admin verification)</option>
                  <option value="FAILED">Failed (Simulate declined transaction)</option>
                </select>
              </div>

              <button
                type="button"
                onClick={handlePay}
                disabled={paying}
                className="btn-primary w-full py-3"
              >
                <ShieldCheck className="h-4 w-4" />
                {paying
                  ? 'Processing Simulated Payment...'
                  : `Submit Demonstration Payment (${formatLkr(booking.totalAmount)})`}
              </button>
            </div>
          ) : (
            <div className="card p-8 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
              <h2 className="mt-4 text-2xl font-bold text-navy-900">Reservation Confirmed!</h2>
              <p className="mt-2 text-sm text-slate-600">
                Booking Reference <strong>{booking.bookingReference}</strong> has been recorded.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link
                  to={`/customer/bookings/${booking.id}/receipt`}
                  className="btn-primary"
                >
                  <Receipt className="h-4 w-4" />
                  View / Download Receipt
                </Link>
                <Link to="/customer/bookings" className="btn-secondary">
                  Go to My Bookings
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Right Summary Card */}
        <div className="lg:col-span-5">
          <div className="card sticky top-24 overflow-hidden">
            <img
              src={vehicle.imageUrl}
              alt={`${vehicle.brand} ${vehicle.model}`}
              className="h-44 w-full object-cover"
            />
            <div className="p-6">
              <h3 className="text-lg font-bold text-navy-900">
                {vehicle.brand} {vehicle.model} ({vehicle.year})
              </h3>
              <p className="text-xs text-slate-500">
                {vehicle.registrationNumber} • {vehicle.transmission} • {vehicle.fuelType}
              </p>

              {quoteError && (
                <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                  {quoteError}
                </div>
              )}

              {quote && (
                <dl className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-slate-600">
                      Rental ({quote.rentalDays}d × {formatLkr(quote.dailyRate)})
                    </dt>
                    <dd className="font-medium">{formatLkr(quote.rentalCharge)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-600">Service Fee</dt>
                    <dd className="font-medium">{formatLkr(quote.serviceFee)}</dd>
                  </div>
                  {quote.discount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <dt>{quote.discountReason}</dt>
                      <dd className="font-medium">- {formatLkr(quote.discount)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <dt className="text-slate-600">Security Deposit</dt>
                    <dd className="font-medium">{formatLkr(quote.deposit)}</dd>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-extrabold text-navy-900">
                    <dt>Total Payable</dt>
                    <dd>{formatLkr(quote.totalAmount)}</dd>
                  </div>
                  <p className="pt-1 text-[11px] text-slate-400">
                    Authoritative pricing verified via SOAP <code>{quote.soapOperation}</code> (
                    {quote.soapDurationMs}ms)
                  </p>
                </dl>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
