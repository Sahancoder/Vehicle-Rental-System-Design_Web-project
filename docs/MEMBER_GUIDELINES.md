# DriveGo — Individual Guidelines for All 10 Team Members

**University:** Sabaragamuwa University of Sri Lanka | **Faculty of Computing**  
**Module:** IS 7108 – Web Service Technology  
**Repository:** `https://github.com/Sahancoder/Vehicle-Rental-System-Design_Web-project.git`

---

## Common Setup Steps for Every Member (After Downloading `DriveGo-Source.zip`)

1. **Extract** `DriveGo-Source.zip` to a folder on your Windows PC.
2. **Double-click `SETUP.bat`** (first time only — installs dependencies, generates local `.env`, runs SQLite migrations, and seeds demo data).
3. **Double-click your assigned member BAT file** inside `scripts/members/` (automatically connects your extracted ZIP folder to GitHub `origin`, attaches your branch cleanly to `develop`, and saves your module selection).
4. **Double-click `START.bat`** to run the website (`http://localhost:5173`), REST API (`http://localhost:5000` or your `.env` `BACKEND_PORT`), and SOAP service (`http://localhost:5001`).
   - Demo login passwords are in `.local/demo-accounts.txt`.
5. **Edit ONLY files inside your assigned module folders** (listed below). Never edit shared files (`package.json`, `prisma/schema.prisma`, `packages/shared/`, `App.tsx`, `app.ts`) without coordinating with **Sahan (Core Leader)**.
6. **Double-click `COMMIT.bat`** when ready:
   - It checks your branch, module ownership, secret/DB exclusions, ESLint, and TypeScript.
   - Enter a clear commit message and press **`Y`**.
   - It safely merges the latest `origin/develop` and pushes **only** your feature branch.
7. **Open a Pull Request on GitHub** from your `feature/*` branch into `develop` for Sahan to review and merge.

---

## 01. Sahan — Core Leader (Architecture, Integration & Release)
- **GitHub:** `@Sahancoder`
- **Branch:** `feature/core` | **BAT File:** `scripts/members/01-core.bat`
- **Owned Paths:** `package.json`, `prisma/`, `packages/shared/`, `apps/backend/src/{server.ts,app.ts,config/,middleware/,database/,utils/}`, `apps/frontend/src/{app/,components/,layouts/,services/,hooks/}`, `scripts/`, `config/`, `.github/`, `docs/`, `postman/`
- **Responsibilities:**
  1. Push the initial baseline repository (`main`, `develop`, and all 10 `feature/*` branches) before distributing `DriveGo-Source.zip`.
  2. Coordinate any changes to shared integration files (`prisma/schema.prisma`, `package.json`, `packages/shared/`, routing, global CSS).
  3. Review teammates' Pull Requests into `develop`, verify GitHub Actions CI passes, and merge `develop` → `main` after integration testing.
  4. Lead Stage 1 & Stage 2 of the live university demonstration (Architecture, Monorepo, CI/CD, and BAT automation).

---

## 02. Pasandhi — Authentication & Security
- **Branch:** `feature/auth` | **BAT File:** `scripts/members/02-pasandhi-auth.bat`
- **Owned Paths:** `apps/backend/src/modules/auth/`, `apps/frontend/src/modules/auth/`, `tests/unit/auth/`, `tests/integration/auth.test.ts`, `docs/modules/auth.md`
- **Responsibilities:**
  - Customer registration, login, logout, `/auth/me`, profile update, and password change.
  - Explain `bcryptjs` password hashing, HTTP-only `drivego.sid` cookies, `PrismaSessionStore`, CSRF tokens, and rate limiting during the viva.
- **Key Endpoints:** `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`, `PATCH /api/v1/auth/profile`, `PATCH /api/v1/auth/password`.

---

## 03. Ashan — Vehicle & Category Management
- **Branch:** `feature/vehicles` | **BAT File:** `scripts/members/03-ashan-vehicles.bat`
- **Owned Paths:** `apps/backend/src/modules/vehicles/`, `apps/frontend/src/modules/vehicles/`, `apps/frontend/public/images/`, `tests/unit/vehicles/`, `tests/integration/vehicles.test.ts`, `docs/modules/vehicles.md`
- **Responsibilities:**
  - Public Landing page, Vehicle Details, About & Support screens, local vehicle image assets, and Vehicle/Category CRUD APIs.
  - Explain why `DELETE /api/v1/vehicles/:id` performs safe soft-deactivation (`INACTIVE`) when historical bookings exist.
- **Key Endpoints:** `GET/POST/PUT/DELETE /api/v1/vehicles`, `GET/POST/PUT/DELETE /api/v1/categories`.

---

## 04. Dasini — Search & Filtering
- **Branch:** `feature/search` | **BAT File:** `scripts/members/04-dasini-search.bat`
- **Owned Paths:** `apps/backend/src/modules/search/`, `apps/frontend/src/modules/search/`, `tests/unit/search/`, `tests/integration/search.test.ts`, `docs/modules/search.md`
- **Responsibilities:**
  - Vehicle Catalogue search UI and multi-criteria filtering (keyword, category, brand, price range, transmission, fuel type, seats, pickup/return dates, sorting).
  - Explain why `/api/v1/vehicles/search` must be registered before `/api/v1/vehicles/:id` in Express.
- **Key Endpoint:** `GET /api/v1/vehicles/search`.

---

