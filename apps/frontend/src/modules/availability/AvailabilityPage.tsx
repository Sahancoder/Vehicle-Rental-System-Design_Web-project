import React, { useState } from 'react';
import { CalendarSearch, CheckCircle2 } from 'lucide-react';
import type { VehicleDto } from '@drivego/shared';
import { apiRequest } from '../../services/api';
import { VehicleCard } from '../../components/VehicleCard';
import { EmptyState } from '../../components/UiPrimitives';

function formatLocalDate(date: Date) {
  // Format in local time so date inputs don't shift a day through UTC conversion.
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function dateOffset(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return formatLocalDate(d);
}

function nextDate(date: string) {
  // Rentals use an exclusive return date, so it must follow pickup by at least one day.
  if (!date) {
    return dateOffset(1);
  }

  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + 1);
  return formatLocalDate(d);
}

export function AvailabilityPage() {
  const [pickupDate, setPickupDate] = useState(dateOffset(1));
  const [returnDate, setReturnDate] = useState(dateOffset(5));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    rentalDays: number;
    count: number;
    vehicles: VehicleDto[];
  } | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    // Hide previous results while the new date range is being checked.
    setResult(null);
    try {
      const res = await apiRequest<{
        rentalDays: number;
        count: number;
        vehicles: VehicleDto[];
      }>(
        // URLSearchParams safely encodes both date query parameters.
        `/availability?${new URLSearchParams({
          pickupDate,
          returnDate,
        }).toString()}`,
      );
      setResult(res.data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to check availability.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-navy-900">Real-Time Availability Search</h1>
        <p className="mt-2 text-sm text-slate-600">
          Uses half-open interval overlap detection (<code>requestedStart &lt; existingEnd AND
          requestedEnd &gt; existingStart</code>) across active reservations and maintenance windows.
        </p>
      </div>

      <form onSubmit={handleSearch} className="card mb-8 grid gap-4 p-6 sm:grid-cols-3">
        <div>
          <label className="label">Pickup Date</label>
          <input
            type="date"
            value={pickupDate}
            min={dateOffset(0)}
            required
            onChange={(e) => setPickupDate(e.target.value)}
            className="input-field"
          />
        </div>
        <div>
          <label className="label">Return Date</label>
          <input
            type="date"
            value={returnDate}
            min={nextDate(pickupDate)}
            onChange={(e) => setReturnDate(e.target.value)}
            className="input-field"
            required
          />
        </div>
        <div className="flex items-end">
          <button type="submit" disabled={loading} className="btn-primary w-full">
            <CalendarSearch className="h-4 w-4" />
            {loading ? 'Checking Fleet...' : 'Check Availability'}
          </button>
        </div>
      </form>

      {error && (
        <div className="mb-6 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      )}

      {result && (
        <div>
          <div className="mb-6 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>
              <strong>{result.count}</strong> vehicle(s) available for{' '}
              <strong>{result.rentalDays} day(s)</strong> ({pickupDate} to {returnDate}).
            </span>
          </div>

          {result.vehicles.length === 0 ? (
            <EmptyState
              title="No vehicles available for these dates"
              description="All active vehicles are either reserved or scheduled for maintenance during this period."
            />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {result.vehicles.map((v) => (
                <VehicleCard key={v.id} vehicle={v} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
