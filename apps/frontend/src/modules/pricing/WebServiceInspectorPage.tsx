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
  Copy,
  Check,
  FileCode2,
} from 'lucide-react';
import type { VehicleDto } from '@drivego/shared';
import { ApiClientError, apiRequest, type RawApiTrace } from '../../services/api';

const SOAP_WSDL_URL = 'http://localhost:5001/soap/rental?wsdl';

function dateOffset(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

// Pretty-prints an XML envelope so it is readable in the demo.
function formatXml(xml: string): string {
  if (!xml) return '';
  const lines = xml.replace(/>\s*</g, '><').replace(/></g, '>\n<').split('\n');
  let depth = 0;
  return lines
    .map((line) => {
      if (/^<\//.test(line)) depth = Math.max(depth - 1, 0);
      const out = '  '.repeat(depth) + line;
      if (/^<[^?!/][^>]*>$/.test(line) && !/\/>$/.test(line)) depth += 1;
      return out;
    })
    .join('\n');
}

interface SoapInfo {
  operation: string;
  endpoint: string;
  durationMs: number;
  requestXml: string;
  responseXml: string;
}

interface WsdlSummary {
  targetNamespace: string;
  operations: string[];
  messages: string[];
  bindings: string[];
  endpoints: string[];
  rawXml: string;
}

interface InspectorSnapshot {
  label: string;
  restTrace?: RawApiTrace;
  soapInfo?: SoapInfo;
  wsdl?: WsdlSummary;
}

interface ScenarioResult {
  trace?: RawApiTrace;
  soapInfo?: SoapInfo;
  wsdl?: WsdlSummary;
}

interface Scenario {
  key: string;
  label: string;
  badge: string;
  run: () => Promise<ScenarioResult>;
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable: ignore */
    }
  };
  return (
    <button
      type="button"
      onClick={copy}
      disabled={!text}
      className="inline-flex items-center gap-1 rounded bg-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-300 disabled:opacity-40"
    >
      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

async function fetchWsdl(): Promise<WsdlSummary> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  let text: string;
  try {
    const res = await fetch(SOAP_WSDL_URL, { signal: controller.signal });
    if (!res.ok) throw new Error(`WSDL request failed with HTTP ${res.status}.`);
    text = await res.text();
  } catch (err: any) {
    throw new Error(
      err?.name === 'AbortError'
        ? 'The WSDL request timed out. Is the SOAP service running on port 5001?'
        : 'The browser could not load the WSDL (service down or blocked by CORS). Use "Open WSDL Document" or Postman instead.',
    );
  } finally {
    clearTimeout(timer);
  }

  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) {
    throw new Error('The WSDL response is not valid XML.');
  }
  const names = (tag: string, parent: ParentNode = doc) =>
    Array.from((parent as Document).getElementsByTagNameNS('*', tag)).map(
      (el) => el.getAttribute('name') || '',
    );

  const portTypes = Array.from(doc.getElementsByTagNameNS('*', 'portType'));
  return {
    targetNamespace: doc.documentElement.getAttribute('targetNamespace') || '(none)',
    operations: portTypes.flatMap((pt) => names('operation', pt)),
    messages: names('message'),
    bindings: names('binding'),
    endpoints: Array.from(doc.getElementsByTagNameNS('*', 'address')).map(
      (el) => el.getAttribute('location') || '',
    ),
    rawXml: text,
  };
}

