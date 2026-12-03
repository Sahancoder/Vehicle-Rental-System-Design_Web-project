import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, ArrowRight, MapPin, Calendar } from 'lucide-react';
import type { VehicleDto } from '@drivego/shared';
import { apiRequest } from '../../services/api';
import { VehicleCard } from '../../components/VehicleCard';
import { SkeletonCards } from '../../components/UiPrimitives';

function defaultDateOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function LandingPage() {
  const navigate = useNavigate();
  const [pickupDate, setPickupDate] = useState(defaultDateOffset(1));
  const [returnDate, setReturnDate] = useState(defaultDateOffset(4));
  const [queryText, setQueryText] = useState('');

  const { data: featured, isLoading } = useQuery({
    queryKey: ['vehicles', 'featured'],
    queryFn: async () => {
      const res = await apiRequest<VehicleDto[]>('/vehicles?status=ACTIVE&limit=6');
      return res.data;
    },
  });

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (queryText.trim()) params.set('q', queryText.trim());
    if (pickupDate) params.set('pickupDate', pickupDate);
    if (returnDate) params.set('returnDate', returnDate);
    navigate(`/vehicles?${params.toString()}`);
  };

  return (
    <div>
      {/* Expanded Full-Window Hero Section */}
      <section className="relative flex min-h-[76vh] items-center overflow-hidden bg-navy-950 text-white sm:min-h-[82vh]">
        <div className="absolute inset-0">
          <img
            src="/images/hero-srilanka.jpg"
            alt="Scenic Sri Lankan hill country road"
            className="h-full w-full object-cover object-center opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-navy-950/90 via-navy-950/65 to-navy-900/30" />
        </div>

        <div className="relative mx-auto w-full max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">
              Reliable Vehicle Rentals Across Sri Lanka
            </h1>
            <p className="mt-5 text-base leading-relaxed text-slate-200 sm:text-lg">
              From Colombo airport pickups to Belihuloya and Nuwara Eliya road trips. Check
              real-time availability, calculate instant rental quotes, and reserve your vehicle in
              minutes.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link to="/vehicles" className="btn-primary px-6 py-3 text-base">
                Browse Fleet
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/pricing"
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/30 bg-white/10 px-6 py-3 text-base font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
              >
                Pricing Calculator
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Dedicated Vehicle Search Bar Below Hero */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <form
            onSubmit={handleQuickSearch}
            className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-4"
          >
            <div>
              <label className="label text-xs font-semibold uppercase tracking-wider text-slate-600">
                <MapPin className="mr-1 inline h-3.5 w-3.5 text-brand-600" />
                Vehicle or Model
              </label>
              <input
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Prius, Prado, Hiace..."
                className="input-field"
              />
            </div>
            <div>
              <label className="label text-xs font-semibold uppercase tracking-wider text-slate-600">
                <Calendar className="mr-1 inline h-3.5 w-3.5 text-brand-600" />
                Pickup Date
              </label>
              <input
                type="date"
                value={pickupDate}
                min={defaultDateOffset(0)}
                onChange={(e) => setPickupDate(e.target.value)}
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="label text-xs font-semibold uppercase tracking-wider text-slate-600">
                <Calendar className="mr-1 inline h-3.5 w-3.5 text-brand-600" />
                Return Date
              </label>
              <input
                type="date"
                value={returnDate}
                min={pickupDate}
                onChange={(e) => setReturnDate(e.target.value)}
                className="input-field"
                required
              />
            </div>
            <div className="flex items-end">
              <button type="submit" className="btn-primary w-full py-2.5">
                <Search className="h-4 w-4" />
                Search Available Fleet
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Clean Minimal Three Feature Tiles (No Unnecessary Icons or Boxes) */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          <div className="border-t-2 border-brand-600 pt-5">
            <h3 className="text-lg font-bold text-navy-900">Real-Time Availability</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Instant date checks and transactional booking guards prevent double bookings and
              respect scheduled fleet maintenance.
            </p>
          </div>
          <div className="border-t-2 border-navy-800 pt-5">
            <h3 className="text-lg font-bold text-navy-900">Transparent Pricing</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Every rental quotation, weekly discount, and refundable security deposit is calculated
              clearly with no hidden fees.
            </p>
          </div>
          <div className="border-t-2 border-brand-600 pt-5">
            <h3 className="text-lg font-bold text-navy-900">Instant Digital Receipts</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Manage your reservations online, track pickup and return statuses, and download
              itemized receipts directly from your portal.
            </p>
          </div>
        </div>
      </section>

      {/* Featured Fleet */}
      <section className="border-t border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
                Sri Lankan Fleet
              </p>
              <h2 className="mt-1 text-2xl font-bold text-navy-900 sm:text-3xl">
                Featured Vehicles
              </h2>
            </div>
            <Link to="/vehicles" className="btn-secondary w-full sm:w-auto">
              View All Vehicles
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {isLoading ? (
            <SkeletonCards count={6} />
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {(featured || []).map((vehicle) => (
                <VehicleCard key={vehicle.id} vehicle={vehicle} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