## 05. Dilini — Real-Time Availability
- **Branch:** `feature/availability` | **BAT File:** `scripts/members/05-dilini-availability.bat`
- **Owned Paths:** `apps/backend/src/modules/availability/`, `apps/frontend/src/modules/availability/`, `tests/unit/availability/`, `tests/integration/availability.test.ts`, `docs/modules/availability.md`
- **Responsibilities:**
  - Availability search page and server-side date validation across bookings and maintenance windows.
  - Explain the half-open interval formula (`requestedStart < existingEnd AND requestedEnd > existingStart`) and why back-to-back rentals do not conflict.
- **Key Endpoints:** `GET /api/v1/availability`, `POST /api/v1/availability/check`.

---

## 06. Kaumadi — Bookings & Concurrency Control
- **Branch:** `feature/bookings` | **BAT File:** `scripts/members/06-kaumadi-bookings.bat`
- **Owned Paths:** `apps/backend/src/modules/bookings/`, `apps/frontend/src/modules/bookings/`, `tests/unit/bookings/`, `tests/integration/bookings.test.ts`, `docs/modules/bookings.md`
- **Responsibilities:**
  - Booking checkout flow, My Bookings, Booking Details, cancellation, reservation expiry (`PENDING_PAYMENT` → `EXPIRED`), and lifecycle state transitions.
  - Explain how per-vehicle locking + Prisma transactions prevent simultaneous double-booking (proven by `tests/integration/rest-and-concurrency.test.ts`).
- **Key Endpoints:** `POST /api/v1/bookings`, `GET /api/v1/bookings/my`, `GET /api/v1/bookings/:id`, `PATCH /api/v1/bookings/:id/cancel`, `GET /api/v1/admin/bookings`, `PATCH /api/v1/admin/bookings/:id/status`.

---

## 07. Maneka — Independent SOAP Pricing Service & Web Service Inspector
- **Branch:** `feature/pricing` | **BAT File:** `scripts/members/07-maneka-pricing.bat`
- **Owned Paths:** `apps/soap-service/`, `apps/backend/src/modules/pricing/`, `apps/frontend/src/modules/pricing/`, `tests/unit/pricing/`, `tests/integration/soap.test.ts`, `docs/modules/pricing.md`
- **Responsibilities:**
  - Independent SOAP `RentalPricingService` (port `5001`), WSDL 1.1 contract, Node.js SOAP client (`soapClient.ts`), Pricing Calculator, and the **Web Service Inspector** (`/inspector`).
  - Demonstrate live REST JSON → SOAP XML request/response envelopes, WSDL elements, XXE XML security, and Postman SOAP calls in front of the lecturer.
- **Key Endpoints:** `POST /api/v1/pricing/quote`, `GET /api/v1/pricing/policy`, `http://localhost:5001/soap/rental?wsdl`.

---

## 08. Narmada — Local Payment Simulation & Receipts
- **Branch:** `feature/payments` | **BAT File:** `scripts/members/08-narmada-payments.bat`
- **Owned Paths:** `apps/backend/src/modules/payments/`, `apps/frontend/src/modules/payments/`, `tests/unit/payments/`, `tests/integration/payments.test.ts`, `docs/modules/payments.md`
- **Responsibilities:**
  - Simulated payments (`CASH`, `ONLINE_DEMO`, `BANK_TRANSFER_DEMO` with `SUCCESS`/`PENDING`/`FAILED` outcomes), Payment History, and printable/downloadable Booking Receipt.
  - Explain how `idempotencyKey` prevents duplicate payment charges and why real card data is never collected.
- **Key Endpoints:** `POST /api/v1/payments`, `GET /api/v1/payments/my`, `GET /api/v1/payments/:id`, `GET /api/v1/admin/payments`, `PATCH /api/v1/admin/payments/:id/verify`.

---

## 09. Naveen — Admin Dashboard, Fleet Ops & Reports
- **Branch:** `feature/admin` | **BAT File:** `scripts/members/09-naveen-admin.bat`
- **Owned Paths:** `apps/backend/src/modules/admin/`, `apps/frontend/src/modules/admin/`, `tests/unit/admin/`, `tests/integration/admin.test.ts`, `docs/modules/admin.md`
- **Responsibilities:**
  - Admin Dashboard (database-driven KPIs + Recharts monthly trends & category pie chart), Vehicle/Category/Booking/Customer/Payment/Maintenance management, Reports, and Audit Logs.
  - Explain how every chart and KPI is aggregated live from SQLite via Prisma (no hardcoded or random stats).
- **Key Endpoints:** `GET /api/v1/admin/dashboard`, `GET /api/v1/admin/customers`, `GET/POST/PATCH /api/v1/admin/maintenance`, `GET /api/v1/admin/reports`, `GET /api/v1/admin/audit-logs`.

---

## 10. Yeshika — Customer Portal & Profile Management
- **Branch:** `feature/customer` | **BAT File:** `scripts/members/10-yeshika-customer.bat`
- **Owned Paths:** `apps/backend/src/modules/customer/`, `apps/frontend/src/modules/customer/`, `tests/unit/customer/`, `tests/integration/customer.test.ts`, `docs/modules/customer.md`
- **Responsibilities:**
  - Customer Dashboard summary (total bookings, upcoming/completed counts, total paid, recent reservations) and Customer Profile management.
  - Explain how backend authorization guarantees customers can only view and manage their own bookings, payments, and personal details.
- **Key Endpoint:** `GET /api/v1/customer/dashboard`.

---

## Golden Rules to Avoid Git Conflicts
1. **Never** commit directly to `main` or `develop` (`COMMIT.bat` blocks this automatically).
2. **Never** run `git push --force` or `git reset --hard`.
3. **Always** run `SYNC.bat` before starting a new coding session so your feature branch stays up-to-date with `develop`.
4. **Only** edit files inside your module paths — if you need a shared type or Prisma schema change, message **Sahan (Core Leader)** first.
