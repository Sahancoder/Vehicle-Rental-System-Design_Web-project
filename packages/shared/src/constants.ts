export const USER_ROLES = ['ADMIN', 'CUSTOMER'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = ['ACTIVE', 'SUSPENDED'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const VEHICLE_STATUSES = ['ACTIVE', 'MAINTENANCE', 'INACTIVE'] as const;
export type VehicleStatus = (typeof VEHICLE_STATUSES)[number];

export const TRANSMISSIONS = ['AUTOMATIC', 'MANUAL'] as const;
export type Transmission = (typeof TRANSMISSIONS)[number];

export const FUEL_TYPES = ['PETROL', 'DIESEL', 'HYBRID', 'ELECTRIC'] as const;
export type FuelType = (typeof FUEL_TYPES)[number];

export const BOOKING_STATUSES = [
  'PENDING_PAYMENT',
  'CONFIRMED',
  'ACTIVE',
  'COMPLETED',
  'CANCELLED',
  'EXPIRED',
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const PAYMENT_STATUSES = ['PENDING', 'PAID', 'FAILED', 'REFUNDED'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_METHODS = ['CASH', 'ONLINE_DEMO', 'BANK_TRANSFER_DEMO'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const MAINTENANCE_STATUSES = ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const;
export type MaintenanceStatus = (typeof MAINTENANCE_STATUSES)[number];

export const SRI_LANKA_LOCATIONS = [
  'Colombo City Office (Colombo 03)',
  'Bandaranaike International Airport (Katunayake)',
  'Kandy City Centre',
  'Galle Fort Branch',
  'Ratnapura Town Hub',
  'Belihuloya (SUSL Junction)',
  'Negombo Beach Road',
] as const;

/**
 * Valid booking lifecycle state transitions:
 * PENDING_PAYMENT -> CONFIRMED | CANCELLED | EXPIRED
 * CONFIRMED       -> ACTIVE | CANCELLED
 * ACTIVE          -> COMPLETED
 */
export const ALLOWED_BOOKING_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  PENDING_PAYMENT: ['CONFIRMED', 'CANCELLED', 'EXPIRED'],
  CONFIRMED: ['ACTIVE', 'CANCELLED'],
  ACTIVE: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
  EXPIRED: [],
};

export const ACTIVE_BLOCKING_BOOKING_STATUSES: BookingStatus[] = [
  'PENDING_PAYMENT',
  'CONFIRMED',
  'ACTIVE',
];

export const ACTIVE_BLOCKING_MAINTENANCE_STATUSES: MaintenanceStatus[] = [
  'SCHEDULED',
  'IN_PROGRESS',
];

export const DEFAULT_CURRENCY = 'LKR';
export const DEFAULT_TIMEZONE = 'Asia/Colombo';
