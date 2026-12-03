import { DEFAULT_CURRENCY, DEFAULT_TIMEZONE } from './constants.js';

/**
 * Formats integer minor units (e.g. 1250000 = LKR 12,500.00) for display.
 */
export function formatLkr(minorUnits: number): string {
  const major = minorUnits / 100;
  return `${DEFAULT_CURRENCY} ${major.toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Parses an ISO date or YYYY-MM-DD string into a UTC Date at midnight if date-only.
 */
export function parseUtcDate(input: string): Date {
  const trimmed = input.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed}T00:00:00.000Z`);
  }
  return new Date(trimmed);
}

/**
 * Calculates rental days using the half-open interval convention [pickupDate, returnDate).
 */
export function calculateRentalDays(pickupDate: Date, returnDate: Date): number {
  const diffMs = returnDate.getTime() - pickupDate.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Half-open interval overlap check:
 * requestedStart < existingEnd AND requestedEnd > existingStart
 */
export function intervalsOverlap(
  requestedStart: Date,
  requestedEnd: Date,
  existingStart: Date,
  existingEnd: Date,
): boolean {
  return requestedStart < existingEnd && requestedEnd > existingStart;
}

/**
 * Formats a UTC ISO timestamp in Asia/Colombo time for Sri Lankan users.
 */
export function formatColomboDateTime(iso: string | Date): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  return new Intl.DateTimeFormat('en-LK', {
    timeZone: DEFAULT_TIMEZONE,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatColomboDate(iso: string | Date): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  return new Intl.DateTimeFormat('en-LK', {
    timeZone: DEFAULT_TIMEZONE,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(date);
}
