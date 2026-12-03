# RESTful API Guide (`/api/v1`)

Base URL: `http://localhost:5000/api/v1`  
Interactive Swagger UI: `http://localhost:5000/api/docs`

## Standard Response Envelope
- **Success**: `{ "success": true, "data": ..., "meta": { ... }, "message": "..." }`
- **Error**: `{ "success": false, "error": { "code": "...", "message": "...", "details": ... } }`

## Key Endpoints

| Group | Method & Path | Auth / Role | Purpose |
| :--- | :--- | :--- | :--- |
| Health | `GET /health`, `GET /health/services` | Public | Liveness & REST/DB/SOAP dependency health |
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout` | Public / Auth | Session authentication (HTTP-only cookie) |
| Auth | `GET /auth/me`, `PATCH /auth/profile`, `PATCH /auth/password` | Auth | Profile & password updates |
| Vehicles | `GET /vehicles`, `GET /vehicles/:id`, `GET /categories` | Public | Fleet catalogue & categories |
| Vehicles | `POST/PUT/DELETE /vehicles`, `POST/PUT/DELETE /categories` | ADMIN | Fleet CRUD (safe soft-deactivation on delete) |
| Search | `GET /vehicles/search` | Public | Multi-criteria & date-aware search |
| Availability | `GET /availability`, `POST /availability/check` | Public | Half-open interval overlap verification |
| Pricing | `POST /pricing/quote`, `GET /pricing/policy` | Public | Consumes independent SOAP service on `:5001` |
| Bookings | `POST /bookings`, `GET /bookings/my`, `GET /bookings/:id`, `PATCH /bookings/:id/cancel` | Auth | Transactional reservations with double-booking guard |
| Payments | `POST /payments`, `GET /payments/my`, `GET /payments/:id` | Auth | Idempotent local payment simulation |
| Admin | `GET /admin/dashboard`, `GET /admin/bookings`, `PATCH /admin/bookings/:id/status` | ADMIN | Fleet stats & booking lifecycle |
| Admin | `GET /admin/customers`, `GET /admin/payments`, `GET/POST/PATCH /admin/maintenance`, `GET /admin/reports`, `GET /admin/audit-logs` | ADMIN | Full operations & audit trail |
