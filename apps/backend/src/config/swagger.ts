export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'DriveGo Vehicle Rental System API',
    version: '1.0.0',
    description:
      'RESTful Web Service API for DriveGo (Sabaragamuwa University of Sri Lanka - IS 7108 Web Service Technology). Consumes the independent SOAP RentalPricingService on port 5001.',
  },
  servers: [
    { url: 'http://localhost:5000/api/v1', description: 'Localhost REST API v1' },
  ],
  tags: [
    { name: 'Health', description: 'Service and dependency health checks' },
    { name: 'Auth', description: 'Session-based authentication & profile management' },
    { name: 'Vehicles', description: 'Vehicle fleet & category management' },
    { name: 'Search', description: 'Multi-criteria vehicle search & filtering' },
    { name: 'Availability', description: 'Date-range availability checks (half-open interval)' },
    { name: 'Pricing (SOAP)', description: 'Authoritative rental pricing via independent SOAP service' },
    { name: 'Bookings', description: 'Transactional reservation lifecycle' },
    { name: 'Payments', description: 'Local simulated payments & receipts' },
    { name: 'Admin', description: 'Fleet administration, maintenance, reports & audit logs' },
  ],
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'REST API liveness check',
        responses: { '200': { description: 'Service is UP' } },
      },
    },
    '/health/services': {
      get: {
        tags: ['Health'],
        summary: 'Aggregated health check for REST, SQLite DB, and SOAP service',
        responses: {
          '200': { description: 'All services UP' },
          '503': { description: 'One or more dependent services DOWN' },
        },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new customer account',
        responses: {
          '201': { description: 'Customer registered and session started' },
          '409': { description: 'Email already exists' },
          '422': { description: 'Validation error' },
        },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Authenticate with email and password (sets HTTP-only session cookie)',
        responses: {
          '200': { description: 'Authenticated' },
          '401': { description: 'Invalid credentials' },
        },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Destroy active server-side session',
        responses: { '200': { description: 'Logged out' } },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get current authenticated user and CSRF token',
        responses: {
          '200': { description: 'Current user returned' },
          '401': { description: 'Not authenticated' },
        },
      },
    },
    '/vehicles': {
      get: {
        tags: ['Vehicles'],
        summary: 'List vehicles with pagination',
        responses: { '200': { description: 'Paginated vehicle list' } },
      },
      post: {
        tags: ['Vehicles'],
        summary: 'Create a new vehicle (ADMIN only)',
        responses: { '201': { description: 'Vehicle created' }, '403': { description: 'Forbidden' } },
      },
    },
    '/vehicles/search': {
      get: {
        tags: ['Search'],
        summary: 'Search and filter vehicles by category, brand, price, transmission, fuel, seats, and dates',
        responses: { '200': { description: 'Filtered vehicles returned' } },
      },
    },
    '/vehicles/{id}': {
      get: {
        tags: ['Vehicles'],
        summary: 'Get single vehicle details',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Vehicle details' }, '404': { description: 'Not found' } },
      },
    },
    '/categories': {
      get: {
        tags: ['Vehicles'],
        summary: 'List vehicle categories',
        responses: { '200': { description: 'Categories list' } },
      },
    },
    '/availability': {
      get: {
        tags: ['Availability'],
        summary: 'List all available vehicles for a pickup/return date window',
        responses: { '200': { description: 'Available vehicles' } },
      },
    },
    '/availability/check': {
      post: {
        tags: ['Availability'],
        summary: 'Check real-time availability of a specific vehicle',
        responses: { '200': { description: 'Availability status returned' } },
      },
    },
    '/pricing/quote': {
      post: {
        tags: ['Pricing (SOAP)'],
        summary: 'Calculate authoritative rental quote by invoking SOAP RentalPricingService',
        responses: {
          '200': { description: 'Quote calculated via SOAP' },
          '503': { description: 'SOAP pricing service unavailable' },
        },
      },
    },
    '/bookings': {
      post: {
        tags: ['Bookings'],
        summary: 'Create a new reservation with transactional double-booking protection',
        responses: {
          '201': { description: 'Booking created in PENDING_PAYMENT state' },
          '409': { description: 'Booking or maintenance overlap conflict' },
        },
      },
    },
    '/bookings/my': {
      get: {
        tags: ['Bookings'],
        summary: 'List authenticated customer bookings',
        responses: { '200': { description: 'Customer bookings' } },
      },
    },
    '/bookings/{id}/cancel': {
      patch: {
        tags: ['Bookings'],
        summary: 'Cancel an eligible booking and release vehicle availability',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Booking cancelled' } },
      },
    },
    '/payments': {
      post: {
        tags: ['Payments'],
        summary: 'Process a local simulated payment (supports idempotencyKey)',
        responses: { '201': { description: 'Simulated payment recorded' } },
      },
    },
    '/admin/dashboard': {
      get: {
        tags: ['Admin'],
        summary: 'Database-driven fleet, booking, and revenue statistics (ADMIN only)',
        responses: { '200': { description: 'Admin dashboard metrics' } },
      },
    },
    '/admin/reports': {
      get: {
        tags: ['Admin'],
        summary: 'Aggregated booking, payment, and vehicle reports (ADMIN only)',
        responses: { '200': { description: 'Reports data' } },
      },
    },
    '/admin/audit-logs': {
      get: {
        tags: ['Admin'],
        summary: 'Recent security and operational audit logs (ADMIN only)',
        responses: { '200': { description: 'Audit logs' } },
      },
    },
  },
};
