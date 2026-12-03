import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarCheck,
  CreditCard,
  UserCircle,
  Terminal,
  Car,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export function CustomerLayout() {
  const { user } = useAuth();
  const links = [
    { to: '/customer', end: true, label: 'Dashboard', icon: LayoutDashboard },
    { to: '/customer/bookings', end: false, label: 'My Bookings', icon: CalendarCheck },
    { to: '/customer/payments', end: false, label: 'Payment History', icon: CreditCard },
    { to: '/customer/profile', end: false, label: 'My Profile', icon: UserCircle },
    { to: '/inspector', end: false, label: 'WS Inspector', icon: Terminal },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
            Customer Portal
          </p>
          <h1 className="text-2xl font-bold text-navy-900">Welcome back, {user?.fullName}</h1>
        </div>
        <NavLink to="/vehicles" className="btn-primary">
          <Car className="h-4 w-4" />
          Browse Vehicles
        </NavLink>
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
        <div className="lg:col-span-9">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
