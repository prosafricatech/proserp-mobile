import {
  create,
  isAxiosError,
  isCancel,
  type AxiosError,
  type InternalAxiosRequestConfig,
} from 'axios';
import { env } from '../config/env';
import type { QueuedRequest } from '../lib/offline/outbox/types';

// Client-side replacement for live-repo's getAuthHeaders() (src/lib/utils/apiUtils.ts).
// The web app adds these headers server-side from the next-auth cookie; here we hold
// the session in memory (hydrated from SecureStore by AuthProvider) and add them per request.

declare module 'axios' {
  interface AxiosRequestConfig {
    // Per-request flag: the session check itself must not trigger another session check.
    skipSessionCheck?: boolean;
    // Development request log only: when the request was sent (see the end of this file).
    startedAt?: number;
  }
}

type Session = { token: string | null; organizationId: string | null };

const session: Session = { token: null, organizationId: null };
let onUnauthorized: (() => void) | null = null;

export const setApiSession = (next: Session) => {
  session.token = next.token;
  session.organizationId = next.organizationId;
};

// The session requests are sent with right now. AuthProvider keeps an offline copy of the
// signed-in user for this token (src/lib/offline/sessionSnapshot.ts).
export const getApiSession = (): Session => ({ ...session });

// Web's BFF also forwards the signed-in user's id (apiUtils getAuthHeaders → X-UserId), and
// some backend code relies on it.
let userId: string | null = null;
export const setApiUserId = (id: string | number | null | undefined) => {
  userId = id === null || id === undefined ? null : String(id);
};

export const setUnauthorizedHandler = (handler: (() => void) | null) => {
  onUnauthorized = handler;
};

const timezone = (() => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return '';
  }
})();

export const api = create({
  baseURL: env.apiBaseUrl,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'X-Timezone': timezone,
  },
});

// Sends a record the outbox saved on the device (src/lib/offline/outbox). Its client reference
// goes out unchanged on every attempt as an Idempotency-Key header: a backend that supports the
// header can ignore a repeat, and one that does not simply ignores it.
export const sendQueuedRequest = (request: QueuedRequest, clientReference: string) =>
  api.request({
    method: request.method,
    url: request.url,
    data: request.data,
    headers: { 'Idempotency-Key': clientReference },
  });

api.interceptors.request.use((config) => {
  // Multipart uploads: drop our default JSON Content-Type so the platform (browser or RN's
  // networking layer) sets `multipart/form-data; boundary=…` itself. Setting it by hand
  // leaves out the boundary and the server can't parse the body — the same reason
  // live-repo's BFF deletes Content-Type before forwarding FormData.
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    config.headers.delete('Content-Type');
  }
  if (session.token) {
    config.headers.Authorization = `Bearer ${session.token}`;
  }
  if (session.organizationId) {
    config.headers['X-OrganizationId'] = session.organizationId;
  }
  if (session.token && userId) {
    config.headers['X-UserId'] = userId;
  }
  return config;
});

// A 401 on one request doesn't prove the session is over (web never signs out on it:
// it only checks GET /getuser). So we only *report* it; AuthProvider verifies the
// session before signing out. A 401 without a token (POST /login) is just bad credentials.
const shouldVerifySession = (error: AxiosError) =>
  error.response?.status === 401 &&
  Boolean(error.config?.headers?.Authorization) &&
  !error.config?.skipSessionCheck;

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (shouldVerifySession(error)) onUnauthorized?.();
    return Promise.reject(error);
  }
);

// Field errors from a Laravel validation response, as { field: firstMessage }.
// Most endpoints use { errors: {...} } (422); POST /register uses { validation_errors: {...} }
// (400).
export const getFieldErrors = (error: unknown): Record<string, string> => {
  if (!isAxiosError(error)) return {};
  const data = error.response?.data as any;
  const bag: Record<string, string[] | string> | undefined =
    data?.errors ?? data?.validation_errors;
  if (!bag || typeof bag !== 'object') return {};
  return Object.fromEntries(
    Object.entries(bag).map(([field, messages]) => [
      field,
      Array.isArray(messages) ? messages[0] : String(messages),
    ])
  );
};

