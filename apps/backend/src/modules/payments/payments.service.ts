import crypto from 'node:crypto';
import type { PaymentMethod, PaymentStatus } from '@drivego/shared';
import { prisma } from '../../database/prisma.js';
import { AppError } from '../../utils/errors.js';
import { writeAuditLog } from '../../utils/audit.js';
import { expireStalePendingBookings } from '../availability/availability.service.js';

function generatePaymentReference(): string {
  const year = new Date().getUTCFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `PAY-${year}-${suffix}`;
}

/**
 * Per-booking promise mutex. Serializes every payment write for one booking
 * (new payments and admin verification) so the "already paid" / "pending
 * verification" checks cannot be raced by concurrent requests on SQLite.
 */
const bookingPaymentLocks = new Map<string, Promise<unknown>>();

async function withBookingPaymentLock<T>(bookingId: string, fn: () => Promise<T>): Promise<T> {
  const previous = bookingPaymentLocks.get(bookingId) || Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = previous.then(() => current);
  bookingPaymentLocks.set(bookingId, chained);

  await previous;
  try {
    return await fn();
  } finally {
    release();
    if (bookingPaymentLocks.get(bookingId) === chained) {
      bookingPaymentLocks.delete(bookingId);
    }
  }
}

const UNPAYABLE_BOOKING_STATUSES = ['CANCELLED', 'EXPIRED'];

export async function processSimulatedPayment(
  actor: { id: string; role: string },
  input: {
    bookingId: string;
    method: PaymentMethod;
    simulateOutcome: 'SUCCESS' | 'PENDING' | 'FAILED';
    idempotencyKey?: string;
    notes?: string;
  },
) {
  await expireStalePendingBookings();

  return withBookingPaymentLock(input.bookingId, () => processPaymentLocked(actor, input));
}

async function processPaymentLocked(
  actor: { id: string; role: string },
  input: {
    bookingId: string;
    method: PaymentMethod;
    simulateOutcome: 'SUCCESS' | 'PENDING' | 'FAILED';
    idempotencyKey?: string;
    notes?: string;
  },
) {
  const booking = await prisma.booking.findUnique({
    where: { id: input.bookingId },
    include: { payments: true },
  });

  if (!booking) {
    throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found.');
  }

  // Authorize BEFORE the idempotency lookup so a key can never reveal another customer's payment.
  if (actor.role !== 'ADMIN' && booking.customerId !== actor.id) {
    throw new AppError(403, 'FORBIDDEN', 'You can only pay for your own reservations.');
  }

  // Idempotency deduplication: a key may only replay a payment for the same booking.
  if (input.idempotencyKey) {
    const existingByKey = await prisma.payment.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
      include: { booking: true },
    });
    if (existingByKey) {
      if (existingByKey.bookingId !== booking.id) {
        throw new AppError(
          409,
          'IDEMPOTENCY_KEY_CONFLICT',
          'This idempotency key was already used for a different payment request.',
        );
      }
      return existingByKey;
    }
  }

  if (UNPAYABLE_BOOKING_STATUSES.includes(booking.bookingStatus)) {
    throw new AppError(
      409,
      'BOOKING_NOT_PAYABLE',
      `Cannot process payment for a ${booking.bookingStatus.toLowerCase()} booking.`,
    );
  }

  const alreadyPaid = booking.payments.some((p) => p.status === 'PAID');
  if (alreadyPaid || booking.paymentStatus === 'PAID') {
    throw new AppError(409, 'ALREADY_PAID', 'This booking has already been paid.');
  }

  if (booking.payments.some((p) => p.status === 'PENDING')) {
    throw new AppError(
      409,
      'PAYMENT_PENDING_VERIFICATION',
      'A payment for this booking is already awaiting admin verification.',
    );
  }

  const paymentStatus: PaymentStatus =
    input.simulateOutcome === 'SUCCESS'
      ? 'PAID'
      : input.simulateOutcome === 'PENDING'
        ? 'PENDING'
        : 'FAILED';

  const result = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.create({
      data: {
        bookingId: booking.id,
        paymentReference: generatePaymentReference(),
        idempotencyKey: input.idempotencyKey ?? null,
        amount: booking.totalAmount,
        method: input.method,
        status: paymentStatus,
        isDemoPayment: true,
        notes:
          input.notes ||
          `Local simulated ${input.method.replace(/_/g, ' ').toLowerCase()} (${paymentStatus})`,
      },
      include: {
        booking: {
          include: {
            vehicle: { select: { brand: true, model: true, registrationNumber: true } },
            customer: { select: { fullName: true, email: true } },
          },
        },
      },
    });

    if (paymentStatus === 'PAID') {
      await tx.booking.update({
        where: { id: booking.id },
        data: {
          bookingStatus:
            booking.bookingStatus === 'PENDING_PAYMENT' ? 'CONFIRMED' : booking.bookingStatus,
          paymentStatus: 'PAID',
          expiresAt: null,
        },
      });
    } else if (paymentStatus === 'PENDING') {
      // The customer has submitted payment: stop the reservation hold from
      // expiring while it waits for admin verification.
      await tx.booking.update({
        where: { id: booking.id },
        data: { expiresAt: null },
      });
    } else if (paymentStatus === 'FAILED') {
      await tx.booking.update({
        where: { id: booking.id },
        data: { paymentStatus: 'FAILED' },
      });
    }

    return payment;
  });

  await writeAuditLog({
    userId: actor.id,
    action: `PAYMENT_${paymentStatus}`,
    entityType: 'Payment',
    entityId: result.id,
    metadata: {
      bookingReference: booking.bookingReference,
      paymentReference: result.paymentReference,
      method: input.method,
      amount: booking.totalAmount,
    },
  });

  return result;
}

