import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, SlidersHorizontal, RotateCcw } from 'lucide-react';
import type { VehicleCategoryDto, VehicleDto } from '@drivego/shared';
import { apiRequest } from '../../services/api';
import { VehicleCard } from '../../components/VehicleCard';
import { EmptyState, ErrorState, SkeletonCards } from '../../components/UiPrimitives';

export function VehicleCataloguePage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [brand, setBrand] = useState(searchParams.get('brand') || '');
  const [categoryId, setCategoryId] = useState(searchParams.get('categoryId') || '');
  const [transmission, setTransmission] = useState(searchParams.get('transmission') || '');
  const [fuelType, setFuelType] = useState(searchParams.get('fuelType') || '');
  const [seatingCapacity, setSeatingCapacity] = useState(searchParams.get('seatingCapacity') || '');
  const [minPriceLkr, setMinPriceLkr] = useState(searchParams.get('minPriceLkr') || '');
  const [maxPriceLkr, setMaxPriceLkr] = useState(searchParams.get('maxPriceLkr') || '');
  const [pickupDate, setPickupDate] = useState(searchParams.get('pickupDate') || '');
  const [returnDate, setReturnDate] = useState(searchParams.get('returnDate') || '');
  const [sortBy, setSortBy] = useState(searchParams.get('sortBy') || 'dailyRate_asc');

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await apiRequest<VehicleCategoryDto[]>('/categories')).data,
  });

  const buildQueryString = () => {
    const p = new URLSearchParams();
    if (q.trim()) p.set('q', q.trim());
    if (brand.trim()) p.set('brand', brand.trim());
    if (categoryId) p.set('categoryId', categoryId);
    if (transmission) p.set('transmission', transmission);
    if (fuelType) p.set('fuelType', fuelType);
    if (seatingCapacity) p.set('seatingCapacity', seatingCapacity);
    // The API stores daily rates in minor currency units, so convert the LKR input.
    if (minPriceLkr) p.set('minPrice', String(Number(minPriceLkr) * 100));
    if (maxPriceLkr) p.set('maxPrice', String(Number(maxPriceLkr) * 100));
    if (pickupDate && returnDate) {
      p.set('pickupDate', pickupDate);
      p.set('returnDate', returnDate);
    }
    if (sortBy) p.set('sortBy', sortBy);
    p.set('limit', '24');
    return p.toString();
  };

  const queryString = buildQueryString();

  const {
    data: vehicles,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['vehicles', 'search', queryString],
    queryFn: async () => (await apiRequest<VehicleDto[]>(`/vehicles/search?${queryString}`)).data,
  });

  const resetFilters = () => {
    setQ('');
    setBrand('');
    setCategoryId('');
    setTransmission('');
    setFuelType('');
    setSeatingCapacity('');
    setMinPriceLkr('');
    setMaxPriceLkr('');
    setPickupDate('');
    setReturnDate('');
    setSortBy('dailyRate_asc');
    setSearchParams({});
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-navy-900">Vehicle Catalogue</h1>
        <p className="mt-2 text-sm text-slate-600">
          Search and filter our active fleet by category, transmission, fuel type, seats, budget, or
          available dates.
        </p>
      </div>

      {/* Filter Panel */}
      <div className="card mb-8 p-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-navy-900">
            <SlidersHorizontal className="h-4 w-4 text-brand-600" />
            Search &amp; Filters
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-brand-600"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Filters
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="label text-xs">Keyword / Model</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="e.g. Toyota, Civic, Hybrid"
                className="input-field pl-9"
              />
            </div>
          </div>

          <div>
            <label className="label text-xs">Brand</label>
            <input
              type="text"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="e.g. Toyota"
              className="input-field"
            />
          </div>

          <div>
            <label className="label text-xs">Category</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="input-field"
            >
              <option value="">All Categories</option>
              {(categories || []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label text-xs">Transmission</label>
            <select
              value={transmission}
              onChange={(e) => setTransmission(e.target.value)}
              className="input-field"
            >
              <option value="">Any</option>
              <option value="AUTOMATIC">Automatic</option>
              <option value="MANUAL">Manual</option>
            </select>
          </div>

          <div>
            <label className="label text-xs">Fuel Type</label>
            <select
              value={fuelType}
              onChange={(e) => setFuelType(e.target.value)}
              className="input-field"
            >
              <option value="">Any</option>
              <option value="HYBRID">Hybrid</option>
              <option value="PETROL">Petrol</option>
              <option value="DIESEL">Diesel</option>
              <option value="ELECTRIC">Electric</option>
            </select>
          </div>

          <div>
            <label className="label text-xs">Minimum Seats</label>
            <select
              value={seatingCapacity}
              onChange={(e) => setSeatingCapacity(e.target.value)}
              className="input-field"
            >
              <option value="">Any</option>
              <option value="4">4+ Seats</option>
              <option value="5">5+ Seats</option>
              <option value="7">7+ Seats</option>
              <option value="12">12+ Seats (Van)</option>
            </select>
          </div>

          <div>
            <label className="label text-xs">Min Daily Rate (LKR)</label>
            <input
              type="number"
              min={0}
              step={1000}
              value={minPriceLkr}
              onChange={(e) => setMinPriceLkr(e.target.value)}
              placeholder="e.g. 5000"
              className="input-field"
            />
          </div>

          <div>
            <label className="label text-xs">Max Daily Rate (LKR)</label>
            <input
              type="number"
              min={0}
              step={1000}
              value={maxPriceLkr}
              onChange={(e) => setMaxPriceLkr(e.target.value)}
              placeholder="e.g. 20000"
              className="input-field"
            />
          </div>

          <div>
            <label className="label text-xs">Pickup Date (optional)</label>
            <input
              type="date"
              value={pickupDate}
              onChange={(e) => setPickupDate(e.target.value)}
              className="input-field"
            />
          </div>

          <div>
            <label className="label text-xs">Return Date (optional)</label>
            <input
              type="date"
              value={returnDate}
              min={pickupDate}
              onChange={(e) => setReturnDate(e.target.value)}
              className="input-field"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="text-xs text-slate-500">
            Showing <span className="font-semibold text-navy-900">{vehicles?.length ?? 0}</span>{' '}
            matching vehicles
          </p>
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-600">Sort by:</label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="dailyRate_asc">Price: Low to High</option>
              <option value="dailyRate_desc">Price: High to Low</option>
              <option value="year_desc">Newest Model Year</option>
              <option value="seats_desc">Highest Seating Capacity</option>
            </select>
          </div>
        </div>
      </div>

      {isLoading ? (
        <SkeletonCards count={6} />
      ) : isError ? (
        <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />
      ) : !vehicles || vehicles.length === 0 ? (
        <EmptyState
          title="No vehicles match your filters"
          description="Try broadening your dates, price cap, or vehicle specifications."
          action={
            <button type="button" onClick={resetFilters} className="btn-primary">
              Reset Filters
            </button>
          }
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {vehicles.map((v) => (
            <VehicleCard key={v.id} vehicle={v} />
          ))}
        </div>
      )}
    </div>
  );
}
