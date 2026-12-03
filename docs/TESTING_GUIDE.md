# Testing Guide

Run the full automated verification suite via **`TEST.bat`** or `npm test`.

## Test Coverage
1. **Unit Tests** (`tests/unit/pricing-and-shared.test.ts`): LKR minor-unit formatting, half-open interval overlap logic, SOAP pricing engine discounts, deposits, and fault validation.
2. **SOAP Integration Tests** (`tests/integration/soap.test.ts`): WSDL retrieval, `CalculateRentalCost`, `GetPricingPolicy`, and XXE/DOCTYPE rejection.
3. **REST, Auth, Payments & Concurrency Integration Tests** (`tests/integration/rest-and-concurrency.test.ts`): Registration, HTTP-only cookie login, RBAC 401/403 checks, REST → SOAP quotation, simultaneous double-booking prevention (`[201, 409]`), customer ownership 403 check, and payment idempotency.
4. **Git Automation Tests** (`tests/integration/git-automation.test.ts`): Isolated temp repo + bare remote verifying protected-branch blocking, file preservation on `N`, and clean feature-branch push on `Y`.
5. **Playwright E2E Smoke** (`tests/e2e/smoke.spec.ts`): Run with `npm run test:e2e` once browsers are installed (`npx playwright install`).
