import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Car,
  Users,
  CalendarCheck,
  Wallet,
  Wrench,
  CheckCircle2,
  Clock,
  Activity,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { formatColomboDate, formatLkr, type AdminDashboardDto } from '@drivego/shared';
import { apiRequest } from '../../services/api';
import { ErrorState, StatusBadge } from '../../components/UiPrimitives';

const PIE_COLORS = ['#0f1c3f', '#6d28d9', '#3556a4', '#8b5cf6', '#059669'];

export function AdminDashboardPage() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: async () => (await apiRequest<AdminDashboardDto>('/admin/dashboard')).data,
  });

  if (isLoading) return <div className="card h-96 animate-pulse bg-slate-200" />;
  if (isError || !data) {
    return <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />;
  }

  const statCards = [
    { label: 'Total Vehicles', value: data.stats.totalVehicles, icon: Car },
    { label: 'Active Fleet', value: data.stats.activeVehicles, icon: CheckCircle2 },
    { label: 'Currently Rented', value: data.stats.currentlyRentedVehicles, icon: Activity },
    { label: 'In Maintenance', value: data.stats.maintenanceVehicles, icon: Wrench },
    { label: 'Customers', value: data.stats.totalCustomers, icon: Users },
    { label: 'Pending Bookings', value: data.stats.pendingBookings, icon: Clock },
    { label: 'Confirmed Bookings', value: data.stats.confirmedBookings, icon: CalendarCheck },
    {
      label: 'Simulated Revenue',
      value: formatLkr(data.stats.simulatedRevenue),
      icon: Wallet,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="card p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">{card.label}</p>
                <Icon className="h-4 w-4 text-brand-600" />
              </div>
              <p className="mt-2 text-xl font-extrabold text-navy-900">{card.value}</p>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-4 text-sm font-bold text-navy-900">
            Monthly Bookings Trend (Database Driven)
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthlyTrends}>
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="bookings" fill="#6d28d9" radius={[6, 6, 0, 0]} name="Bookings" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="mb-4 text-sm font-bold text-navy-900">Fleet by Category</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.categoryDistribution}
                  dataKey="count"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  outerRadius={85}
                  label={({ name, value }) => `${name}: ${value}`}
                >
                  {data.categoryDistribution.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Reservations */}
      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-bold text-navy-900">Recent Reservations</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Reference</th>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Vehicle</th>
                <th className="px-5 py-3">Dates</th>
                <th className="px-5 py-3">Total</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.recentReservations.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3 font-mono text-xs font-semibold text-navy-900">
                    {b.bookingReference}
                  </td>
                  <td className="px-5 py-3 text-slate-700">{b.customer?.fullName}</td>
                  <td className="px-5 py-3 text-slate-700">
                    {b.vehicle?.brand} {b.vehicle?.model}
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-500">
                    {formatColomboDate(b.pickupDate)} → {formatColomboDate(b.returnDate)}
                  </td>
                  <td className="px-5 py-3 font-semibold text-navy-900">
                    {formatLkr(b.totalAmount)}
                  </td>
                  <td className="px-5 py-3">
                    <StatusBadge status={b.bookingStatus} />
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
