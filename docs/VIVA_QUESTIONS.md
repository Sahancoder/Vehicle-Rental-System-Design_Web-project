# Module-Specific Viva Questions (All 10 Members)

1. **Team Lead (`feature/core`)**: How does the npm-workspaces monorepo isolate module boundaries while sharing Zod schemas and TypeScript contracts? How does Vite proxying avoid CORS and cookie issues on localhost?
2. **Pasandhi (`feature/auth`)**: Why are HTTP-only session cookies with `PrismaSessionStore` preferred over `localStorage` tokens? How do session regeneration and CSRF validation work?
3. **Ashan (`feature/vehicles`)**: Why does `DELETE /api/v1/vehicles/:id` perform soft-deactivation (`status = INACTIVE`) when historical bookings exist instead of hard-deleting the row?
4. **Dasini (`feature/search`)**: Why must `/api/v1/vehicles/search` be registered before `/api/v1/vehicles/:id` in Express? How are date filters combined with keyword and price filters?
5. **Dilini (`feature/availability`)**: Explain the half-open interval formula `requestedStart < existingEnd AND requestedEnd > existingStart` and why adjacent back-to-back bookings are allowed.
6. **Kaumadi (`feature/bookings`)**: How does `bookings.service.ts` prevent double-booking when two customers submit simultaneous requests for the same vehicle? What happens to abandoned `PENDING_PAYMENT` bookings?
7. **Maneka (`feature/pricing`)**: Trace the full data path from React → `/api/v1/pricing/quote` → `soapClient.ts` → `RentalPricingService` (port 5001) → XML response. Why does the backend ignore client-submitted daily rates?
8. **Narmada (`feature/payments`)**: How does `idempotencyKey` prevent duplicate payment records? Why are online payments explicitly marked as local demonstrations?
9. **Naveen (`feature/admin`)**: How are Admin Dashboard KPIs, monthly trends, and category distributions aggregated directly from SQLite? How do maintenance status updates synchronize with vehicle status?
10. **Yeshika (`feature/customer`)**: How does the backend guarantee a customer cannot view another customer's bookings, payments, or receipts?
