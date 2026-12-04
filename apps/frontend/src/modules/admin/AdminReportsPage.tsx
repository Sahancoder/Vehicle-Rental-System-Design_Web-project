import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { formatColomboDateTime, formatLkr, type AuditLogDto } from '@drivego/shared';
import { apiRequest } from '../../services/api';
import { ErrorState, StatusBadge } from '../../components/UiPrimitives';

interface ReportsData {
  bookingsByStatus: Array<{ status: string; count: number; totalAmount: number }>;
  paymentsByMethod: Array<{ method: string; status: string; count: number; amount: number }>;
  topVehicles: Array<{
    vehicleId: string;
    vehicle: { brand: string; model: string; registrationNumber: string } | null;
    bookingCount: number;
    revenue: number;
  }>;
}

export function AdminReportsPage() {
  const {
    data: reports,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin', 'reports'],
    queryFn: async () => (await apiRequest<ReportsData>('/admin/reports')).data,
  });

  const logsQuery = useQuery({
    queryKey: ['admin', 'audit-logs'],
    queryFn: async () => (await apiRequest<AuditLogDto[]>('/admin/audit-logs?limit=30')).data,
  });

  return (
    <div className="space-y-6">
      {isLoading ? (
        <div className="card h-64 animate-pulse bg-slate-200" />
      ) : isError || !reports ? (
        <ErrorState message={error?.message} onRetry={() => refetch()} />
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="card p-6">
            <h2 className="mb-4 text-base font-bold text-navy-900">Bookings by Status</h2>
            <div className="space-y-2.5 text-sm">
              {reports.bookingsByStatus.length === 0 && (
                <p className="text-slate-500">No bookings yet.</p>
              )}
              {reports.bookingsByStatus.map((row) => (
                <div key={row.status} className="flex items-center justify-between">
                  <StatusBadge status={row.status} />
                  <span className="text-slate-600">{row.count} bookings</span>
                  <span className="font-semibold text-navy-900">{formatLkr(row.totalAmount)}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card p-6">
            <h2 className="mb-4 text-base font-bold text-navy-900">
              Vehicles with the Most Reservations
            </h2>
            <p className="mb-3 text-xs text-slate-500">
              Totals are booked amounts across all reservation statuses.
            </p>
            <div className="space-y-2.5 text-sm">
              {reports.topVehicles.length === 0 && (
                <p className="text-slate-500">No reservations yet.</p>
              )}
              {reports.topVehicles.map((v) => (
                <div key={v.vehicleId} className="flex items-center justify-between">
                  <span className="font-medium text-navy-900">
                    {v.vehicle ? `${v.vehicle.brand} ${v.vehicle.model}` : v.vehicleId}
                  </span>
                  <span className="text-xs text-slate-500">{v.bookingCount} reservations</span>
                  <span className="font-semibold text-brand-700">{formatLkr(v.revenue)}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="card p-6 md:col-span-2">
            <h2 className="mb-4 text-base font-bold text-navy-900">
              Payments by Method and Status
            </h2>
            {reports.paymentsByMethod.length === 0 ? (
              <p className="text-sm text-slate-500">No payments yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-slate-500">
                    <tr>
                      <th scope="col" className="pb-2">
                        Method
                      </th>
                      <th scope="col" className="pb-2">
                        Status
                      </th>
                      <th scope="col" className="pb-2 text-right">
                        Count
                      </th>
                      <th scope="col" className="pb-2 text-right">
                        Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reports.paymentsByMethod.map((row) => (
                      <tr key={`${row.method}-${row.status}`}>
                        <td className="py-2">{row.method.replace(/_/g, ' ')}</td>
                        <td>
                          <StatusBadge status={row.status} />
                        </td>
                        <td className="text-right">{row.count}</td>
                        <td className="text-right font-semibold">{formatLkr(row.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Audit Logs */}
      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-bold text-navy-900">System Audit Logs</h2>
          <p className="text-xs text-slate-500">
            Security-relevant actions recorded automatically by the REST backend.
          </p>
        </div>
        {logsQuery.isLoading ? (
          <p className="px-6 py-4 text-sm text-slate-500">Loading audit logs…</p>
        ) : logsQuery.isError ? (
          <ErrorState message={logsQuery.error.message} onRetry={() => logsQuery.refetch()} />
        ) : logsQuery.data?.length === 0 ? (
          <p className="px-6 py-4 text-sm text-slate-500">No audit events recorded.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3">Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logsQuery.data?.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 text-slate-500">
                      {formatColomboDateTime(log.createdAt)}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-navy-900">
                      {log.user?.email || 'System'}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-brand-700">
                      {log.action}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {log.entityType}
                      {log.entityId && <div className="font-mono text-[11px]">{log.entityId}</div>}
                    </td>
                    <td className="max-w-xs truncate px-4 py-2.5 font-mono text-[11px] text-slate-500">
                      {log.metadata == null ? '—' : JSON.stringify(log.metadata)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
