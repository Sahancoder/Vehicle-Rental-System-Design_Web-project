import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { formatLkr, type VehicleDto } from '@drivego/shared';
import { apiRequest } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { ConfirmDialog, ErrorState, StatusBadge } from '../../components/UiPrimitives';

import { AdminPagination } from './AdminPagination';

export function AdminVehiclesPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<VehicleDto | null>(null);

  const {
    data: result,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin', 'vehicles', page],
    queryFn: async () => apiRequest<VehicleDto[]>(`/vehicles?limit=50&page=${page}`),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => apiRequest(`/vehicles/${id}`, { method: 'DELETE' }),
    onSuccess: (res) => {
      toast(res.message || 'Vehicle removed/deactivated.', 'success');
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      queryClient.invalidateQueries({ queryKey: ['vehicles'] });
      setDeleteTarget(null);
    },
    onError: (err: any) => {
      toast(err?.message || 'Unable to delete vehicle.', 'error');
      setDeleteTarget(null);
    },
  });

  if (isLoading) return <div className="card h-64 animate-pulse bg-slate-200" />;
  if (isError) return <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-navy-900">Vehicle Fleet Management</h2>
        <Link to="/admin/vehicles/new" className="btn-primary text-xs">
          <Plus className="h-4 w-4" />
          Add Vehicle
        </Link>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Vehicle</th>
                <th className="px-5 py-3">Reg No.</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Daily Rate</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {result?.data.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-3 text-slate-500">
                    No vehicles found.
                  </td>
                </tr>
              )}
              {result?.data.map((v) => (
                <tr key={v.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={v.imageUrl}
                        alt={v.model}
                        className="h-10 w-16 rounded object-cover"
                      />
                      <div>
                        <p className="font-semibold text-navy-900">
                          {v.brand} {v.model}
                        </p>
                        <p className="text-xs text-slate-500">
                          {v.year} • {v.transmission} • {v.fuelType}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3 font-mono text-xs">{v.registrationNumber}</td>
                  <td className="px-5 py-3 text-xs text-slate-600">{v.category?.name}</td>
                  <td className="px-5 py-3 font-semibold text-navy-900">
                    {formatLkr(v.dailyRate)}
                  </td>
                  <td className="px-5 py-3">
                    <StatusBadge status={v.status} />
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex gap-2">
                      <Link
                        to={`/admin/vehicles/${v.id}/edit`}
                        className="btn-secondary px-2.5 py-1.5 text-xs"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Link>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(v)}
                        className="btn-danger px-2.5 py-1.5 text-xs"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete or Deactivate Vehicle?"
        description={`If ${deleteTarget?.brand} ${deleteTarget?.model} (${deleteTarget?.registrationNumber}) has historical bookings, it will be safely deactivated instead of deleted.`}
        confirmLabel="Proceed"
        danger
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
