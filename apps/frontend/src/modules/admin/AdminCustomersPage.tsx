import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatColomboDate } from '@drivego/shared';
import { apiRequest } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { ErrorState, StatusBadge } from '../../components/UiPrimitives';

interface CustomerRow {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  status: string;
  createdAt: string;
  _count: { bookings: number };
}

export function AdminCustomersPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: customers, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'customers'],
    queryFn: async () => (await apiRequest<CustomerRow[]>('/admin/customers')).data,
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) =>
      apiRequest(`/admin/customers/${id}/status`, { method: 'PATCH', body: { status } }),
    onSuccess: () => {
      toast('Customer status updated.', 'success');
      queryClient.invalidateQueries({ queryKey: ['admin', 'customers'] });
    },
    onError: (err: any) => toast(err?.message || 'Unable to update customer.', 'error'),
  });

  if (isLoading) return <div className="card h-64 animate-pulse bg-slate-200" />;
  if (isError) return <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />;

  return (
    <div className="card overflow-hidden">
      <div className="border-b border-slate-100 px-6 py-4">
        <h2 className="text-lg font-bold text-navy-900">Customer Management</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
            <tr>
              <th className="px-5 py-3">Customer</th>
              <th className="px-5 py-3">Phone</th>
              <th className="px-5 py-3">Bookings</th>
              <th className="px-5 py-3">Joined</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(customers || []).map((c) => (
              <tr key={c.id} className="hover:bg-slate-50">
                <td className="px-5 py-3">
                  <p className="font-semibold text-navy-900">{c.fullName}</p>
                  <p className="text-xs text-slate-500">{c.email}</p>
                </td>
                <td className="px-5 py-3 text-xs">{c.phone}</td>
                <td className="px-5 py-3 font-semibold">{c._count.bookings}</td>
                <td className="px-5 py-3 text-xs text-slate-500">
                  {formatColomboDate(c.createdAt)}
                </td>
                <td className="px-5 py-3">
                  <StatusBadge status={c.status} />
                </td>
                <td className="px-5 py-3 text-right">
                  {c.status === 'ACTIVE' ? (
                    <button
                      type="button"
                      onClick={() => statusMutation.mutate({ id: c.id, status: 'SUSPENDED' })}
                      className="btn-danger px-2.5 py-1 text-xs"
                    >
                      Suspend
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => statusMutation.mutate({ id: c.id, status: 'ACTIVE' })}
                      className="btn-primary px-2.5 py-1 text-xs"
                    >
                      Activate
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
