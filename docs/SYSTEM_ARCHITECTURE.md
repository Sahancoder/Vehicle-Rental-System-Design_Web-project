# System Architecture

DriveGo uses a modular npm-workspaces monorepo separating shared contracts, the React frontend, the Express REST backend, and the independent SOAP pricing service.

## Component Architecture

```mermaid
flowchart TD
  subgraph Frontend["apps/frontend (React + Vite :5173)"]
    UI["25 Responsive Screens + Web Service Inspector"]
    RQ["TanStack Query + apiRequest()"]
  end

  subgraph Backend["apps/backend (Express REST API :5000)"]
    MW["Helmet, CORS, Session Store, CSRF, Rate Limiter, Zod"]
    MODS["Modular Routers: auth, vehicles, search, availability, pricing, bookings, payments, admin, customer"]
    SOAPCLIENT["Node.js SOAP Client (soap package)"]
    PRISMA["Prisma ORM"]
  end

  subgraph SoapApp["apps/soap-service (SOAP Server :5001)"]
    WSDL["RentalPricingService.wsdl"]
    ENGINE["Pricing Engine: Cost, Discount, Deposit, Policy"]
  end

  DB[("SQLite prisma/dev.db")]

  UI --> RQ
  RQ -->|"HTTP/JSON via Vite Proxy (/api/v1)"| MW
  MW --> MODS
  MODS --> PRISMA --> DB
  MODS --> SOAPCLIENT
  SOAPCLIENT -->|"SOAP 1.1 XML over HTTP"| WSDL --> ENGINE
```

## Booking State Machine

```mermaid
stateDiagram-v2
  [*] --> PENDING_PAYMENT: POST /api/v1/bookings
  PENDING_PAYMENT --> CONFIRMED: Payment PAID (or Admin Verified)
  PENDING_PAYMENT --> CANCELLED: Customer/Admin Cancel
  PENDING_PAYMENT --> EXPIRED: 30-min Expiry Sweep
  CONFIRMED --> ACTIVE: Admin Marks Collected
  CONFIRMED --> CANCELLED: Customer/Admin Cancel
  ACTIVE --> COMPLETED: Admin Marks Returned
```

## SOAP Request-Response Sequence

```mermaid
sequenceDiagram
  actor Customer
  participant React as React Frontend (:5173)
  participant REST as Express Backend (:5000)
  participant DB as SQLite DB
  participant SOAP as SOAP Service (:5001)

  Customer->>React: Select Vehicle + Dates + Promo
  React->>REST: POST /api/v1/pricing/quote (JSON)
  REST->>DB: Fetch authoritative dailyRate & securityDeposit
  REST->>SOAP: SOAP XML CalculateRentalCostRequest
  SOAP-->>REST: SOAP XML CalculateRentalCostResponse
  REST-->>React: 200 OK JSON Quote (+ optional sanitized XML trace)
  React-->>Customer: Render itemized LKR breakdown
```
