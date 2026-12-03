import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const backendPort = process.env.BACKEND_PORT || '5000';
const soapPort = process.env.SOAP_PORT || '5001';
const backendUrl = process.env.VITE_BACKEND_URL || `http://localhost:${backendPort}`;
const soapUrl = process.env.VITE_SOAP_URL || `http://localhost:${soapPort}`;
const port = Number(process.env.FRONTEND_PORT || 5173);

export default defineConfig({
  plugins: [react()],
  server: {
    port,
    strictPort: false,
    proxy: {
      '/api': {
        target: backendUrl,
        changeOrigin: true,
      },
      '/soap': {
        target: soapUrl,
        changeOrigin: true,
      },
    },
  },
});
