# Academic Live Demonstration Script (SUSL IS 7108)

## Stage 1: Project Introduction (2 min)
Introduce DriveGo, the Sri Lankan vehicle rental domain problem, target users (Customers & Fleet Admins), and the 10-member modular architecture.

## Stage 2: System Overview (2 min)
Show `START.bat` launching three independent services: React SPA (`:5173`), Express REST API (`:5000`), and SOAP RentalPricingService (`:5001`), backed by SQLite via Prisma.

## Stage 3: Web Service Technology (2 min)
Explain why REST/JSON is used for browser CRUD, search, and session flows, while SOAP/XML/WSDL is used for the formal enterprise pricing contract (`RentalPricingService`).

## Stage 4: Working Application Demo (5 min)
1. Browse landing page and filter vehicles on `/vehicles`.
2. Check availability on `/availability` and compute a live SOAP quote on `/pricing` (apply promo `SUSL10`).
3. Log in as the demo customer (`.local/demo-accounts.txt`), complete checkout on `/checkout/:id`, run simulated online payment, and download the booking receipt.
4. Log in as Admin, show database-driven charts on `/admin`, transition a booking (`CONFIRMED → ACTIVE → COMPLETED`), and inspect Audit Logs.

## Stage 5: Code Walkthrough (3 min)
Open:
- `apps/soap-service/wsdl/RentalPricingService.wsdl` & `apps/soap-service/src/pricingEngine.ts`
- `apps/backend/src/modules/pricing/soapClient.ts` & `apps/backend/src/modules/bookings/bookings.service.ts`
- `apps/frontend/src/services/api.ts` & `apps/frontend/src/modules/pricing/WebServiceInspectorPage.tsx`

## Stage 6: Live Request-Response Demo (3 min)
1. Open **`http://localhost:5173/inspector`** and click **POST Rental Quotation** to show live JSON request/response AND raw SOAP XML request/response side-by-side!
2. Trigger **Validation Error (422)** and **Booking Conflict (409)** in the Inspector.
3. Open **Swagger** (`http://localhost:5000/api/docs`) and **WSDL** (`http://localhost:5001/soap/rental?wsdl`), and send a direct SOAP XML request in **Postman**.

## Stage 7: Individual Member Viva (5 min)
Refer to `docs/VIVA_QUESTIONS.md` for all 10 module-specific questions.
