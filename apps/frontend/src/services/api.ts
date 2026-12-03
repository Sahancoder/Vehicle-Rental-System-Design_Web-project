export class ApiClientError extends Error {
  status: number;
  code: string;
  details?: unknown;
  rawBody?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown, rawBody?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    this.rawBody = rawBody;
  }
}

let csrfTokenMemory: string | null = null;

export function setCsrfToken(token: string | null) {
  csrfTokenMemory = token;
}

export function getCsrfToken(): string | null {
  return csrfTokenMemory;
}

export interface RawApiTrace {
  method: string;
  url: string;
  requestHeaders: Record<string, string>;
  requestBody: unknown;
  status: number;
  responseBody: unknown;
  durationMs: number;
}

export async function apiRequest<T = any>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    headers?: Record<string, string>;
  } = {},
): Promise<{ data: T; meta?: any; message?: string; trace: RawApiTrace }> {
  const method = options.method || 'GET';
  const url = path.startsWith('/api') ? path : `/api/v1${path}`;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    ...(options.headers || {}),
  };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (csrfTokenMemory && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    headers['X-CSRF-Token'] = csrfTokenMemory;
  }

  const started = performance.now();
  const response = await fetch(url, {
    method,
    headers,
    credentials: 'include',
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const durationMs = Math.round(performance.now() - started);

  let json: any = null;
  if (response.status !== 204) {
    const text = await response.text();
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = { rawText: text };
    }
  }

  // Sanitized headers (never expose CSRF token or cookies in trace display)
  const sanitizedHeaders: Record<string, string> = { ...headers };
  if (sanitizedHeaders['X-CSRF-Token']) {
    sanitizedHeaders['X-CSRF-Token'] = '[REDACTED_SESSION_CSRF_TOKEN]';
  }

  const trace: RawApiTrace = {
    method,
    url,
    requestHeaders: sanitizedHeaders,
    requestBody: options.body ?? null,
    status: response.status,
    responseBody: json,
    durationMs,
  };

  if (!response.ok) {
    const errObj = json?.error || {};
    throw new ApiClientError(
      response.status,
      errObj.code || 'REQUEST_FAILED',
      errObj.message || `Request failed with HTTP ${response.status}`,
      errObj.details,
      { ...json, _trace: trace },
    );
  }

  return {
    data: json?.data as T,
    meta: json?.meta,
    message: json?.message,
    trace,
  };
}
