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
  const { data: reports, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'reports'],
    queryFn: async () => (await apiRequest<ReportsData>('/admin/reports')).data,
  });

  const { data: logs } = useQuery({
    queryKey: ['admin', 'audit-logs'],
    queryFn: async () => (await apiRequest<AuditLogDto[]>('/admin/audit-logs?limit=30')).data,
  });

  if (isLoading) return <div className="card h-64 animate-pulse bg-slate-200" />;
  if (isError || !reports) {
    return <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />;
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        <div className="card p-6">
          <h2 className="mb-4 text-base font-bold text-navy-900">Bookings by Status</h2>
          <div className="space-y-2.5 text-sm">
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
          <h2 className="mb-4 text-base font-bold text-navy-900">Top Rented Vehicles</h2>
          <div className="space-y-2.5 text-sm">
            {reports.topVehicles.map((v) => (
              <div key={v.vehicleId} className="flex items-center justify-between">
                <span className="font-medium text-navy-900">
                  {v.vehicle ? `${v.vehicle.brand} ${v.vehicle.model}` : v.vehicleId}
                </span>
                <span className="text-xs text-slate-500">{v.bookingCount} trip(s)</span>
                <span className="font-semibold text-brand-700">{formatLkr(v.revenue)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Audit Logs */}
      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-bold text-navy-900">System Audit Logs</h2>
          <p className="text-xs text-slate-500">
            Security-relevant actions recorded automatically by the REST backend.
          </p>
        </div>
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
              {(logs || []).map((log) => (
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
                  <td className="px-4 py-2.5 text-slate-600">{log.entityType}</td>
                  <td className="max-w-xs truncate px-4 py-2.5 font-mono text-[11px] text-slate-500">
                    {log.metadata ? JSON.stringify(log.metadata) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
