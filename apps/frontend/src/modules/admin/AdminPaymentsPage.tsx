import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { formatColomboDateTime, formatLkr, type PaymentDto } from '@drivego/shared';
import { apiRequest } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { ErrorState, StatusBadge } from '../../components/UiPrimitives';

export function AdminPaymentsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const {
    data: payments,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin', 'payments'],
    queryFn: async () => (await apiRequest<PaymentDto[]>('/admin/payments')).data,
  });

  const verifyMutation = useMutation({
    mutationFn: async (id: string) =>
      apiRequest(`/admin/payments/${id}/verify`, { method: 'PATCH' }),
    onSuccess: () => {
      toast('Pending payment verified and booking confirmed.', 'success');
      queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (err: Error) => toast(err.message || 'Unable to verify payment.', 'error'),
  });

  if (isLoading) return <div className="card h-64 animate-pulse bg-slate-200" />;
  if (isError) return <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />;

  return (
    <div className="card overflow-hidden">
      <div className="border-b border-slate-100 px-6 py-4">
        <h2 className="text-lg font-bold text-navy-900">Simulated Payments Verification</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Payment Ref</th>
              <th className="px-4 py-3">Booking</th>
              <th className="px-4 py-3">Method</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Recorded</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {payments?.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-3 text-slate-500">
                  No payments recorded.
                </td>
              </tr>
            )}
            {payments?.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-mono text-xs font-semibold">{p.paymentReference}</td>
                <td className="px-4 py-3 text-xs">
                  <strong>{p.booking?.bookingReference}</strong>
                  <div className="text-slate-500">{p.booking?.customer?.fullName}</div>
                </td>
                <td className="px-4 py-3 text-xs">{p.method.replace(/_/g, ' ')}</td>
                <td className="px-4 py-3 font-semibold">{formatLkr(p.amount)}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={p.status} />
                </td>
                <td className="px-4 py-3 text-xs text-slate-500">
                  {formatColomboDateTime(p.createdAt)}
                </td>
                <td className="px-4 py-3 text-right">
                  {p.status === 'PENDING' && (
                    <button
                      type="button"
                      disabled={verifyMutation.isPending}
                      onClick={() => verifyMutation.mutate(p.id)}
                      className="btn-primary px-2.5 py-1 text-xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Verify
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
