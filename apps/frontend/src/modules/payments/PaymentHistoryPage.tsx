import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { formatColomboDateTime, formatLkr, type PaymentDto } from '@drivego/shared';
import { apiRequest } from '../../services/api';
import { EmptyState, ErrorState, StatusBadge } from '../../components/UiPrimitives';

export function PaymentHistoryPage() {
  const { data: payments, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['payments', 'my'],
    queryFn: async () => (await apiRequest<PaymentDto[]>('/payments/my')).data,
  });

  if (isLoading) return <div className="card h-56 animate-pulse bg-slate-200" />;
  if (isError) return <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />;

  if (!payments || payments.length === 0) {
    return (
      <EmptyState
        title="No payment records yet"
        description="Completed and pending demonstration payments will appear here."
      />
    );
  }

  return (
    <div className="card overflow-hidden">
      <div className="border-b border-slate-100 px-6 py-4">
        <h2 className="text-lg font-bold text-navy-900">Payment History</h2>
        <p className="text-xs text-slate-500">All payments are local academic demonstration records.</p>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
            <tr>
              <th className="px-5 py-3">Payment Ref</th>
              <th className="px-5 py-3">Booking</th>
              <th className="px-5 py-3">Method</th>
              <th className="px-5 py-3">Amount</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {payments.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <td className="px-5 py-3.5 font-mono text-xs font-semibold text-navy-900">
                  {p.paymentReference}
                </td>
                <td className="px-5 py-3.5">
                  <Link
                    to={`/customer/bookings/${p.bookingId}/receipt`}
                    className="font-medium text-brand-600 hover:underline"
                  >
                    {p.booking?.bookingReference || p.bookingId}
                  </Link>
                </td>
                <td className="px-5 py-3.5 text-xs text-slate-600">
                  {p.method.replace(/_/g, ' ')}
                </td>
                <td className="px-5 py-3.5 font-semibold text-navy-900">{formatLkr(p.amount)}</td>
                <td className="px-5 py-3.5">
                  <StatusBadge status={p.status} />
                </td>
                <td className="px-5 py-3.5 text-xs text-slate-500">
                  {formatColomboDateTime(p.createdAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
