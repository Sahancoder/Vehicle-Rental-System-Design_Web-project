import type {
  BookingStatus,
  FuelType,
  MaintenanceStatus,
  PaymentMethod,
  PaymentStatus,
  Transmission,
  UserRole,
  UserStatus,
  VehicleStatus,
} from './constants.js';

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta?: PaginationMeta;
  message?: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, string[]> | unknown;
  };
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PublicUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
}

export interface VehicleCategoryDto {
  id: string;
  name: string;
  description: string;
  vehicleCount?: number;
}

export interface VehicleImageDto {
  id: string;
  imageUrl: string;
  displayOrder: number;
}

export interface VehicleDto {
  id: string;
  categoryId: string;
  category?: VehicleCategoryDto;
  registrationNumber: string;
  brand: string;
  model: string;
  year: number;
  description: string;
  transmission: Transmission;
  fuelType: FuelType;
  seatingCapacity: number;
  dailyRate: number; // integer minor units (LKR cents)
  securityDeposit: number; // integer minor units (LKR cents)
  imageUrl: string;
  images?: VehicleImageDto[];
  status: VehicleStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PricingQuoteDto {
  vehicleId: string;
  vehicleLabel: string;
  pickupDate: string;
  returnDate: string;
  rentalDays: number;
  dailyRate: number;
  rentalCharge: number;
  serviceFee: number;
  discount: number;
  discountReason: string;
  deposit: number;
  totalAmount: number;
  currency: string;
  source: 'SOAP_SERVICE';
  soapOperation: string;
  soapDurationMs: number;
  soapRequestXml?: string;
  soapResponseXml?: string;
}

export interface AvailabilityResultDto {
  vehicleId: string;
  available: boolean;
  pickupDate: string;
  returnDate: string;
  rentalDays: number;
  reason?: string;
  conflictingBookingCount: number;
  conflictingMaintenanceCount: number;
}

export interface BookingDto {
  id: string;
  bookingReference: string;
  customerId: string;
  customer?: Pick<PublicUser, 'id' | 'fullName' | 'email' | 'phone'>;
  vehicleId: string;
  vehicle?: Pick<
    VehicleDto,
    'id' | 'brand' | 'model' | 'year' | 'registrationNumber' | 'imageUrl' | 'transmission' | 'fuelType'
  >;
  pickupDate: string;
  returnDate: string;
  rentalDays: number;
  pickupLocation: string;
  returnLocation: string;
  dailyRateSnapshot: number;
  rentalCharge: number;
  serviceFee: number;
  discount: number;
  deposit: number;
  totalAmount: number;
  bookingStatus: BookingStatus;
  paymentStatus: PaymentStatus;
  expiresAt?: string | null;
  payments?: PaymentDto[];
  createdAt: string;
  updatedAt: string;
}

export interface PaymentDto {
  id: string;
  bookingId: string;
  booking?: Pick<BookingDto, 'id' | 'bookingReference' | 'bookingStatus' | 'totalAmount'> & {
    vehicle?: { brand: string; model: string; registrationNumber: string };
    customer?: { fullName: string; email: string };
  };
  paymentReference: string;
  idempotencyKey?: string | null;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  isDemoPayment: boolean;
  notes?: string | null;
  createdAt: string;
}

export interface MaintenanceDto {
  id: string;
  vehicleId: string;
  vehicle?: Pick<VehicleDto, 'id' | 'brand' | 'model' | 'registrationNumber'>;
  startDate: string;
  endDate: string;
  reason: string;
  status: MaintenanceStatus;
  createdAt: string;
}

export interface AuditLogDto {
  id: string;
  userId?: string | null;
  user?: { id: string; fullName: string; email: string; role: string } | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
}

export interface AdminDashboardDto {
  stats: {
    totalVehicles: number;
    activeVehicles: number;
    currentlyRentedVehicles: number;
    maintenanceVehicles: number;
    totalCustomers: number;
    pendingBookings: number;
    confirmedBookings: number;
    completedBookings: number;
    simulatedRevenue: number;
  };
  monthlyTrends: Array<{ month: string; bookings: number; revenue: number }>;
  categoryDistribution: Array<{ category: string; count: number }>;
  recentReservations: BookingDto[];
}
