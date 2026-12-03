import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Save } from 'lucide-react';
import type { VehicleCategoryDto, VehicleDto } from '@drivego/shared';
import { apiRequest } from '../../services/api';
import { useToast } from '../../hooks/useToast';

export function AdminVehicleFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await apiRequest<VehicleCategoryDto[]>('/categories')).data,
  });

  const { data: existing } = useQuery({
    queryKey: ['vehicle', id],
    queryFn: async () => (await apiRequest<VehicleDto>(`/vehicles/${id}`)).data,
    enabled: isEdit,
  });

  const [form, setForm] = useState({
    categoryId: '',
    registrationNumber: '',
    brand: '',
    model: '',
    year: 2022,
    description: '',
    transmission: 'AUTOMATIC',
    fuelType: 'HYBRID',
    seatingCapacity: 5,
    dailyRateLkr: 12500,
    securityDepositLkr: 25000,
    imageUrl: '/images/toyota-prius.jpg',
    status: 'ACTIVE',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (existing) {
      setForm({
        categoryId: existing.categoryId,
        registrationNumber: existing.registrationNumber,
        brand: existing.brand,
        model: existing.model,
        year: existing.year,
        description: existing.description,
        transmission: existing.transmission,
        fuelType: existing.fuelType,
        seatingCapacity: existing.seatingCapacity,
        dailyRateLkr: Math.round(existing.dailyRate / 100),
        securityDepositLkr: Math.round(existing.securityDeposit / 100),
        imageUrl: existing.imageUrl,
        status: existing.status,
      });
    } else if (categories && categories.length > 0) {
      setForm((prev) => (prev.categoryId ? prev : { ...prev, categoryId: categories[0].id }));
    }
  }, [existing, categories]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        categoryId: form.categoryId,
        registrationNumber: form.registrationNumber,
        brand: form.brand,
        model: form.model,
        year: Number(form.year),
        description: form.description,
        transmission: form.transmission,
        fuelType: form.fuelType,
        seatingCapacity: Number(form.seatingCapacity),
        dailyRate: Math.round(Number(form.dailyRateLkr) * 100),
        securityDeposit: Math.round(Number(form.securityDepositLkr) * 100),
        imageUrl: form.imageUrl,
        status: form.status,
      };

      if (isEdit) {
        await apiRequest(`/vehicles/${id}`, { method: 'PUT', body: payload });
        toast('Vehicle updated successfully.', 'success');
      } else {
        await apiRequest('/vehicles', { method: 'POST', body: payload });
        toast('Vehicle added to fleet.', 'success');
      }
      queryClient.invalidateQueries({ queryKey: ['admin', 'vehicles'] });
      queryClient.invalidateQueries({ queryKey: ['vehicles'] });
      navigate('/admin/vehicles');
    } catch (err: any) {
      toast(err?.message || 'Unable to save vehicle.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Link
        to="/admin/vehicles"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Vehicles
      </Link>

      <form onSubmit={handleSubmit} className="card space-y-5 p-6">
        <h2 className="text-xl font-bold text-navy-900">
          {isEdit ? 'Edit Vehicle' : 'Add New Vehicle'}
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Category</label>
            <select
              value={form.categoryId}
              onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              className="input-field"
              required
            >
              {(categories || []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Registration Number</label>
            <input
              type="text"
              value={form.registrationNumber}
              onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
              placeholder="CBP-1234"
              className="input-field uppercase"
              required
            />
          </div>
          <div>
            <label className="label">Brand</label>
            <input
              type="text"
              value={form.brand}
              onChange={(e) => setForm({ ...form, brand: e.target.value })}
              placeholder="Toyota"
              className="input-field"
              required
            />
          </div>
          <div>
            <label className="label">Model</label>
            <input
              type="text"
              value={form.model}
              onChange={(e) => setForm({ ...form, model: e.target.value })}
              placeholder="Corolla"
              className="input-field"
              required
            />
          </div>
          <div>
            <label className="label">Model Year</label>
            <input
              type="number"
              min={2000}
              max={2030}
              value={form.year}
              onChange={(e) => setForm({ ...form, year: Number(e.target.value) })}
              className="input-field"
              required
            />
          </div>
          <div>
            <label className="label">Seating Capacity</label>
            <input
              type="number"
              min={2}
              max={25}
              value={form.seatingCapacity}
              onChange={(e) => setForm({ ...form, seatingCapacity: Number(e.target.value) })}
              className="input-field"
              required
            />
          </div>
          <div>
            <label className="label">Transmission</label>
            <select
              value={form.transmission}
              onChange={(e) => setForm({ ...form, transmission: e.target.value })}
              className="input-field"
            >
              <option value="AUTOMATIC">Automatic</option>
              <option value="MANUAL">Manual</option>
            </select>
          </div>
          <div>
            <label className="label">Fuel Type</label>
            <select
              value={form.fuelType}
              onChange={(e) => setForm({ ...form, fuelType: e.target.value })}
              className="input-field"
            >
              <option value="HYBRID">Hybrid</option>
              <option value="PETROL">Petrol</option>
              <option value="DIESEL">Diesel</option>
              <option value="ELECTRIC">Electric</option>
            </select>
          </div>
          <div>
            <label className="label">Daily Rate (LKR)</label>
            <input
              type="number"
              min={1000}
              value={form.dailyRateLkr}
              onChange={(e) => setForm({ ...form, dailyRateLkr: Number(e.target.value) })}
              className="input-field"
              required
            />
          </div>
          <div>
            <label className="label">Security Deposit (LKR)</label>
            <input
              type="number"
              min={0}
              value={form.securityDepositLkr}
              onChange={(e) => setForm({ ...form, securityDepositLkr: Number(e.target.value) })}
              className="input-field"
              required
            />
          </div>
          <div>
            <label className="label">Local Image Path</label>
            <input
              type="text"
              value={form.imageUrl}
              onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
              className="input-field"
              required
            />
          </div>
          <div>
            <label className="label">Fleet Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="input-field"
            >
              <option value="ACTIVE">Active</option>
              <option value="MAINTENANCE">Maintenance</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
        </div>

        <div>
          <label className="label">Description</label>
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="input-field"
            required
          />
        </div>

        <button type="submit" disabled={saving} className="btn-primary">
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : isEdit ? 'Update Vehicle' : 'Create Vehicle'}
        </button>
      </form>
    </div>
  );
}
