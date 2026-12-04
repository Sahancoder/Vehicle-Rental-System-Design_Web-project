import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Download, Printer, Car } from 'lucide-react';
import {
  formatColomboDate,
  formatColomboDateTime,
  formatLkr,
  type BookingDto,
} from '@drivego/shared';
import { apiRequest } from '../../services/api';
import { ErrorState, StatusBadge } from '../../components/UiPrimitives';

export function BookingReceiptPage() {
  const { id } = useParams<{ id: string }>();

  const {
    data: booking,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['booking', id],
    queryFn: async () => (await apiRequest<BookingDto>(`/bookings/${id}`)).data,
    enabled: Boolean(id),
  });

  const isPaid = booking?.paymentStatus === 'PAID';
  const documentTitle = isPaid ? 'Booking Receipt' : 'Booking Summary';

  const handleDownload = () => {
    if (!booking) return;
    const text = [
      '====================================================',
      isPaid
        ? '               DRIVEGO BOOKING RECEIPT              '
        : '               DRIVEGO BOOKING SUMMARY              ',
      '  Sabaragamuwa University of Sri Lanka - IS 7108    ',
      '====================================================',
      `Booking Reference : ${booking.bookingReference}`,
      `Issued At         : ${formatColomboDateTime(new Date())}`,
      `Customer          : ${booking.customer?.fullName || 'Customer'} (${booking.customer?.email || ''})`,
      `Vehicle           : ${booking.vehicle?.brand} ${booking.vehicle?.model} (${booking.vehicle?.year})`,
      `Registration No.  : ${booking.vehicle?.registrationNumber}`,
      `Pickup            : ${formatColomboDate(booking.pickupDate)} - ${booking.pickupLocation}`,
      `Return            : ${formatColomboDate(booking.returnDate)} - ${booking.returnLocation}`,
      `Rental Duration   : ${booking.rentalDays} day(s)`,
      '----------------------------------------------------',
      `Daily Rate        : ${formatLkr(booking.dailyRateSnapshot)}`,
      `Rental Charge     : ${formatLkr(booking.rentalCharge)}`,
      `Service Fee       : ${formatLkr(booking.serviceFee)}`,
      `Discount          : -${formatLkr(booking.discount)}`,
      `Security Deposit  : ${formatLkr(booking.deposit)}`,
      '----------------------------------------------------',
      `TOTAL AMOUNT      : ${formatLkr(booking.totalAmount)}`,
      `Booking Status    : ${booking.bookingStatus}`,
      `Payment Status    : ${booking.paymentStatus}`,
      '====================================================',
      isPaid
        ? 'Note: Local academic demonstration receipt.'
        : 'Note: Payment not yet completed. This is not a receipt.',
      '',
    ].join('\n');

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DriveGo-${isPaid ? 'Receipt' : 'Summary'}-${booking.bookingReference}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) return <div className="card h-80 animate-pulse bg-slate-200" />;
  if (isError || !booking) {
    return <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />;
  }

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/customer/bookings/${booking.id}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Booking
        </Link>
        <div className="flex gap-2">
          <button type="button" onClick={handleDownload} className="btn-secondary text-xs">
            <Download className="h-4 w-4" />
            Download {documentTitle}
          </button>
          <button type="button" onClick={() => window.print()} className="btn-primary text-xs">
            <Printer className="h-4 w-4" />
            Print / Save PDF
          </button>
        </div>
      </div>

      <div className="card mx-auto max-w-3xl p-8">
        <div className="flex items-start justify-between border-b border-slate-200 pb-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-white">
              <Car className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-navy-900">DriveGo Sri Lanka</h1>
              <p className="text-xs text-slate-500">
                {isPaid
                  ? 'Official Demonstration Booking Receipt'
                  : 'Booking Summary — payment not yet completed'}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="font-mono text-sm font-bold text-navy-900">{booking.bookingReference}</p>
            <p className="text-xs text-slate-500">{formatColomboDateTime(booking.createdAt)}</p>
          </div>
        </div>

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Customer</h3>
            <p className="mt-1 font-semibold text-navy-900">{booking.customer?.fullName}</p>
            <p className="text-sm text-slate-600">{booking.customer?.email}</p>
            <p className="text-sm text-slate-600">{booking.customer?.phone}</p>
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Vehicle</h3>
            <p className="mt-1 font-semibold text-navy-900">
              {booking.vehicle?.brand} {booking.vehicle?.model} ({booking.vehicle?.year})
            </p>
            <p className="text-sm text-slate-600">Reg: {booking.vehicle?.registrationNumber}</p>
            <p className="text-sm text-slate-600">
              {formatColomboDate(booking.pickupDate)} → {formatColomboDate(booking.returnDate)} (
              {booking.rentalDays}d)
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-600">
                Rental Charge ({booking.rentalDays}d × {formatLkr(booking.dailyRateSnapshot)})
              </dt>
              <dd className="font-medium">{formatLkr(booking.rentalCharge)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Platform Service Fee</dt>
              <dd className="font-medium">{formatLkr(booking.serviceFee)}</dd>
            </div>
            <div className="flex justify-between text-emerald-700">
              <dt>Discount</dt>
              <dd className="font-medium">- {formatLkr(booking.discount)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Refundable Security Deposit</dt>
              <dd className="font-medium">{formatLkr(booking.deposit)}</dd>
            </div>
            <div className="flex justify-between border-t border-slate-300 pt-3 text-lg font-extrabold text-navy-900">
              <dt>Total Amount</dt>
              <dd>{formatLkr(booking.totalAmount)}</dd>
            </div>
          </dl>
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span>Status:</span>
            <StatusBadge status={booking.bookingStatus} />
            <StatusBadge status={booking.paymentStatus} />
          </div>
          <span>Local Academic Demo — IS 7108</span>
        </div>
      </div>
    </div>
  );
}
