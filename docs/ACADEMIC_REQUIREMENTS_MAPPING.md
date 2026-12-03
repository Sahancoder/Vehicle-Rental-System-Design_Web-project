# Academic Requirements Mapping (IS 7108)

| University Requirement | Implementation in DriveGo | Primary Source Files | Verification |
| :--- | :--- | :--- | :--- |
| Functional Web Application | React 18 + Express + SQLite (25 screens) | `apps/frontend/`, `apps/backend/` | `BUILD.bat`, `START.bat` |
| RESTful Web Services | Versioned `/api/v1` JSON API + Swagger UI | `apps/backend/src/modules/`, `config/swagger.ts` | `tests/integration/rest-and-concurrency.test.ts` |
| SOAP Web Services | Independent Node.js SOAP server (`:5001`) | `apps/soap-service/src/app.ts`, `pricingEngine.ts` | `tests/integration/soap.test.ts` |
| WSDL Service Description | Formal WSDL 1.1 + XSD contract | `apps/soap-service/wsdl/RentalPricingService.wsdl` | `GET :5001/soap/rental?wsdl` |
| Service Consumption | Express REST consumes SOAP via `soap` client | `apps/backend/src/modules/pricing/soapClient.ts` | Live Web Service Inspector |
| HTTP Methods & Status Codes | GET, POST, PUT, PATCH, DELETE + 200–503 | All backend routers + `utils/errors.ts` | Swagger & Postman Collection |
| Double-Booking Prevention | Per-vehicle mutex + Prisma transaction | `apps/backend/src/modules/bookings/bookings.service.ts` | Concurrency integration test |
| Live Demonstration Tool | Interactive Web Service Inspector | `apps/frontend/src/modules/pricing/WebServiceInspectorPage.tsx` | `/inspector` |
| Team Collaboration | 10 feature branches + `COMMIT.bat` + CI | `config/team.json`, `scripts/windows/`, `.github/workflows/ci.yml` | `tests/integration/git-automation.test.ts` |
