import 'dotenv/config';
import { env } from './config/env.js';
import { createApp } from './app.js';

const app = createApp();

app.listen(env.BACKEND_PORT, () => {
  console.log(`[REST] DriveGo Backend API running at http://localhost:${env.BACKEND_PORT}/api/v1`);
  console.log(`[DOCS] Swagger UI available at http://localhost:${env.BACKEND_PORT}/api/docs`);
  console.log(`[SOAP] Configured SOAP WSDL: ${env.SOAP_WSDL_URL}`);
});