export function WebServiceInspectorPage() {
  const [snapshot, setSnapshot] = useState<InspectorSnapshot | null>(null);
  const [running, setRunning] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { data: vehicles } = useQuery({
    queryKey: ['vehicles', 'inspector'],
    queryFn: async () => (await apiRequest<VehicleDto[]>('/vehicles?limit=12')).data,
  });

  const activeVehicle = vehicles?.find((v) => v.status === 'ACTIVE') || vehicles?.[0];

  const requireVehicleId = () => {
    if (!activeVehicle?.id) throw new Error('No vehicle loaded yet. Wait a moment and try again.');
    return activeVehicle.id;
  };

  const toSoapInfo = (data: any, fallbackOperation: string): SoapInfo => ({
    operation: data?.soapOperation || fallbackOperation,
    endpoint: data?.soapEndpoint || 'http://localhost:5001/soap/rental',
    durationMs: data?.soapDurationMs || 0,
    requestXml: data?.soapRequestXml || '',
    responseXml: data?.soapResponseXml || '',
  });

  const runScenario = async (scenario: Scenario) => {
    setRunning(scenario.key);
    setErrorMessage(null);
    try {
      const result = await scenario.run();
      setSnapshot({
        label: scenario.label,
        restTrace: result.trace,
        soapInfo: result.soapInfo,
        wsdl: result.wsdl,
      });
    } catch (err) {
      const trace = err instanceof ApiClientError ? (err.rawBody as any)?._trace : undefined;
      if (trace) {
        setSnapshot({ label: scenario.label, restTrace: trace as RawApiTrace });
      } else {
        setSnapshot(null);
        setErrorMessage((err as Error)?.message || 'The request failed before a trace was captured.');
      }
    } finally {
      setRunning(null);
    }
  };

  const quoteBody = (extra: Record<string, unknown>) => ({
    vehicleId: requireVehicleId(),
    includeSoapTrace: true,
    ...extra,
  });

  const scenarios: Scenario[] = [
    {
      key: 'get-vehicles',
      label: 'GET Vehicle Collection (REST JSON)',
      badge: '200 OK',
      run: async () => ({ trace: (await apiRequest('/vehicles?limit=5')).trace }),
    },
    {
      key: 'post-soap-quote',
      label: 'POST Rental Quotation (REST → SOAP CalculateRentalCost)',
      badge: 'REST + SOAP',
      run: async () => {
        const res = await apiRequest<any>('/pricing/quote', {
          method: 'POST',
          body: quoteBody({
            pickupDate: dateOffset(10),
            returnDate: dateOffset(17),
            promoCode: 'SUSL10',
          }),
        });
        return { trace: res.trace, soapInfo: toSoapInfo(res.data, 'CalculateRentalCost') };
      },
    },
    {
      key: 'post-soap-long-rental',
      label: 'POST 15-Day Quote, No Promo (Automatic Discount)',
      badge: 'REST + SOAP',
      run: async () => {
        const res = await apiRequest<any>('/pricing/quote', {
          method: 'POST',
          body: quoteBody({ pickupDate: dateOffset(10), returnDate: dateOffset(25) }),
        });
        return { trace: res.trace, soapInfo: toSoapInfo(res.data, 'CalculateRentalCost') };
      },
    },
    {
      key: 'soap-policy',
      label: 'SOAP GetPricingPolicy Operation',
      badge: 'SOAP XML',
      run: async () => {
        const res = await apiRequest<any>('/pricing/policy');
        return { trace: res.trace, soapInfo: toSoapInfo(res.data, 'GetPricingPolicy') };
      },
    },
    {
      key: 'wsdl',
      label: 'WSDL 1.1 Contract Viewer (Operations & Messages)',
      badge: 'WSDL',
      run: async () => ({ wsdl: await fetchWsdl() }),
    },
    {
      key: 'validation-error',
      label: 'Validation Error Demo (Empty Quote Payload)',
      badge: '422 Error',
      run: async () => {
        const res = await apiRequest('/pricing/quote', {
          method: 'POST',
          body: { vehicleId: '', pickupDate: '', returnDate: '' },
        });
        return { trace: res.trace };
      },
    },
    {
      key: 'bad-dates',
      label: 'Invalid Date Range Demo (Return Before Pickup)',
      badge: '4xx Error',
      run: async () => {
        const res = await apiRequest('/pricing/quote', {
          method: 'POST',
          body: quoteBody({ pickupDate: dateOffset(10), returnDate: dateOffset(5) }),
        });
        return { trace: res.trace };
      },
    },
    {
      key: 'unknown-vehicle',
      label: 'Unknown Vehicle Demo (Quote for Missing ID)',
      badge: '404 Not Found',
      run: async () => {
        const res = await apiRequest('/pricing/quote', {
          method: 'POST',
          body: {
            vehicleId: 'does-not-exist',
            pickupDate: dateOffset(10),
            returnDate: dateOffset(17),
          },
        });
        return { trace: res.trace };
      },
    },
  ];

  const trace = snapshot?.restTrace;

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
          <a href={SOAP_WSDL_URL} target="_blank" rel="noreferrer" className="btn-navy text-xs">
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
              onClick={() => runScenario(s)}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-left transition hover:border-brand-400 hover:bg-brand-50/40 disabled:opacity-50"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-navy-900">{s.label}</p>
                <span className="mt-1 inline-block rounded bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 shadow-sm">
                  {running === s.key ? 'Running...' : s.badge}
                </span>
              </div>
              <Play className="h-4 w-4 shrink-0 text-brand-600" />
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Demo tip: stop the SOAP service on port 5001, then run a quotation to show the clean 503
          error. Start it again and re-run to show recovery.
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mb-6 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          {errorMessage}
        </div>
      )}

      {/* Live Trace Output */}
      {snapshot ? (
        <div className="space-y-6">
          <p className="text-sm font-semibold text-slate-700">Result: {snapshot.label}</p>

          {/* REST Panel */}
          {trace && (
            <div className="card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-navy-950 px-5 py-3.5 text-white">
                <div className="flex items-center gap-2.5">
                  <Server className="h-4 w-4 text-brand-400" />
                  <span className="rounded bg-brand-600 px-2 py-0.5 text-xs font-bold">
                    {trace.method}
                  </span>
                  <code className="text-xs text-slate-200">{trace.url}</code>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                      trace.status < 400
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {trace.status < 400 ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <AlertCircle className="h-3.5 w-3.5" />
                    )}
                    HTTP {trace.status}
                  </span>
                  <span className="text-slate-400">{trace.durationMs} ms</span>
                </div>
              </div>

              <div className="grid gap-6 p-5 lg:grid-cols-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Sanitized Request Headers
                  </h3>
                  <pre className="mt-2 max-h-40 overflow-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">
                    {JSON.stringify(trace.requestHeaders, null, 2)}
                  </pre>

                  <h3 className="mt-4 text-xs font-bold uppercase tracking-wider text-slate-500">
                    JSON Request Body
                  </h3>
                  <pre className="mt-2 max-h-48 overflow-auto rounded-lg bg-slate-900 p-3 text-xs text-emerald-300">
                    {trace.requestBody
                      ? JSON.stringify(trace.requestBody, null, 2)
                      : '// No request body'}
                  </pre>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    JSON Response Body
                  </h3>
                  <pre className="mt-2 max-h-96 overflow-auto rounded-lg bg-slate-900 p-3 text-xs text-sky-300">
                    {JSON.stringify(trace.responseBody, null, 2)}
                  </pre>
                </div>
              </div>
            </div>
          )}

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
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      SOAP XML Request Envelope
                    </h3>
                    <CopyButton text={formatXml(snapshot.soapInfo.requestXml)} />
                  </div>
                  <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-slate-900 p-3 text-xs text-amber-300">
                    {formatXml(snapshot.soapInfo.requestXml) ||
                      '<!-- SOAP request XML unavailable -->'}
                  </pre>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      SOAP XML Response Envelope
                    </h3>
                    <CopyButton text={formatXml(snapshot.soapInfo.responseXml)} />
                  </div>
                  <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-slate-900 p-3 text-xs text-emerald-300">
                    {formatXml(snapshot.soapInfo.responseXml) ||
                      '<!-- SOAP response XML unavailable -->'}
                  </pre>
                </div>
              </div>
            </div>
          )}

          {/* WSDL Panel */}
          {snapshot.wsdl && (
            <div className="card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-brand-900 px-5 py-3.5 text-white">
                <div className="flex items-center gap-2.5">
                  <FileCode2 className="h-4 w-4 text-brand-300" />
                  <span className="text-sm font-bold">WSDL 1.1 Contract</span>
                  <code className="text-xs text-brand-200">{SOAP_WSDL_URL}</code>
                </div>
              </div>

              <div className="grid gap-6 p-5 lg:grid-cols-2">
                <dl className="space-y-4 text-sm">
                  {[
                    ['Target Namespace', [snapshot.wsdl.targetNamespace]],
                    ['Operations (portType)', snapshot.wsdl.operations],
                    ['Messages', snapshot.wsdl.messages],
                    ['Bindings', snapshot.wsdl.bindings],
                    ['Service Endpoint', snapshot.wsdl.endpoints],
                  ].map(([title, items]) => (
                    <div key={title as string}>
                      <dt className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        {title as string}
                      </dt>
                      <dd className="mt-1 space-y-0.5 font-mono text-xs text-slate-800">
                        {(items as string[]).length ? (
                          (items as string[]).map((item, i) => <div key={`${item}-${i}`}>{item}</div>)
                        ) : (
                          <div className="text-slate-400">none found</div>
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>

                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Raw WSDL
                    </h3>
                    <CopyButton text={formatXml(snapshot.wsdl.rawXml)} />
                  </div>
                  <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-slate-900 p-3 text-xs text-sky-300">
                    {formatXml(snapshot.wsdl.rawXml)}
                  </pre>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        !errorMessage && (
          <div className="card p-12 text-center">
            <Terminal className="mx-auto h-10 w-10 text-slate-300" />
            <h3 className="mt-3 text-base font-semibold text-slate-800">
              Select a scenario above to inspect live traffic
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Click <strong>POST Rental Quotation</strong> to demonstrate the full React → REST JSON
              → Node.js SOAP Client → XML SOAP Service flow.
            </p>
          </div>
        )
      )}
    </div>
  );
}