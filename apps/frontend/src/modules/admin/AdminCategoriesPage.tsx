import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import type { VehicleCategoryDto } from '@drivego/shared';
import { apiRequest } from '../../services/api';
import { useToast } from '../../hooks/useToast';

export function AdminCategoriesPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await apiRequest<VehicleCategoryDto[]>('/categories')).data,
  });

  const createMutation = useMutation({
    mutationFn: async () => apiRequest('/categories', { method: 'POST', body: { name, description } }),
    onSuccess: () => {
      toast('Category created.', 'success');
      setName('');
      setDescription('');
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (err: any) => toast(err?.message || 'Unable to create category.', 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => apiRequest(`/categories/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast('Category deleted.', 'success');
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (err: any) => toast(err?.message || 'Category is in use and cannot be deleted.', 'error'),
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
        <h2 className="text-lg font-bold text-navy-900">Add Vehicle Category</h2>
        <div>
          <label className="label">Category Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Luxury Executive"
            className="input-field"
            required
          />
        </div>
        <div>
          <label className="label">Description</label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="input-field"
            required
          />
        </div>
        <button type="submit" disabled={createMutation.isPending} className="btn-primary">
          <Plus className="h-4 w-4" />
          Add Category
        </button>
      </form>

      <div className="card p-6 lg:col-span-7">
        <h2 className="mb-4 text-lg font-bold text-navy-900">Existing Categories</h2>
        <div className="divide-y divide-slate-100">
          {(categories || []).map((c) => (
            <div key={c.id} className="flex items-start justify-between gap-4 py-3.5">
              <div>
                <h3 className="font-semibold text-navy-900">
                  {c.name}{' '}
                  <span className="ml-1 rounded bg-slate-100 px-2 py-0.5 text-xs font-normal text-slate-600">
                    {c.vehicleCount ?? 0} vehicles
                  </span>
                </h3>
                <p className="mt-1 text-xs text-slate-600">{c.description}</p>
              </div>
              <button
                type="button"
                onClick={() => deleteMutation.mutate(c.id)}
                className="btn-secondary px-2.5 py-1.5 text-xs text-rose-600"
                title="Delete category"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
