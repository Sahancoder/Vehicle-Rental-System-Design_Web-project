import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CreditCard, Receipt } from 'lucide-react';
import { formatColomboDate, formatLkr, type BookingDto } from '@drivego/shared';
import { apiRequest } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { ErrorState, StatusBadge } from '../../components/UiPrimitives';

export function BookingDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [paying, setPaying] = useState(false);

  const { data: booking, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['booking', id],
    queryFn: async () => (await apiRequest<BookingDto>(`/bookings/${id}`)).data,
    enabled: Boolean(id),
  });

  const payNowMutation = useMutation({
    mutationFn: async () =>
      apiRequest('/payments', {
        method: 'POST',
        body: {
          bookingId: id,
          method: 'ONLINE_DEMO',
          simulateOutcome: 'SUCCESS',
          idempotencyKey: `detail-pay-${id}-${Date.now()}`,
        },
      }),
    onSuccess: () => {
      toast('Demonstration payment succeeded! Booking is now confirmed.', 'success');
      queryClient.invalidateQueries({ queryKey: ['booking', id] });
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      setPaying(false);
    },
    onError: (err: any) => {
      toast(err?.message || 'Payment failed.', 'error');
      setPaying(false);
    },
  });

  if (isLoading) return <div className="card h-64 animate-pulse bg-slate-200" />;
  if (isError || !booking) {
    return <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/customer/bookings"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to My Bookings
        </Link>
        <Link to={`/customer/bookings/${booking.id}/receipt`} className="btn-navy text-xs">
          <Receipt className="h-4 w-4" />
          View / Download Receipt
        </Link>
      </div>

      <div className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Booking Reference
            </p>
            <h2 className="text-2xl font-extrabold text-navy-900">{booking.bookingReference}</h2>
          </div>
          <div className="flex gap-2">
            <StatusBadge status={booking.bookingStatus} />
            <StatusBadge status={booking.paymentStatus} />
          </div>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Vehicle &amp; Schedule
            </h3>
            <p className="mt-2 font-bold text-navy-900">
              {booking.vehicle?.brand} {booking.vehicle?.model} ({booking.vehicle?.year})
            </p>
            <p className="text-sm text-slate-600">
              Registration: {booking.vehicle?.registrationNumber}
            </p>
            <p className="mt-2 text-sm text-slate-700">
              <strong>Pickup:</strong> {formatColomboDate(booking.pickupDate)} —{' '}
              {booking.pickupLocation}
            </p>
            <p className="text-sm text-slate-700">
              <strong>Return:</strong> {formatColomboDate(booking.returnDate)} —{' '}
              {booking.returnLocation}
            </p>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Charge Breakdown (SOAP Verified)
            </h3>
            <dl className="mt-2 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-600">Rental ({booking.rentalDays} days)</dt>
                <dd>{formatLkr(booking.rentalCharge)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">Service Fee</dt>
                <dd>{formatLkr(booking.serviceFee)}</dd>
              </div>
              {booking.discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <dt>Discount</dt>
                  <dd>- {formatLkr(booking.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-slate-600">Security Deposit</dt>
                <dd>{formatLkr(booking.deposit)}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 font-bold text-navy-900">
                <dt>Total Amount</dt>
                <dd>{formatLkr(booking.totalAmount)}</dd>
              </div>
            </dl>
          </div>
        </div>

        {booking.bookingStatus === 'PENDING_PAYMENT' && booking.paymentStatus !== 'PAID' && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
            <p className="text-sm text-amber-900">
              This reservation is awaiting simulated payment confirmation.
            </p>
            <button
              type="button"
              disabled={paying}
              onClick={() => {
                setPaying(true);
                payNowMutation.mutate();
              }}
              className="btn-primary text-xs"
            >
              <CreditCard className="h-4 w-4" />
              {paying ? 'Processing...' : 'Complete Demonstration Payment Now'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