// Laravel-style error bodies: { message } or { errors | validation_errors: { field: [msg] } }.
export const getErrorMessage = (error: unknown, fallback = 'Something went wrong') => {
  if (isAxiosError(error)) {
    if (!error.response) {
      // No HTTP response at all: DNS/TLS/CORS/timeout. In dev, surface the real cause (the
      // request log at the end of this file prints it too).
      if (__DEV__) {
        const url = `${error.config?.baseURL ?? ''}${error.config?.url ?? ''}`;
        return `Cannot reach the server (${error.code ?? 'no code'}: ${error.message}) — ${url}`;
      }
      return 'Cannot reach the server. Check your connection.';
    }
    const data = error.response.data as any;
    const firstFieldError = Object.values(getFieldErrors(error))[0];
    return firstFieldError || data?.message || data?.error || fallback;
  }
  return error instanceof Error ? error.message : fallback;
};

// ---------------------------------------------------------------------------------------
// Development request log
// ---------------------------------------------------------------------------------------
// One line per request in the Metro terminal. Search the path under src/api/modules to find
// the service function that made the call:
//   [api] GET /employees?page=1&limit=10 → 200 (184 ms)
//   [api] POST /employees → 422 (95 ms) The given data was invalid. | first_name: The first name field is required.
//   [api] GET /hr-dashboard → 500 (1203 ms) Server Error @ /app/Http/Controllers/HrController.php:88
// Headers, request bodies and successful response bodies are never printed, so tokens and
// passwords stay out of the logs. Network failures, server errors and a 401 that triggers a
// session check use console.warn (a LogBox notice in the app); the rest is terminal-only.
// Release builds (__DEV__ false) don't register these interceptors at all.

const SENSITIVE_PARAM = /token|password|secret/i;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  !!value && Object.getPrototypeOf(value) === Object.prototype;

const describeRequest = (config?: InternalAxiosRequestConfig) => {
  const method = (config?.method ?? 'get').toUpperCase();
  const raw: unknown = config?.params;
  const params = isPlainObject(raw)
    ? Object.fromEntries(
        Object.entries(raw).map(([key, value]) => [key, SENSITIVE_PARAM.test(key) ? '***' : value])
      )
    : raw;
  // An empty baseURL keeps the line short: the path is what the services files contain.
  // Array brackets are shown decoded (ids[]=1, not ids%5B%5D=1) for readability.
  const path = api.getUri({ url: config?.url, params, baseURL: '' });
  return `${method} ${path.replace(/%5B/gi, '[').replace(/%5D/gi, ']')}`;
};

const describeError = (error: AxiosError) => {
  if (!error.response) {
    // DNS/TLS/timeout/wrong API URL: name the server the app tried to reach.
    return `${error.code ?? 'NO_CODE'}: ${error.message} (base ${api.defaults.baseURL})`;
  }
  const data: unknown = error.response.data;
  if (!isPlainObject(data)) return '';
  const fields = Object.entries(getFieldErrors(error))
    .map(([field, message]) => `${field}: ${message}`)
    .join('; ');
  return [
    typeof data.message === 'string' ? data.message : '',
    fields ? `| ${fields}` : '',
    typeof data.file === 'string' ? `@ ${data.file}:${String(data.line ?? '')}` : '',
  ]
    .filter(Boolean)
    .join(' ');
};

const elapsed = (config?: InternalAxiosRequestConfig) =>
  config?.startedAt ? ` (${Date.now() - config.startedAt} ms)` : '';

if (__DEV__) {
  api.interceptors.request.use((config) => {
    config.startedAt = Date.now();
    return config;
  });

  api.interceptors.response.use(
    (response) => {
      console.log(
        `[api] ${describeRequest(response.config)} → ${response.status}${elapsed(response.config)}`
      );
      return response;
    },
    (error: AxiosError) => {
      const status = error.response?.status;
      const line = `[api] ${describeRequest(error.config)} → ${status ?? 'no response'}${elapsed(error.config)}`;
      if (isCancel(error)) {
        console.log(`${line} canceled`);
        return Promise.reject(error);
      }
      const verifying = shouldVerifySession(error);
      const message = `${line} ${describeError(error)}${verifying ? ' — verifying the session' : ''}`;
      if (!error.response || (status ?? 0) >= 500 || verifying) {
        console.warn(message.trimEnd());
      } else {
        console.log(message.trimEnd());
      }
      return Promise.reject(error);
    }
  );
}
