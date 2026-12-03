import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Wrench } from 'lucide-react';
import { formatColomboDate, type MaintenanceDto, type VehicleDto } from '@drivego/shared';
import { apiRequest } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { StatusBadge } from '../../components/UiPrimitives';

function dateOffset(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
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

  const { data: vehicles } = useQuery({
    queryKey: ['admin', 'vehicles'],
    queryFn: async () => (await apiRequest<VehicleDto[]>('/vehicles?limit=50')).data,
  });

  const { data: records } = useQuery({
    queryKey: ['admin', 'maintenance'],
    queryFn: async () => (await apiRequest<MaintenanceDto[]>('/admin/maintenance')).data,
  });

  const createMutation = useMutation({
    mutationFn: async () =>
      apiRequest('/admin/maintenance', {
        method: 'POST',
        body: {
          vehicleId: vehicleId || vehicles?.[0]?.id,
          startDate,
          endDate,
          reason,
          status,
        },
      }),
    onSuccess: () => {
      toast('Maintenance window scheduled.', 'success');
      setReason('');
      queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (err: any) => toast(err?.message || 'Unable to schedule maintenance.', 'error'),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, nextStatus }: { id: string; nextStatus: string }) =>
      apiRequest(`/admin/maintenance/${id}/status`, {
        method: 'PATCH',
        body: { status: nextStatus },
      }),
    onSuccess: () => {
      toast('Maintenance status updated.', 'success');
      queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
  });

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMutation.mutate();
        }}
        className="card space-y-4 p-6 lg:col-span-5"
      >
        <h2 className="flex items-center gap-2 text-lg font-bold text-navy-900">
          <Wrench className="h-5 w-5 text-brand-600" />
          Schedule Maintenance
        </h2>
        <div>
          <label className="label">Vehicle</label>
          <select
            value={vehicleId || vehicles?.[0]?.id || ''}
            onChange={(e) => setVehicleId(e.target.value)}
            className="input-field"
          >
            {(vehicles || []).map((v) => (
              <option key={v.id} value={v.id}>
                {v.brand} {v.model} ({v.registrationNumber})
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="input-field"
              required
            />
          </div>
          <div>
            <label className="label">End Date</label>
            <input
              type="date"
              value={endDate}
              min={startDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="input-field"
              required
            />
          </div>
        </div>
        <div>
          <label className="label">Initial Status</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="input-field"
          >
            <option value="SCHEDULED">Scheduled</option>
            <option value="IN_PROGRESS">In Progress (Marks vehicle in maintenance)</option>
          </select>
        </div>
        <div>
          <label className="label">Reason / Work Order</label>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Full service, brake inspection"
            className="input-field"
            required
          />
        </div>
        <button type="submit" disabled={createMutation.isPending} className="btn-primary w-full">
          Save Maintenance Record
        </button>
      </form>

      <div className="card p-6 lg:col-span-7">
        <h2 className="mb-4 text-lg font-bold text-navy-900">Maintenance Schedule</h2>
        <div className="divide-y divide-slate-100">
          {(records || []).map((m) => (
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
                    onClick={() => updateMutation.mutate({ id: m.id, nextStatus: 'IN_PROGRESS' })}
                    className="btn-secondary px-2.5 py-1 text-xs"
                  >
                    Start
                  </button>
                )}
                {['SCHEDULED', 'IN_PROGRESS'].includes(m.status) && (
                  <button
                    type="button"
                    onClick={() => updateMutation.mutate({ id: m.id, nextStatus: 'COMPLETED' })}
                    className="btn-primary px-2.5 py-1 text-xs"
                  >
                    Complete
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
