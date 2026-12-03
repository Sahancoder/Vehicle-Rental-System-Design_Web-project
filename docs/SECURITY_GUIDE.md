# Security Guide

- **Password Security**: `bcryptjs` (10 salt rounds); plaintext passwords are never stored or returned.
- **Session Management**: HTTP-only `drivego.sid` cookies backed by a persistent SQLite `Session` table via `PrismaSessionStore`; session regeneration on login/registration; no tokens stored in `localStorage`.
- **RBAC & Ownership**: Backend `requireAuth` and `requireRole('ADMIN')` middleware enforce authorization; customers can only read/cancel/pay their own bookings.
- **CSRF & Rate Limiting**: `csrfProtection` middleware validates `X-CSRF-Token` / `X-Requested-With`; `express-rate-limit` protects `/auth/login` and `/auth/register`.
- **SOAP XML Hardening**: Rejects `<!DOCTYPE` and `<!ENTITY` declarations (XXE prevention) and enforces a 64KB payload ceiling.
- **Price Integrity**: Backend always loads vehicle rates from SQLite and recalculates totals via SOAP; client-submitted totals are ignored.
- **Zero Committed Secrets**: `.env`, `*.db`, `.local/`, and `.runtime/` are strictly Git-ignored and blocked by `COMMIT.bat`.
