# Bookings Module

Kaumadi owns the booking checkout flow, customer booking views, cancellation,
reservation expiry, and booking lifecycle transitions.

## Booking flow

1. Checkout collects a vehicle, pickup and return dates, and pickup and return
   locations.
2. The backend obtains an authoritative quote from the pricing service and
   validates the requested rental period.
3. The backend serializes reservation attempts for the same vehicle, then
   checks the vehicle, overlapping bookings, and maintenance windows inside a
   Prisma transaction before creating a `PENDING_PAYMENT` booking.
4. The customer can view their bookings and booking details, then complete a
   simulated payment. Payment processing is owned by the payments module.
5. Customers can cancel bookings while the current lifecycle state allows it.

## Lifecycle and expiry

Allowed transitions are defined by `ALLOWED_BOOKING_TRANSITIONS` in the shared
contracts:

- `PENDING_PAYMENT` → `CONFIRMED`, `CANCELLED`, or `EXPIRED`
- `CONFIRMED` → `ACTIVE` or `CANCELLED`
- `ACTIVE` → `COMPLETED`
- `COMPLETED`, `CANCELLED`, and `EXPIRED` are terminal states

The backend assigns pending reservations an expiry time using
`PENDING_BOOKING_EXPIRY_MINUTES`. Booking and availability reads expire pending
reservations whose expiry time has passed, changing their status to `EXPIRED`;
these reservations no longer block the vehicle's dates.

## Concurrency protection

`bookings.service.ts` maintains a promise mutex per vehicle in the backend
process. Reservation attempts for that vehicle wait in order. Within the
Prisma transaction, the service checks for overlapping bookings and
maintenance windows using half-open date intervals, then inserts the booking
only when there are no conflicts. This prevents simultaneous requests handled
by the same backend process from reserving overlapping dates.

The integration test in
`tests/integration/rest-and-concurrency.test.ts` sends two simultaneous
requests for the same vehicle and dates and verifies that one succeeds with
`201` while the other receives `409`.

## API routes

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/api/v1/bookings` | Create a pending reservation |
| `GET` | `/api/v1/bookings/my` | List the signed-in customer's bookings |
| `GET` | `/api/v1/bookings/:id` | Read a booking (owner or admin) |
| `PATCH` | `/api/v1/bookings/:id/cancel` | Cancel a booking when permitted |
| `GET` | `/api/v1/admin/bookings` | List bookings (admin only) |
| `PATCH` | `/api/v1/admin/bookings/:id/status` | Apply an allowed lifecycle transition (admin only) |

## Main implementation files

- Backend: `apps/backend/src/modules/bookings/`
- Frontend: `apps/frontend/src/modules/bookings/`
- Unit tests: `tests/unit/bookings/`
- Integration tests: `tests/integration/bookings.test.ts`
