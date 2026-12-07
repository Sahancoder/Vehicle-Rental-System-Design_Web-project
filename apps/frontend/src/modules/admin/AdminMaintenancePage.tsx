import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Wrench } from 'lucide-react';
import {
  formatColomboDate,
  type MaintenanceDto,
  type MaintenanceStatus,
  type VehicleDto,
} from '@drivego/shared';
import { apiRequest } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { ErrorState, StatusBadge } from '../../components/UiPrimitives';

function dateOffset(days: number) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function AdminMaintenancePage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [vehicleId, setVehicleId] = useState('');
  const [startDate, setStartDate] = useState(dateOffset(2));
  const [endDate, setEndDate] = useState(dateOffset(5));
  const [reason, setReason] = useState('');
  const [status, setStatus] = useState('SCHEDULED');

  const vehiclesQuery = useQuery({
    queryKey: ['admin', 'vehicles', 'maintenance-options'],
    queryFn: async () => {
      const endpoint = '/vehicles?limit=50';
      const first = await apiRequest<VehicleDto[]>(endpoint);
      const remaining = await Promise.all(
        Array.from({ length: Math.max(0, (first.meta?.totalPages ?? 1) - 1) }, (_, index) =>
          apiRequest<VehicleDto[]>(`${endpoint}&page=${index + 2}`),
        ),
      );
      return first.data.concat(remaining.flatMap((page) => page.data));
    },
  });

  const recordsQuery = useQuery({
    queryKey: ['admin', 'maintenance'],
    queryFn: async () => (await apiRequest<MaintenanceDto[]>('/admin/maintenance')).data,
  });

  const createMutation = useMutation({
    mutationFn: async () =>
      apiRequest('/admin/maintenance', {
        method: 'POST',
        body: {
          vehicleId,
          startDate,
          endDate,
          reason,
          status,
        },
      }),
    onSuccess: () => {
      toast('Maintenance record saved.', 'success');
      setReason('');
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      queryClient.invalidateQueries({ queryKey: ['vehicles'] });
    },
    onError: (err: Error) => toast(err.message || 'Unable to schedule maintenance.', 'error'),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, nextStatus }: { id: string; nextStatus: MaintenanceStatus }) =>
      apiRequest(`/admin/maintenance/${id}/status`, {
        method: 'PATCH',
        body: { status: nextStatus },
      }),
    onSuccess: () => {
      toast('Maintenance status updated.', 'success');
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      queryClient.invalidateQueries({ queryKey: ['vehicles'] });
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (vehicleId) createMutation.mutate();
        }}
        className="card space-y-4 p-6 lg:col-span-5"
      >
        <h2 className="flex items-center gap-2 text-lg font-bold text-navy-900">
          <Wrench className="h-5 w-5 text-brand-600" />
          Schedule Maintenance
        </h2>
        <div>
          <label className="label" htmlFor="maintenance-vehicle">
            Vehicle
          </label>
          {vehiclesQuery.isError && (
            <ErrorState
              message={vehiclesQuery.error.message}
              onRetry={() => vehiclesQuery.refetch()}
            />
          )}
          <select
            id="maintenance-vehicle"
            value={vehicleId}
            disabled={vehiclesQuery.isLoading || vehiclesQuery.isError}
            required
            onChange={(e) => setVehicleId(e.target.value)}
            className="input-field"
          >
            <option value="">
              {vehiclesQuery.isLoading ? 'Loading vehicles…' : 'Select a vehicle'}
            </option>
            {vehiclesQuery.data?.map((v) => (
              <option key={v.id} value={v.id}>
                {v.brand} {v.model} ({v.registrationNumber})
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="maintenance-start">
              Start Date
            </label>
            <input
              type="date"
              id="maintenance-start"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="input-field"
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="maintenance-end">
              End Date
            </label>
            <input
              type="date"
              id="maintenance-end"
              value={endDate}
              min={startDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="input-field"
              required
            />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="maintenance-status">
            Initial Status
          </label>
          <select
            id="maintenance-status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="input-field"
          >
            <option value="SCHEDULED">Scheduled</option>
            <option value="IN_PROGRESS">In Progress (Marks vehicle in maintenance)</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="maintenance-reason">
            Reason / Work Order
          </label>
          <textarea
            rows={3}
            id="maintenance-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Full service, brake inspection"
            className="input-field"
            required
          />
        </div>
        <button
          type="submit"
          disabled={!vehicleId || vehiclesQuery.isError || createMutation.isPending}
          className="btn-primary w-full"
        >
          Save Maintenance Record
        </button>
      </form>

      <div className="card p-6 lg:col-span-7">
        <h2 className="mb-4 text-lg font-bold text-navy-900">Maintenance Schedule</h2>
        {recordsQuery.isLoading && <p className="text-sm text-slate-500">Loading maintenance…</p>}
        {recordsQuery.isError && (
          <ErrorState message={recordsQuery.error.message} onRetry={() => recordsQuery.refetch()} />
        )}
        {recordsQuery.data?.length === 0 && (
          <p className="text-sm text-slate-500">No maintenance records.</p>
        )}
        <div className="divide-y divide-slate-100">
          {recordsQuery.data?.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-navy-900">
                    {m.vehicle?.brand} {m.vehicle?.model} ({m.vehicle?.registrationNumber})
                  </span>
                  <StatusBadge status={m.status} />
                </div>
                <p className="mt-1 text-xs text-slate-600">{m.reason}</p>
                <p className="text-xs text-slate-500">
                  {formatColomboDate(m.startDate)} → {formatColomboDate(m.endDate)}
                </p>
              </div>
              <div className="flex gap-1.5">
                {m.status === 'SCHEDULED' && (
                  <button
                    type="button"
                    disabled={updateMutation.isPending}
                    onClick={() => updateMutation.mutate({ id: m.id, nextStatus: 'IN_PROGRESS' })}
                    className="btn-secondary px-2.5 py-1 text-xs"
                  >
                    Start
                  </button>
                )}
                {['SCHEDULED', 'IN_PROGRESS'].includes(m.status) && (
                  <button
                    type="button"
                    disabled={updateMutation.isPending}
                    onClick={() => updateMutation.mutate({ id: m.id, nextStatus: 'COMPLETED' })}
                    className="btn-primary px-2.5 py-1 text-xs"
                  >
                    Complete
                  </button>
                )}
                {['SCHEDULED', 'IN_PROGRESS'].includes(m.status) && (
                  <button
                    type="button"
                    disabled={updateMutation.isPending}
                    onClick={() => updateMutation.mutate({ id: m.id, nextStatus: 'CANCELLED' })}
                    className="btn-secondary px-2.5 py-1 text-xs"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
