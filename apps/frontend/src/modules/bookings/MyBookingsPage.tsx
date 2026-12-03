import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Receipt, Eye, XCircle } from 'lucide-react';
import { formatColomboDate, formatLkr, type BookingDto } from '@drivego/shared';
import { apiRequest } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { ConfirmDialog, EmptyState, ErrorState, StatusBadge } from '../../components/UiPrimitives';

export function MyBookingsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [cancelTarget, setCancelTarget] = useState<BookingDto | null>(null);

  const { data: bookings, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['bookings', 'my'],
    queryFn: async () => (await apiRequest<BookingDto[]>('/bookings/my')).data,
  });

  const cancelMutation = useMutation({
    mutationFn: async (id: string) => apiRequest(`/bookings/${id}/cancel`, { method: 'PATCH' }),
    onSuccess: () => {
      toast('Booking cancelled and vehicle availability released.', 'success');
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: ['customer'] });
      setCancelTarget(null);
    },
    onError: (err: any) => {
      toast(err?.message || 'Unable to cancel booking.', 'error');
      setCancelTarget(null);
    },
  });

  if (isLoading) return <div className="card h-64 animate-pulse bg-slate-200" />;
  if (isError) return <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />;

  if (!bookings || bookings.length === 0) {
    return (
      <EmptyState
        title="You have no bookings yet"
        description="Explore our available fleet and create your first vehicle reservation."
        action={
          <Link to="/vehicles" className="btn-primary">
            Browse Vehicles
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-navy-900">My Bookings</h2>
      {bookings.map((b) => (
        <div key={b.id} className="card flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="flex items-center gap-4">
            {b.vehicle?.imageUrl && (
              <img
                src={b.vehicle.imageUrl}
                alt={b.vehicle.model}
                className="h-16 w-24 rounded-lg object-cover"
              />
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold text-navy-900">
                  {b.vehicle?.brand} {b.vehicle?.model}
                </h3>
                <StatusBadge status={b.bookingStatus} />
                <StatusBadge status={b.paymentStatus} />
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Ref: <strong>{b.bookingReference}</strong> • {formatColomboDate(b.pickupDate)} →{' '}
                {formatColomboDate(b.returnDate)} ({b.rentalDays} days)
              </p>
              <p className="mt-0.5 text-sm font-bold text-brand-700">
                {formatLkr(b.totalAmount)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link to={`/customer/bookings/${b.id}`} className="btn-secondary py-1.5 text-xs">
              <Eye className="h-3.5 w-3.5" />
              Details
            </Link>
            <Link
              to={`/customer/bookings/${b.id}/receipt`}
              className="btn-secondary py-1.5 text-xs"
            >
              <Receipt className="h-3.5 w-3.5" />
              Receipt
            </Link>
            {['PENDING_PAYMENT', 'CONFIRMED'].includes(b.bookingStatus) && (
              <button
                type="button"
                onClick={() => setCancelTarget(b)}
                className="btn-danger py-1.5 text-xs"
              >
                <XCircle className="h-3.5 w-3.5" />
                Cancel
              </button>
            )}
          </div>
        </div>
      ))}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel this reservation?"
        description={`Booking ${cancelTarget?.bookingReference} will be cancelled and the reserved dates will be released.`}
        confirmLabel="Yes, Cancel Booking"
        danger
        onConfirm={() => cancelTarget && cancelMutation.mutate(cancelTarget.id)}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
