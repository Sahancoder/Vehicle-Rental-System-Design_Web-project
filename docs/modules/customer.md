# Customer Portal Module

**Owner:** Yeshika | **Branch:** `feature/customer`

This module gives logged-in customers a dashboard of their own rentals and a page to manage their profile.

## Endpoint

| Method and path | Login needed | Role | Purpose |
|---|---|---|---|
| `GET /api/v1/customer/dashboard` | Yes | `CUSTOMER` | Summary of the customer's own bookings and payments |

Example response (amounts are in LKR cents):

```json
{
  "success": true,
  "data": {
    "totalBookings": 2,
    "upcomingBookings": 1,
    "completedBookings": 1,
    "totalSpent": 6000000,
    "recentBookings": [{ "bookingReference": "...", "bookingStatus": "CONFIRMED", "vehicle": { "brand": "Toyota", "model": "Aqua" } }]
  }
}
```

| Field | How it is calculated |
|---|---|
| `totalBookings` | All bookings of the customer |
| `upcomingBookings` | Bookings in `PENDING_PAYMENT`, `CONFIRMED` or `ACTIVE` |
| `completedBookings` | Bookings in `COMPLETED` |
| `totalSpent` | Sum of payments with status `PAID` |
| `recentBookings` | The 5 newest bookings, with vehicle details |

Before counting, unpaid bookings whose payment time has run out are marked `EXPIRED`, so the numbers are always current.

## Frontend pages

- **Dashboard** (`CustomerDashboardPage.tsx`) shows 4 summary cards and the recent reservations list.
- **Profile** (`CustomerProfilePage.tsx`) lets the customer change their name, phone and password. It uses `PATCH /api/v1/auth/profile` and `PATCH /api/v1/auth/password` from the Auth module. The email address cannot be changed.

## How customers can only see and manage their own data

1. **The server knows who you are from the session.** After login, the user ID is stored in a server-side session. The browser only holds an HTTP-only cookie (`drivego.sid`) that JavaScript cannot read or change.
2. **Every request is checked again.** `requireAuth` loads the user from the database on each request. A missing session returns `401`. A deleted or suspended account is also rejected, even if its session is still open.
3. **Customers only.** `requireRole('CUSTOMER')` returns `403` to any other role, such as an admin.
4. **The ID never comes from the request.** The dashboard uses `req.currentUser.id` from the session. It never reads a customer ID from the URL, query string or body. Sending `?customerId=<someone else>` has no effect.
5. **Every database query is filtered by owner.** Bookings use `where: { customerId }`. Payments use `where: { booking: { customerId } }`, so a payment is only counted if its booking belongs to the customer.
6. **Single bookings are checked too.** When a customer opens or cancels one booking (Bookings module), the server rejects it with `403` if `booking.customerId` is not the logged-in user.
7. **Personal details.** The profile and password endpoints only ever update the logged-in user. Changes need a valid CSRF token, and the password change needs the current password.

## Main errors

| Status | Code | Meaning |
|---|---|---|
| 401 | `UNAUTHORIZED` | Not logged in, or the account is suspended |
| 403 | `FORBIDDEN` | Logged in, but not a customer |

## Tests

- Unit: `tests/unit/customer/customer.service.test.ts` (how the summary numbers are calculated)
- Integration: `tests/integration/customer.test.ts` (401 without login, 403 for an admin, the correct totals, and that one customer cannot see another customer's data)

Run only these tests with `npx vitest run customer`. Run every test with `npm test`.
