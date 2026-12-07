import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatColomboDate, formatLkr, type BookingDto, type BookingStatus } from '@drivego/shared';
import { apiRequest } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { ErrorState, StatusBadge } from '../../components/UiPrimitives';

import { AdminPagination } from './AdminPagination';

export function AdminBookingsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');

  const {
    data: result,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin', 'bookings', statusFilter, page],
    queryFn: () =>
      apiRequest<BookingDto[]>(
        `/admin/bookings?limit=25&page=${page}${statusFilter ? `&status=${statusFilter}` : ''}`,
      ),
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, bookingStatus }: { id: string; bookingStatus: BookingStatus }) =>
      apiRequest(`/admin/bookings/${id}/status`, { method: 'PATCH', body: { bookingStatus } }),
    onSuccess: () => {
      toast('Booking lifecycle status updated.', 'success');
      queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (err: any) => toast(err?.message || 'Status transition failed.', 'error'),
  });

  if (isLoading) return <div className="card h-64 animate-pulse bg-slate-200" />;
  if (isError) return <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-navy-900">Booking Management</h2>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="input-field w-48"
        >
          <option value="">All Statuses</option>
          <option value="PENDING_PAYMENT">Pending Payment</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="ACTIVE">Active (Collected)</option>
          <option value="COMPLETED">Completed (Returned)</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="EXPIRED">Expired</option>
        </select>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Ref</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Vehicle</th>
                <th className="px-4 py-3">Dates</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Transition</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {result?.data.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-3 text-slate-500">
                    No bookings found.
                  </td>
                </tr>
              )}
              {result?.data.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-navy-900">
                    {b.bookingReference}
                  </td>
                  <td className="px-4 py-3 text-xs">{b.customer?.fullName}</td>
                  <td className="px-4 py-3 text-xs">
                    {b.vehicle?.brand} {b.vehicle?.model}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {formatColomboDate(b.pickupDate)} → {formatColomboDate(b.returnDate)}
                  </td>
                  <td className="px-4 py-3 font-semibold">{formatLkr(b.totalAmount)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={b.bookingStatus} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      {b.bookingStatus === 'CONFIRMED' && (
                        <button
                          type="button"
                          onClick={() =>
                            statusMutation.mutate({ id: b.id, bookingStatus: 'ACTIVE' })
                          }
                          className="btn-primary px-2.5 py-1 text-xs"
                        >
                          Mark Collected
                        </button>
                      )}
                      {b.bookingStatus === 'ACTIVE' && (
                        <button
                          type="button"
                          onClick={() =>
                            statusMutation.mutate({ id: b.id, bookingStatus: 'COMPLETED' })
                          }
                          className="btn-navy px-2.5 py-1 text-xs"
                        >
                          Mark Returned
                        </button>
                      )}
                      {['PENDING_PAYMENT', 'CONFIRMED'].includes(b.bookingStatus) && (
                        <button
                          type="button"
                          onClick={() =>
                            statusMutation.mutate({ id: b.id, bookingStatus: 'CANCELLED' })
                          }
                          className="btn-danger px-2.5 py-1 text-xs"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <AdminPagination
          page={page}
          totalPages={result?.meta?.totalPages ?? 0}
          onChange={setPage}
        />
      </div>
    </div>
  );
}
