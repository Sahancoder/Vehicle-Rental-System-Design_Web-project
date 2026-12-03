import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Terminal,
  Play,
  ExternalLink,
  Code2,
  CheckCircle2,
  AlertCircle,
  Server,
} from 'lucide-react';
import type { VehicleDto } from '@drivego/shared';
import { ApiClientError, apiRequest, type RawApiTrace } from '../../services/api';

function dateOffset(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

interface InspectorSnapshot {
  label: string;
  restTrace: RawApiTrace;
  soapInfo?: {
    operation: string;
    endpoint: string;
    durationMs: number;
    requestXml: string;
    responseXml: string;
  };
}

export function WebServiceInspectorPage() {
  const [snapshot, setSnapshot] = useState<InspectorSnapshot | null>(null);
  const [running, setRunning] = useState<string | null>(null);

  const { data: vehicles } = useQuery({
    queryKey: ['vehicles', 'inspector'],
    queryFn: async () => (await apiRequest<VehicleDto[]>('/vehicles?limit=12')).data,
  });

  const activeVehicle = vehicles?.find((v) => v.status === 'ACTIVE') || vehicles?.[0];

  const runScenario = async (
    key: string,
    label: string,
    executor: () => Promise<{ trace: RawApiTrace; soapInfo?: InspectorSnapshot['soapInfo'] }>,
  ) => {
    setRunning(key);
    try {
      const result = await executor();
      setSnapshot({ label, restTrace: result.trace, soapInfo: result.soapInfo });
    } catch (err) {
      if (err instanceof ApiClientError && (err.rawBody as any)?._trace) {
        const trace = (err.rawBody as any)._trace as RawApiTrace;
        setSnapshot({ label, restTrace: trace });
      }
    } finally {
      setRunning(null);
    }
  };

  const scenarios = [
    {
      key: 'get-vehicles',
      label: 'GET Vehicle Collection (REST JSON)',
      badge: '200 OK',
      run: async () => {
        const res = await apiRequest('/vehicles?limit=5');
        return { trace: res.trace };
      },
    },
    {
      key: 'post-availability',
      label: 'POST Availability Check (Half-Open Interval)',
      badge: '200 OK',
      run: async () => {
        const res = await apiRequest('/availability/check', {
          method: 'POST',
          body: {
            vehicleId: activeVehicle?.id || 'demo',
            pickupDate: dateOffset(20),
            returnDate: dateOffset(24),
          },
        });
        return { trace: res.trace };
      },
    },
    {
      key: 'post-soap-quote',
      label: 'POST Rental Quotation (REST → SOAP CalculateRentalCost)',
      badge: 'REST + SOAP',
      run: async () => {
        const res = await apiRequest<any>('/pricing/quote', {
          method: 'POST',
          body: {
            vehicleId: activeVehicle?.id || 'demo',
            pickupDate: dateOffset(10),
            returnDate: dateOffset(17),
            promoCode: 'SUSL10',
            includeSoapTrace: true,
          },
        });
        return {
          trace: res.trace,
          soapInfo: {
            operation: res.data.soapOperation || 'CalculateRentalCost',
            endpoint: res.data.soapEndpoint || 'http://localhost:5001/soap/rental',
            durationMs: res.data.soapDurationMs || 0,
            requestXml: res.data.soapRequestXml || '',
            responseXml: res.data.soapResponseXml || '',
          },
        };
      },
    },
    {
      key: 'soap-policy',
      label: 'SOAP GetPricingPolicy Operation',
      badge: 'SOAP XML',
      run: async () => {
        const res = await apiRequest<any>('/pricing/policy');
        return {
          trace: res.trace,
          soapInfo: {
            operation: 'GetPricingPolicy',
            endpoint: res.data.soapEndpoint || 'http://localhost:5001/soap/rental',
            durationMs: res.data.soapDurationMs || 0,
            requestXml: res.data.soapRequestXml || '',
            responseXml: res.data.soapResponseXml || '',
          },
        };
      },
    },
    {
      key: 'validation-error',
      label: 'Validation Error Demo (Invalid Payload)',
      badge: '422 Error',
      run: async () => {
        const res = await apiRequest('/availability/check', {
          method: 'POST',
          body: { vehicleId: '', pickupDate: '', returnDate: '' },
        });
        return { trace: res.trace };
      },
    },
    {
      key: 'unauthorized-error',
      label: 'Authorization / Access Control Demo',
      badge: '403 / 200',
      run: async () => {
        const res = await apiRequest('/admin/audit-logs?limit=3');
        return { trace: res.trace };
      },
    },
    {
      key: 'conflict-demo',
      label: 'Booking Conflict Demo (Maintenance/Overlap Check)',
      badge: '409 Conflict',
      run: async () => {
        // Pick a maintenance vehicle if present to safely demonstrate 409 without mutating DB
        const maintVehicle = vehicles?.find((v) => v.status === 'MAINTENANCE') || activeVehicle;
        const res = await apiRequest('/bookings', {
          method: 'POST',
          body: {
            vehicleId: maintVehicle?.id || 'demo',
            pickupDate: dateOffset(1),
            returnDate: dateOffset(3),
            pickupLocation: 'Colombo City Office (Colombo 03)',
            returnLocation: 'Colombo City Office (Colombo 03)',
          },
        });
        return { trace: res.trace };
      },
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
            <Terminal className="h-3.5 w-3.5" />
            IS 7108 Live Academic Demonstration Tool
          </span>
          <h1 className="mt-2 text-3xl font-extrabold text-navy-900">Web Service Inspector</h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-600">
            Execute live RESTful JSON requests and inspect real SOAP XML envelopes exchanged with
            the independent <code>RentalPricingService</code> on port 5001. Session cookies and
            tokens are automatically sanitized.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href="http://localhost:5000/api/docs"
            target="_blank"
            rel="noreferrer"
            className="btn-secondary text-xs"
          >
            Swagger OpenAPI
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <a
            href="http://localhost:5001/soap/rental?wsdl"
            target="_blank"
            rel="noreferrer"
            className="btn-navy text-xs"
          >
            Open WSDL Document
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* Scenario Trigger Buttons */}
      <div className="card mb-8 p-5">
        <h2 className="mb-4 text-sm font-bold uppercase tracking-wider text-slate-500">
          Live Service Demonstration Scenarios
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {scenarios.map((s) => (
            <button
              key={s.key}
              type="button"
              disabled={running !== null}
              onClick={() => runScenario(s.key, s.label, s.run)}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-left transition hover:border-brand-400 hover:bg-brand-50/40 disabled:opacity-50"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-navy-900">{s.label}</p>
                <span className="mt-1 inline-block rounded bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 shadow-sm">
                  {s.badge}
                </span>
              </div>
              <Play className="h-4 w-4 shrink-0 text-brand-600" />
            </button>
          ))}
        </div>
      </div>

      {/* Live Trace Output */}
      {snapshot ? (
        <div className="space-y-6">
          {/* REST Panel */}
          <div className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-navy-950 px-5 py-3.5 text-white">
              <div className="flex items-center gap-2.5">
                <Server className="h-4 w-4 text-brand-400" />
                <span className="rounded bg-brand-600 px-2 py-0.5 text-xs font-bold">
                  {snapshot.restTrace.method}
                </span>
                <code className="text-xs text-slate-200">{snapshot.restTrace.url}</code>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                    snapshot.restTrace.status < 400
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  {snapshot.restTrace.status < 400 ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <AlertCircle className="h-3.5 w-3.5" />
                  )}
                  HTTP {snapshot.restTrace.status}
                </span>
                <span className="text-slate-400">{snapshot.restTrace.durationMs} ms</span>
              </div>
            </div>

            <div className="grid gap-6 p-5 lg:grid-cols-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Sanitized Request Headers
                </h3>
                <pre className="mt-2 max-h-40 overflow-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">
                  {JSON.stringify(snapshot.restTrace.requestHeaders, null, 2)}
                </pre>

                <h3 className="mt-4 text-xs font-bold uppercase tracking-wider text-slate-500">
                  JSON Request Body
                </h3>
                <pre className="mt-2 max-h-48 overflow-auto rounded-lg bg-slate-900 p-3 text-xs text-emerald-300">
                  {snapshot.restTrace.requestBody
                    ? JSON.stringify(snapshot.restTrace.requestBody, null, 2)
                    : '// No request body'}
                </pre>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  JSON Response Body
                </h3>
                <pre className="mt-2 max-h-96 overflow-auto rounded-lg bg-slate-900 p-3 text-xs text-sky-300">
                  {JSON.stringify(snapshot.restTrace.responseBody, null, 2)}
                </pre>
              </div>
            </div>
          </div>

          {/* SOAP XML Panel */}
          {snapshot.soapInfo && (
            <div className="card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-brand-900 px-5 py-3.5 text-white">
                <div className="flex items-center gap-2.5">
                  <Code2 className="h-4 w-4 text-brand-300" />
                  <span className="text-sm font-bold">
                    SOAP Operation: {snapshot.soapInfo.operation}
                  </span>
                  <code className="text-xs text-brand-200">{snapshot.soapInfo.endpoint}</code>
                </div>
                <span className="text-xs text-brand-200">
                  SOAP round-trip: {snapshot.soapInfo.durationMs} ms
                </span>
              </div>

              <div className="grid gap-6 p-5 lg:grid-cols-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    SOAP XML Request Envelope
                  </h3>
                  <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-slate-900 p-3 text-xs text-amber-300">
                    {snapshot.soapInfo.requestXml || '<!-- SOAP request XML unavailable -->'}
                  </pre>
                </div>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    SOAP XML Response Envelope
                  </h3>
                  <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-slate-900 p-3 text-xs text-emerald-300">
                    {snapshot.soapInfo.responseXml || '<!-- SOAP response XML unavailable -->'}
                  </pre>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="card p-12 text-center">
          <Terminal className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-semibold text-slate-800">
            Select a scenario above to inspect live traffic
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Click <strong>POST Rental Quotation</strong> to demonstrate the full React → REST JSON →
            Node.js SOAP Client → XML SOAP Service flow.
          </p>
        </div>
      )}
    </div>
  );
}
