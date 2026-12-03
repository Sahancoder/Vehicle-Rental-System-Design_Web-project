# Database Design (SQLite + Prisma ORM)

All monetary amounts are stored as **integer minor units (LKR cents)** to eliminate floating-point rounding errors (e.g., `1350000` = `LKR 13,500.00`). Timestamps are stored in **UTC** and formatted in **Asia/Colombo** in the UI.

## Entity Relationship Diagram

```mermaid
erDiagram
  User ||--o{ Booking : creates
  User ||--o{ AuditLog : triggers
  VehicleCategory ||--o{ Vehicle : classifies
  Vehicle ||--o{ VehicleImage : has
  Vehicle ||--o{ Booking : reserved_in
  Vehicle ||--o{ Maintenance : undergoes
  Booking ||--o{ Payment : paid_by

  User {
    string id PK
    string fullName
    string email UK
    string phone
    string passwordHash
    string role
    string status
  }
  VehicleCategory {
    string id PK
    string name UK
    string description
  }
  Vehicle {
    string id PK
    string categoryId FK
    string registrationNumber UK
    string brand
    string model
    int year
    int dailyRate
    int securityDeposit
    string status
  }
  Booking {
    string id PK
    string bookingReference UK
    string customerId FK
    string vehicleId FK
    datetime pickupDate
    datetime returnDate
    int totalAmount
    string bookingStatus
    string paymentStatus
  }
  Payment {
    string id PK
    string bookingId FK
    string paymentReference UK
    string idempotencyKey UK
    int amount
    string method
    string status
  }
  Maintenance {
    string id PK
    string vehicleId FK
    datetime startDate
    datetime endDate
    string reason
    string status
  }
  AuditLog {
    string id PK
    string userId FK
    string action
    string entityType
    string entityId
    string metadata
  }
```
