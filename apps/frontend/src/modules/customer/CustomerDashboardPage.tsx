import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, CheckCircle2, Clock, Wallet, ArrowRight } from 'lucide-react';
import { formatColomboDate, formatLkr, type BookingDto } from '@drivego/shared';
import { apiRequest } from '../../services/api';
import { ErrorState, StatusBadge } from '../../components/UiPrimitives';

interface CustomerSummary {
  totalBookings: number;
  upcomingBookings: number;
  completedBookings: number;
  totalSpent: number;
  recentBookings: BookingDto[];
}

export function CustomerDashboardPage() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['customer', 'dashboard'],
    queryFn: async () => (await apiRequest<CustomerSummary>('/customer/dashboard')).data,
  });

  if (isLoading) {
    return <div className="card h-64 animate-pulse bg-slate-200" />;
  }
  if (isError || !data) {
    return <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />;
  }

  const cards = [
    { label: 'Total Bookings', value: data.totalBookings, icon: CalendarCheck },
    { label: 'Active / Upcoming', value: data.upcomingBookings, icon: Clock },
    { label: 'Completed Trips', value: data.completedBookings, icon: CheckCircle2 },
    { label: 'Total Paid (Simulated)', value: formatLkr(data.totalSpent), icon: Wallet },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="card p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">{c.label}</p>
                <Icon className="h-4 w-4 text-brand-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-navy-900">{c.value}</p>
            </div>
          );
        })}
      </div>

      <div className="card p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-navy-900">Recent Reservations</h2>
          <Link
            to="/customer/bookings"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
          >
            View All
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {data.recentBookings.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            No reservations yet. Browse our Sri Lankan fleet to create your first booking.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {data.recentBookings.map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-4 py-3.5"
              >
                <div>
                  <Link
                    to={`/customer/bookings/${b.id}`}
                    className="font-semibold text-navy-900 hover:text-brand-600"
                  >
                    {b.vehicle?.brand} {b.vehicle?.model} ({b.bookingReference})
                  </Link>
                  <p className="text-xs text-slate-500">
                    {formatColomboDate(b.pickupDate)} → {formatColomboDate(b.returnDate)} (
                    {b.rentalDays}d)
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-bold text-navy-900">
                    {formatLkr(b.totalAmount)}
                  </span>
                  <StatusBadge status={b.bookingStatus} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
