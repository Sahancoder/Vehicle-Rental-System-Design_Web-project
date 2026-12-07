# Admin dashboard, fleet operations and reports

Naveen owns this module on `feature/admin`. On Windows, `scripts/members/09-naveen-admin.bat` selects the existing member workflow. Sign in with an admin account and open `/admin`.

## Admin APIs

Paths below are relative to `/api/v1`. Admin routes and fleet writes require an active administrator session. Mutations use the project's session and CSRF middleware.

| Method and path                                                     | Operation                                                                                 |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `GET /admin/dashboard`                                              | Dashboard KPIs, six monthly buckets, category counts and the eight newest reservations    |
| `GET /admin/customers`                                              | Customer profiles and booking counts                                                      |
| `PATCH /admin/customers/:id/status`                                 | Set a customer to `ACTIVE` or `SUSPENDED`                                                 |
| `GET /admin/maintenance`                                            | Maintenance history and vehicle details                                                   |
| `POST /admin/maintenance`                                           | Create a record using `vehicleId`, `startDate`, `endDate`, `reason` and optional `status` |
| `PATCH /admin/maintenance/:id/status`                               | Set maintenance status using a `status` field                                             |
| `GET /admin/reports`                                                | Booking status, payment method and status, and vehicle reservation totals                 |
| `GET /admin/audit-logs?limit=30`                                    | Recent events and actors. The default is 50 and the supported range is 1–100.             |
| `GET /vehicles`, `POST /vehicles`, `PUT/DELETE /vehicles/:id`       | List, create, edit and remove or deactivate vehicles                                      |
| `GET /categories`, `POST /categories`, `PUT/DELETE /categories/:id` | List and manage categories                                                                |
| `GET /admin/bookings`, `PATCH /admin/bookings/:id/status`           | Review reservations and update the booking lifecycle                                      |
| `GET /admin/payments`, `PATCH /admin/payments/:id/verify`           | Review payment records and verify pending demo payments                                   |

## How each dashboard value is calculated

Each dashboard request reads SQLite through Prisma. It first runs the existing expiration sweep for stale `PENDING_PAYMENT` bookings and then reads the dashboard data in one transaction. Recharts gets its values directly from the API response. The UI uses fixed colors and labels.

| Dashboard value           | Live calculation                                                                                                                                             |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Total Vehicles            | Group Vehicle rows by status using Prisma `groupBy` and add the group counts.                                                                                |
| Active Fleet              | Read the `ACTIVE` Vehicle group count. This counts vehicles in active fleet status, including those currently rented.                                        |
| Currently Rented          | Count Vehicle rows with at least one related Booking whose `bookingStatus` is `ACTIVE`. Each vehicle contributes at most one.                                |
| In Maintenance            | Read the `MAINTENANCE` Vehicle group count.                                                                                                                  |
| Customers                 | Count User rows with `role = CUSTOMER`, including suspended customers.                                                                                       |
| Pending Bookings          | Read the `PENDING_PAYMENT` Booking group count after the expiration sweep.                                                                                   |
| Confirmed Bookings        | Read the `CONFIRMED` Booking group count.                                                                                                                    |
| Completed Bookings        | Read the `COMPLETED` Booking group count.                                                                                                                    |
| Simulated Revenue         | Sum `Payment.amount` for rows with `status = PAID` and `isDemoPayment = true`. This is a gross sum of stored paid demo records.                              |
| Monthly Bookings          | Count Booking rows by `createdAt` in the current UTC calendar month and the preceding five, across all booking statuses.                                     |
| Monthly Simulated Revenue | Sum paid demo Payment amounts by `Payment.createdAt` in the same UTC months. For payments verified later, the month reflects the recorded creation date.     |
| Fleet by Category         | Read each `VehicleCategory` with Prisma's relation `_count.vehicles`. The API includes zero-vehicle categories and the pie draws slices for positive counts. |
| Recent Reservations       | Read the eight newest Booking rows by `createdAt` with selected customer and vehicle fields.                                                                 |

Monthly windows include the first instant of the month and end just before the first instant of the following month. Months with zero matching rows are returned. Amounts stay in integer LKR minor units through storage and aggregation. The frontend formats them as LKR with two decimal places in the KPI and chart tooltip.

## Maintenance and reports

Maintenance uses half-open date ranges. Scheduled and in-progress records reject overlapping pending, confirmed or active reservations. Starting maintenance also rejects vehicles with an active rental. An in-progress record moves an active vehicle to `MAINTENANCE`. Leaving the last in-progress record returns a vehicle from `MAINTENANCE` to `ACTIVE`. Deactivated vehicles retain their inactive status. The maintenance change, any fleet status update, and the audit event commit in one transaction.

Reports group bookings by status and payments by method and status. Each group includes a row count and sum. The five vehicles with the most reservations are ranked by booking count across all statuses. The existing `topVehicles[].revenue` response field is the sum of their booked amounts and is displayed as such. The audit feed reads stored events newest first, includes actor details where available, and decodes JSON metadata.

Run the admin tests from the repository root after installing dependencies and generating Prisma Client.

```sh
npm run prisma:generate
npm run build:shared
npm test -- tests/unit/admin tests/integration/admin.test.ts
```

The integration suite applies migrations to a temporary SQLite database and exercises the real Express routes without using demo data.
