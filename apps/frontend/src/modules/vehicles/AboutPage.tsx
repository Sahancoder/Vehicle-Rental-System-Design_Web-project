import React from 'react';
import { ShieldCheck, FileText, Globe2, Clock } from 'lucide-react';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-10">
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
          IS 7108 — Web Service Technology
        </p>
        <h1 className="mt-1 text-3xl font-extrabold text-navy-900">
          About DriveGo &amp; Rental Policies
        </h1>
        <p className="mt-3 text-slate-600">
          DriveGo is an academic full-stack Online Vehicle Rental and Reservation System built by a
          10-member team at the Faculty of Computing, Sabaragamuwa University of Sri Lanka.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="card p-6">
          <Clock className="h-6 w-6 text-brand-600" />
          <h2 className="mt-3 text-lg font-bold text-navy-900">Booking &amp; Availability Rules</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-600">
            <li>Half-open date interval convention: [pickupDate, returnDate).</li>
            <li>Pending reservations expire automatically after 30 minutes if unpaid.</li>
            <li>Transactional locking prevents double bookings under concurrent requests.</li>
            <li>Cancellations prior to vehicle pickup immediately release the vehicle.</li>
          </ul>
        </div>

        <div className="card p-6">
          <ShieldCheck className="h-6 w-6 text-brand-600" />
          <h2 className="mt-3 text-lg font-bold text-navy-900">Pricing &amp; Security Deposit</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-600">
            <li>All charges are calculated by our independent SOAP RentalPricingService.</li>
            <li>5% platform service fee applies to the base rental charge.</li>
            <li>10% discount on 7–13 day rentals; 15% discount on 14+ day rentals.</li>
            <li>Refundable security deposits are returned upon safe vehicle inspection.</li>
          </ul>
        </div>

        <div className="card p-6">
          <Globe2 className="h-6 w-6 text-brand-600" />
          <h2 className="mt-3 text-lg font-bold text-navy-900">Web Service Architecture</h2>
          <p className="mt-2 text-sm text-slate-600">
            The React SPA communicates with the Express.js backend via versioned JSON REST endpoints
            (<code>/api/v1</code>). Pricing endpoints invoke an independent Node.js SOAP service
            exposing a formal WSDL 1.1 contract on port 5001.
          </p>
        </div>

        <div className="card p-6">
          <FileText className="h-6 w-6 text-brand-600" />
          <h2 className="mt-3 text-lg font-bold text-navy-900">Academic &amp; Demo Disclaimer</h2>
          <p className="mt-2 text-sm text-slate-600">
            All vehicle photographs, customer profiles, and payment transactions in this localhost
            installation are generated for educational demonstration only. No real payment gateways
            or customer data are processed.
          </p>
        </div>
      </div>
    </div>
  );
}
