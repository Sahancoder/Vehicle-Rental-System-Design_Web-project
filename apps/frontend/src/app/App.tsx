import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../hooks/useAuth';
import { ToastProvider } from '../hooks/useToast';
import { MainLayout } from '../layouts/MainLayout';
import { CustomerLayout } from '../layouts/CustomerLayout';
import { AdminLayout } from '../layouts/AdminLayout';
import { ProtectedRoute } from '../components/ProtectedRoute';

import { LandingPage } from '../modules/vehicles/LandingPage';
import { VehicleCataloguePage } from '../modules/search/VehicleCataloguePage';
import { VehicleDetailsPage } from '../modules/vehicles/VehicleDetailsPage';
import { AvailabilityPage } from '../modules/availability/AvailabilityPage';
import { PricingCalculatorPage } from '../modules/pricing/PricingCalculatorPage';
import { CheckoutPage } from '../modules/bookings/CheckoutPage';
import { LoginPage } from '../modules/auth/LoginPage';
import { RegisterPage } from '../modules/auth/RegisterPage';
import { ContactPage } from '../modules/vehicles/ContactPage';
import { AboutPage } from '../modules/vehicles/AboutPage';
import { WebServiceInspectorPage } from '../modules/pricing/WebServiceInspectorPage';

import { CustomerDashboardPage } from '../modules/customer/CustomerDashboardPage';
import { MyBookingsPage } from '../modules/bookings/MyBookingsPage';
import { BookingDetailsPage } from '../modules/bookings/BookingDetailsPage';
import { PaymentHistoryPage } from '../modules/payments/PaymentHistoryPage';
import { CustomerProfilePage } from '../modules/customer/CustomerProfilePage';
import { BookingReceiptPage } from '../modules/payments/BookingReceiptPage';

import { AdminDashboardPage } from '../modules/admin/AdminDashboardPage';
import { AdminVehiclesPage } from '../modules/admin/AdminVehiclesPage';
import { AdminVehicleFormPage } from '../modules/admin/AdminVehicleFormPage';
import { AdminCategoriesPage } from '../modules/admin/AdminCategoriesPage';
import { AdminBookingsPage } from '../modules/admin/AdminBookingsPage';
import { AdminCustomersPage } from '../modules/admin/AdminCustomersPage';
import { AdminPaymentsPage } from '../modules/admin/AdminPaymentsPage';
import { AdminMaintenancePage } from '../modules/admin/AdminMaintenancePage';
import { AdminReportsPage } from '../modules/admin/AdminReportsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 15_000,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<MainLayout />}>
                {/* Public Routes */}
                <Route path="/" element={<LandingPage />} />
                <Route path="/vehicles" element={<VehicleCataloguePage />} />
                <Route path="/vehicles/:id" element={<VehicleDetailsPage />} />
                <Route path="/availability" element={<AvailabilityPage />} />
                <Route path="/pricing" element={<PricingCalculatorPage />} />
                <Route path="/checkout/:vehicleId" element={<CheckoutPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/about" element={<AboutPage />} />

                {/* Authorized Web Service Inspector */}
                <Route
                  path="/inspector"
                  element={
                    <ProtectedRoute allowedRoles={['CUSTOMER', 'ADMIN']}>
                      <WebServiceInspectorPage />
                    </ProtectedRoute>
                  }
                />

                {/* Customer Portal */}
                <Route
                  path="/customer"
                  element={
                    <ProtectedRoute allowedRoles={['CUSTOMER', 'ADMIN']}>
                      <CustomerLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<CustomerDashboardPage />} />
                  <Route path="bookings" element={<MyBookingsPage />} />
                  <Route path="bookings/:id" element={<BookingDetailsPage />} />
                  <Route path="bookings/:id/receipt" element={<BookingReceiptPage />} />
                  <Route path="payments" element={<PaymentHistoryPage />} />
                  <Route path="profile" element={<CustomerProfilePage />} />
                </Route>

                {/* Admin Portal */}
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute allowedRoles={['ADMIN']}>
                      <AdminLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<AdminDashboardPage />} />
                  <Route path="vehicles" element={<AdminVehiclesPage />} />
                  <Route path="vehicles/new" element={<AdminVehicleFormPage />} />
                  <Route path="vehicles/:id/edit" element={<AdminVehicleFormPage />} />
                  <Route path="categories" element={<AdminCategoriesPage />} />
                  <Route path="bookings" element={<AdminBookingsPage />} />
                  <Route path="customers" element={<AdminCustomersPage />} />
                  <Route path="payments" element={<AdminPaymentsPage />} />
                  <Route path="maintenance" element={<AdminMaintenancePage />} />
                  <Route path="reports" element={<AdminReportsPage />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
export default App;
