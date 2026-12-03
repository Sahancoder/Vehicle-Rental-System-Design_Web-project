# SOAP & WSDL Guide (`RentalPricingService`)

## Service Details
- **Endpoint**: `http://localhost:5001/soap/rental`
- **WSDL Contract**: `http://localhost:5001/soap/rental?wsdl`
- **Source Files**:
  - `apps/soap-service/wsdl/RentalPricingService.wsdl`
  - `apps/soap-service/src/pricingEngine.ts`
  - `apps/soap-service/src/app.ts`
  - `apps/backend/src/modules/pricing/soapClient.ts`

## Exposed SOAP Operations
1. **`CalculateRentalCost`**: Computes `rentalCharge`, `serviceFee (5%)`, `subtotal`, `discount`, `securityDeposit`, and `totalAmount`.
2. **`CalculateDiscount`**: Evaluates weekly (7+ days = 10%), long-term (14+ days = 15%), and promo code (`SUSL10`, `DRIVEGO5`) discounts.
3. **`CalculateSecurityDeposit`**: Applies authoritative vehicle base deposit or policy percentage floor.
4. **`GetPricingPolicy`**: Returns active configurable pricing rates and policy version.

## Demonstrating SOAP in Postman
1. Import `postman/DriveGo.postman_collection.json` and `postman/DriveGo.localhost.postman_environment.json`.
2. Run **`GET SOAP WSDL Document`** to display the formal XML `<types>`, `<message>`, `<portType>`, `<binding>`, and `<service>` sections.
3. Run **`SOAP CalculateRentalCost (Direct XML)`** (`POST http://localhost:5001/soap/rental`, `Content-Type: text/xml; charset=utf-8`) to show raw XML request and response envelopes.
4. Open **`http://localhost:5173/inspector`** and click **POST Rental Quotation** to show live REST → SOAP inter-service communication in the browser.
