# Vehicle Search

The vehicle search endpoint and catalogue UI are owned by the Search & Filtering module.

## Endpoint

`GET /api/v1/vehicles/search`

The endpoint returns active vehicles matching all supplied filters. A keyword (`q`) matches
brand, model, description, or registration number; `brand` can be used as an additional,
separate brand criterion.

| Query parameter | Meaning |
| --- | --- |
| `q` | Keyword across vehicle text fields |
| `brand` | Brand substring |
| `categoryId` | Exact vehicle category |
| `transmission` | Transmission enum, case-insensitive input |
| `fuelType` | Fuel type enum, case-insensitive input |
| `seatingCapacity` | Minimum number of seats |
| `minPrice`, `maxPrice` | Inclusive daily-rate bounds in the backend's stored currency units |
| `pickupDate`, `returnDate` | Rental interval; both dates must be supplied |
| `sortBy` | `dailyRate_asc` (default), `dailyRate_desc`, `year_desc`, or `seats_desc` |
| `page`, `limit` | Pagination; limit is capped at 50 |

When dates are supplied, the endpoint validates the date range and excludes vehicles with
blocking bookings or maintenance that overlap the requested interval. Intervals use
`requestedStart < existingEnd && requestedEnd > existingStart`, so rentals that meet exactly
at an endpoint do not overlap.

<!-- Keep this guidance aligned with the route registration in the backend app. -->
Register `/vehicles/search` before `/vehicles/:id` in Express. Otherwise, the parameterized
vehicle route can consume the literal `search` segment as an ID.

The catalogue converts entered LKR amounts to the backend's stored currency units before
requesting the endpoint. Search results are paginated by the API; the catalogue requests 24
vehicles per search.
