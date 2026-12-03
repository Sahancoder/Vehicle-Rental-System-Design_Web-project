import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { createSoapApp } from './app.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const port = Number(process.env.SOAP_PORT || 5001);
const baseUrl = `http://localhost:${port}`;

const { server } = createSoapApp(baseUrl);

server.listen(port, () => {
  console.log(`[SOAP] DriveGo RentalPricingService running at ${baseUrl}/soap/rental`);
  console.log(`[SOAP] WSDL available at ${baseUrl}/soap/rental?wsdl`);
  console.log(`[SOAP] Health check at ${baseUrl}/health`);
});
