import { z } from 'zod';
import {
  BOOKING_STATUSES,
  FUEL_TYPES,
  MAINTENANCE_STATUSES,
  PAYMENT_METHODS,
  TRANSMISSIONS,
  VEHICLE_STATUSES,
} from './constants.js';

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
  phone: z
    .string()
    .trim()
    .min(9, 'Phone number must be at least 9 characters')
    .max(20)
    .regex(/^[+0-9\s-]+$/, 'Phone number contains invalid characters'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72)
    .regex(/[A-Z]/, 'Password must include an uppercase letter')
    .regex(/[a-z]/, 'Password must include a lowercase letter')
    .regex(/[0-9]/, 'Password must include a number'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone: z
    .string()
    .trim()
    .min(9)
    .max(20)
    .regex(/^[+0-9\s-]+$/, 'Phone number contains invalid characters'),
});

export const updatePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(72)
    .regex(/[A-Z]/, 'Must include an uppercase letter')
    .regex(/[a-z]/, 'Must include a lowercase letter')
    .regex(/[0-9]/, 'Must include a number'),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().min(5).max(300),
});

export const vehicleSchema = z.object({
  categoryId: z.string().min(1, 'Category is required'),
  registrationNumber: z.string().trim().min(4).max(20).toUpperCase(),
  brand: z.string().trim().min(2).max(50),
  model: z.string().trim().min(1).max(60),
  year: z.coerce.number().int().min(2000).max(2030),
  description: z.string().trim().min(10).max(1000),
  transmission: z.enum(TRANSMISSIONS),
  fuelType: z.enum(FUEL_TYPES),
  seatingCapacity: z.coerce.number().int().min(2).max(25),
  dailyRate: z.coerce.number().int().positive('Daily rate must be positive'),
  securityDeposit: z.coerce.number().int().nonnegative('Deposit cannot be negative'),
  imageUrl: z.string().trim().min(1, 'Image URL is required'),
  status: z.enum(VEHICLE_STATUSES).default('ACTIVE'),
});

export const availabilityCheckSchema = z.object({
  vehicleId: z.string().min(1, 'Vehicle ID is required'),
  pickupDate: z.string().min(1, 'Pickup date is required'),
  returnDate: z.string().min(1, 'Return date is required'),
});

export const pricingQuoteSchema = z.object({
  vehicleId: z.string().min(1, 'Vehicle ID is required'),
  pickupDate: z.string().min(1, 'Pickup date is required'),
  returnDate: z.string().min(1, 'Return date is required'),
  promoCode: z.string().trim().max(30).optional(),
  includeSoapTrace: z.boolean().optional(),
});

export const createBookingSchema = z.object({
  vehicleId: z.string().min(1, 'Vehicle ID is required'),
  pickupDate: z.string().min(1, 'Pickup date is required'),
  returnDate: z.string().min(1, 'Return date is required'),
  pickupLocation: z.string().trim().min(3).max(120),
  returnLocation: z.string().trim().min(3).max(120),
  promoCode: z.string().trim().max(30).optional(),
});

export const updateBookingStatusSchema = z.object({
  bookingStatus: z.enum(BOOKING_STATUSES),
  notes: z.string().trim().max(300).optional(),
});

export const createPaymentSchema = z.object({
  bookingId: z.string().min(1, 'Booking ID is required'),
  method: z.enum(PAYMENT_METHODS),
  simulateOutcome: z.enum(['SUCCESS', 'PENDING', 'FAILED']).default('SUCCESS'),
  idempotencyKey: z.string().trim().min(8).max(100).optional(),
  notes: z.string().trim().max(250).optional(),
});

export const maintenanceSchema = z.object({
  vehicleId: z.string().min(1, 'Vehicle ID is required'),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().min(1, 'End date is required'),
  reason: z.string().trim().min(4).max(300),
  status: z.enum(MAINTENANCE_STATUSES).default('SCHEDULED'),
});
