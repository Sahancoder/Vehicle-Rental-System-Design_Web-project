# Availability Module

The availability module powers the vehicle date search and checks whether a
specific vehicle can be rented for a requested period. Availability considers
the vehicle's active status, blocking bookings, and scheduled or in-progress
maintenance.

## Endpoints

### `GET /api/v1/availability`

Returns active vehicles that have no overlapping blocking booking or maintenance
window. Both query parameters are required:

```text
GET /api/v1/availability?pickupDate=YYYY-MM-DD&returnDate=YYYY-MM-DD
```

The response data includes normalized UTC pickup and return dates, the rental
duration in days, the result count, and matching vehicles.

### `POST /api/v1/availability/check`

Checks one vehicle. Send a JSON body:

```json
{
  "vehicleId": "vehicle-id",
  "pickupDate": "YYYY-MM-DD",
  "returnDate": "YYYY-MM-DD"
}
```

The response includes `available`, normalized dates, rental duration, and
conflict counts. An unavailable vehicle includes a reason when one can be
identified.

## Date validation

Dates must be valid calendar dates. Pickup must not be in the past, must precede
the return date, and the rental must be between 1 and 365 days. Validation is
performed server-side for both endpoints; the browser's date input constraints
are only a usability aid.

## Conflict intervals

Bookings and maintenance windows use half-open intervals: the start is included
and the end is excluded. Two periods overlap exactly when

```text
requestedStart < existingEnd AND requestedEnd > existingStart
```

Consequently, a rental ending on the date another rental starts is back-to-back,
not overlapping. For example, `[June 10, June 14)` and `[June 14, June 17)` do
not conflict. The same rule is applied to maintenance windows, so a rental may
begin when maintenance ends or end when maintenance begins.

Pending-payment bookings whose expiry has passed are expired before availability
is calculated. Pending-payment, confirmed, and active bookings block dates;
scheduled and in-progress maintenance blocks dates.