export async function listMyPayments(customerId: string) {
  return prisma.payment.findMany({
    where: { booking: { customerId } },
    include: {
      booking: {
        select: {
          id: true,
          bookingReference: true,
          bookingStatus: true,
          totalAmount: true,
          vehicle: { select: { brand: true, model: true, registrationNumber: true } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
}

export async function getPaymentByIdForActor(
  paymentId: string,
  actor: { id: string; role: string },
) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      booking: {
        include: {
          vehicle: { select: { brand: true, model: true, year: true, registrationNumber: true } },
          customer: { select: { id: true, fullName: true, email: true, phone: true } },
        },
      },
    },
  });

  if (!payment) {
    throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Payment record not found.');
  }

  if (actor.role !== 'ADMIN' && payment.booking.customerId !== actor.id) {
    throw new AppError(403, 'FORBIDDEN', 'You are not authorized to access this payment.');
  }

  return payment;
}

export async function listAllPaymentsAdmin() {
  return prisma.payment.findMany({
    include: {
      booking: {
        select: {
          id: true,
          bookingReference: true,
          bookingStatus: true,
          totalAmount: true,
          vehicle: { select: { brand: true, model: true, registrationNumber: true } },
          customer: { select: { fullName: true, email: true } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
}

export async function verifyPendingPaymentAdmin(paymentId: string, actorId: string) {
  const lookup = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: { bookingId: true },
  });
  if (!lookup) {
    throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Payment not found.');
  }

  return withBookingPaymentLock(lookup.bookingId, () =>
    verifyPendingPaymentLocked(paymentId, actorId),
  );
}

async function verifyPendingPaymentLocked(paymentId: string, actorId: string) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { booking: { include: { payments: true } } },
  });
  if (!payment) {
    throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Payment not found.');
  }
  if (payment.status !== 'PENDING') {
    throw new AppError(409, 'INVALID_PAYMENT_STATE', 'Only pending payments can be verified.');
  }
  if (UNPAYABLE_BOOKING_STATUSES.includes(payment.booking.bookingStatus)) {
    throw new AppError(
      409,
      'BOOKING_NOT_PAYABLE',
      `Cannot verify a payment for a ${payment.booking.bookingStatus.toLowerCase()} booking.`,
    );
  }
  const otherPaid = payment.booking.payments.some(
    (p) => p.id !== payment.id && p.status === 'PAID',
  );
  if (otherPaid || payment.booking.paymentStatus === 'PAID') {
    throw new AppError(409, 'ALREADY_PAID', 'This booking has already been paid.');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const p = await tx.payment.update({
      where: { id: paymentId },
      data: { status: 'PAID', notes: `${payment.notes || ''} [Verified by Admin]`.trim() },
    });
    await tx.booking.update({
      where: { id: payment.bookingId },
      data: {
        paymentStatus: 'PAID',
        bookingStatus:
          payment.booking.bookingStatus === 'PENDING_PAYMENT'
            ? 'CONFIRMED'
            : payment.booking.bookingStatus,
        expiresAt: null,
      },
    });
    return p;
  });

  await writeAuditLog({
    userId: actorId,
    action: 'PAYMENT_VERIFIED',
    entityType: 'Payment',
    entityId: paymentId,
    metadata: { bookingId: payment.bookingId },
  });

  return updated;
}
