import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  Car,
  Tags,
  CalendarClock,
  Users,
  CreditCard,
  Wrench,
  FileBarChart2,
  Terminal,
} from 'lucide-react';

export function AdminLayout() {
  const links = [
    { to: '/admin', end: true, label: 'Dashboard', icon: LayoutDashboard },
    { to: '/admin/vehicles', end: false, label: 'Vehicles', icon: Car },
    { to: '/admin/categories', end: false, label: 'Categories', icon: Tags },
    { to: '/admin/bookings', end: false, label: 'Bookings', icon: CalendarClock },
    { to: '/admin/customers', end: false, label: 'Customers', icon: Users },
    { to: '/admin/payments', end: false, label: 'Payments', icon: CreditCard },
    { to: '/admin/maintenance', end: false, label: 'Maintenance', icon: Wrench },
    { to: '/admin/reports', end: false, label: 'Reports & Audit Logs', icon: FileBarChart2 },
    { to: '/inspector', end: false, label: 'WS Inspector', icon: Terminal },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
          Administration Console
        </p>
        <h1 className="text-2xl font-bold text-navy-900">DriveGo Fleet &amp; Operations</h1>
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <aside className="no-print lg:col-span-3">
          <nav className="card space-y-1 p-2">
            {links.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition ${
                      isActive
                        ? 'bg-navy-900 text-white'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-navy-900'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>
        </aside>
        <div className="min-w-0 lg:col-span-9">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
