import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  CarFront,
  Menu,
  X,
  User,
  LayoutDashboard,
  LogOut,
  Terminal,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';

export function MainLayout() {
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    toast('You have been logged out.', 'info');
    navigate('/');
  };

  const navLinks = [
    { to: '/vehicles', label: 'Vehicles' },
    { to: '/availability', label: 'Availability' },
    { to: '/pricing', label: 'Pricing' },
    { to: '/about', label: 'About' },
    { to: '/contact', label: 'Support' },
  ];

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-slate-50">
      <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          {/* DriveGo Logo with Vehicle Icon */}
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="group flex items-center gap-2.5 rounded-lg py-1 pr-2 transition"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-white shadow-sm transition group-hover:bg-brand-600">
              <CarFront className="h-5 w-5" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-extrabold tracking-tight text-navy-900 group-hover:text-brand-700">
                Drive<span className="text-brand-600">Go</span>
              </span>
            </div>
          </Link>

          {/* Desktop Navigation with Colored Hover Pills */}
          <nav className="hidden items-center gap-1.5 md:flex">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `rounded-lg px-3.5 py-2 text-sm font-medium transition-colors duration-150 ${
                    isActive
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'text-slate-700 hover:bg-brand-50 hover:text-brand-700'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            {user && (
              <NavLink
                to="/inspector"
                className={({ isActive }) =>
                  `ml-1 inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors duration-150 ${
                    isActive
                      ? 'bg-navy-900 text-white'
                      : 'bg-slate-100 text-navy-900 hover:bg-brand-100 hover:text-brand-800'
                  }`
                }
              >
                <Terminal className="h-3.5 w-3.5" />
                WS Inspector
              </NavLink>
            )}
          </nav>

          {/* Desktop Auth Actions */}
          <div className="hidden items-center gap-2.5 md:flex">
            {user ? (
              <>
                <Link
                  to={user.role === 'ADMIN' ? '/admin' : '/customer'}
                  className="btn-secondary py-2 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
                >
                  {user.role === 'ADMIN' ? (
                    <ShieldCheck className="h-4 w-4 text-brand-600" />
                  ) : (
                    <LayoutDashboard className="h-4 w-4 text-brand-600" />
                  )}
                  {user.role === 'ADMIN' ? 'Admin Portal' : 'My Portal'}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="btn-secondary py-2 text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                  title="Log out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-4 py-2 text-sm font-semibold text-navy-900 transition hover:bg-brand-50 hover:text-brand-700"
                >
                  Log in
                </Link>
                <Link to="/register" className="btn-primary py-2">
                  Register
                </Link>
              </>
            )}
          </div>

          {/* Mobile Hamburger Button */}
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-navy-900 transition hover:bg-brand-50 hover:text-brand-700 md:hidden"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Clean Responsive Mobile Menu */}
        {mobileOpen && (
          <div className="border-t border-slate-200 bg-white shadow-lg md:hidden">
            <div className="mx-auto max-w-7xl space-y-1 px-4 py-4">
              {navLinks.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `block rounded-lg px-4 py-2.5 text-base font-medium transition-colors ${
                      isActive
                        ? 'bg-brand-600 text-white'
                        : 'text-slate-700 hover:bg-brand-50 hover:text-brand-700'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              {user && (
                <NavLink
                  to="/inspector"
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2 rounded-lg px-4 py-2.5 text-base font-semibold transition-colors ${
                      isActive
                        ? 'bg-navy-900 text-white'
                        : 'text-brand-700 hover:bg-brand-50'
                    }`
                  }
                >
                  <Terminal className="h-4 w-4" />
                  Web Service Inspector
                </NavLink>
              )}

              <div className="mt-4 border-t border-slate-200 pt-4">
                {user ? (
                  <div className="grid grid-cols-1 gap-2.5">
                    <Link
                      to={user.role === 'ADMIN' ? '/admin' : '/customer'}
                      onClick={() => setMobileOpen(false)}
                      className="btn-navy w-full py-2.5"
                    >
                      <User className="h-4 w-4" />
                      {user.role === 'ADMIN' ? 'Admin Portal' : 'Customer Portal'}
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        handleLogout();
                      }}
                      className="btn-secondary w-full py-2.5"
                    >
                      <LogOut className="h-4 w-4" />
                      Log out
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <Link
                      to="/login"
                      onClick={() => setMobileOpen(false)}
                      className="btn-secondary w-full py-2.5"
                    >
                      Log in
                    </Link>
                    <Link
                      to="/register"
                      onClick={() => setMobileOpen(false)}
                      className="btn-primary w-full py-2.5"
                    >
                      Register
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="no-print border-t border-slate-200 bg-navy-950 text-slate-300">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 md:grid-cols-4">
            <div className="sm:col-span-2">
              <div className="flex items-center gap-2.5 text-white">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white">
                  <CarFront className="h-5 w-5" />
                </div>
                <span className="text-lg font-extrabold tracking-tight">DriveGo</span>
              </div>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-400">
                Modern vehicle rental and reservation platform across Sri Lanka. Browse vehicles,
                check real-time availability, calculate transparent quotes, and manage bookings
                online.
              </p>
            </div>
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-white">
                Platform
              </h4>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <Link to="/vehicles" className="transition hover:text-white">
                    Vehicle Catalogue
                  </Link>
                </li>
                <li>
                  <Link to="/availability" className="transition hover:text-white">
                    Check Availability
                  </Link>
                </li>
                <li>
                  <Link to="/pricing" className="transition hover:text-white">
                    Pricing Calculator
                  </Link>
                </li>
                <li>
                  <Link to="/about" className="transition hover:text-white">
                    Rental Policies
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-white">
                Web Services
              </h4>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <a
                    href="http://localhost:5000/api/docs"
                    target="_blank"
                    rel="noreferrer"
                    className="transition hover:text-white"
                  >
                    Swagger OpenAPI Docs
                  </a>
                </li>
                <li>
                  <a
                    href="http://localhost:5001/soap/rental?wsdl"
                    target="_blank"
                    rel="noreferrer"
                    className="transition hover:text-white"
                  >
                    SOAP WSDL Definition
                  </a>
                </li>
                <li>
                  <Link to="/inspector" className="transition hover:text-white">
                    Web Service Inspector
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="transition hover:text-white">
                    Contact Support
                  </Link>
                </li>
              </ul>
            </div>
          </div>
          <div className="mt-10 border-t border-navy-800 pt-6 text-xs text-slate-400">
            <p>© {new Date().getFullYear()} DriveGo Vehicle Rental System. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
