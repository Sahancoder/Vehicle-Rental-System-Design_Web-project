# Authentication Module

**Owner:** Pasandhi | **Branch:** `feature/auth`

This module lets customers register, log in, log out, and manage their profile and password.

## Endpoints

All paths start with `/api/v1/auth`.

| Method and path | Login needed | Purpose |
|---|---|---|
| `POST /register` | No | Create a customer account and log in |
| `POST /login` | No | Log in |
| `POST /logout` | Yes | End the current session |
| `GET /me` | Yes | Get the logged-in user and CSRF token |
| `PATCH /profile` | Yes | Change name and phone |
| `PATCH /password` | Yes | Change password |

## Security

- **Password hashing:** Passwords are hashed with `bcryptjs` (10 salt rounds). Plain passwords are never stored or returned.
- **Fixed role:** Registration always creates a `CUSTOMER`, even if the request asks for another role.
- **Session cookie:** `drivego.sid` is HTTP-only, so page JavaScript cannot read it.
- **Session storage:** `PrismaSessionStore` keeps sessions in SQLite, so they survive a server restart.
- **Session regeneration:** Login and registration create a new session ID. This stops session fixation attacks.
- **CSRF:** Logged-in requests that change data need a valid `X-CSRF-Token`, or the `X-Requested-With: XMLHttpRequest` header used by API clients.
- **Login and registration limit:** 30 attempts per IP address every 15 minutes, shared by both endpoints.
- **Password change limit:** 10 failed attempts per user every 15 minutes.
- **Password change:** The new password must be different. All other devices of that user are logged out.
- **Suspended accounts:** The suspended message is shown only after a correct password.

## Main errors

| Status | Code | Meaning |
|---|---|---|
| 400 | `INVALID_PASSWORD` | Current password is wrong |
| 400 | `PASSWORD_UNCHANGED` | New password matches the current one |
| 401 | `INVALID_CREDENTIALS` | Email or password is wrong |
| 401 | `UNAUTHORIZED` | Login is required |
| 403 | `ACCOUNT_SUSPENDED` | Account is suspended |
| 403 | `CSRF_INVALID` | CSRF check failed |
| 409 | `EMAIL_EXISTS` | Email is already registered |
| 422 | `VALIDATION_ERROR` | Input is not valid |
| 429 | `RATE_LIMITED` | Too many attempts |

## Tests

- Unit: `tests/unit/auth/auth.service.test.ts`
- Integration: `tests/integration/auth.test.ts`

Run only these tests with `npx vitest run auth`. Run every test with `npm test`.
