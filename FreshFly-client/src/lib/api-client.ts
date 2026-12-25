/**
 * Centralized REST client for the FreshFly backend (`/api/v1/*`).
 *
 * - Base URL comes only from `api-config.ts` (NEXT_PUBLIC_API_BASE_URL).
 * - Every request sends `credentials: "include"` so the Better Auth session
 *   cookie (httpOnly, set by `/api/auth/*`) travels on cross-origin REST calls
 *   to `:4000`. The server answers with an allowlisted origin + credentials
 *   CORS policy — never `*`.
 * - Responses use the server envelope (FreshFly-server/src/common/envelope.ts):
 *     success: `{ success: true, data, message? }`            (+ `meta` on lists)
 *     error:   `{ success: false, error: { code, message } }`
 *   `apiRequest` unwraps and returns `data`; `apiListRequest` returns
 *   `{ items: data, meta }`. Anything else (HTML error pages from a wrong
 *   base URL, proxies, truncated JSON) is surfaced as an `ApiClientError`
 *   instead of leaking a confusing shape into callers.
 *
 * This module is foundation only (Step 02): no page consumes it yet.
 * Domain wiring (catalogue, cart, checkout, ...) belongs to later steps and
 * must go through `api-endpoints.ts` paths, not hand-written strings.
 */

import { API_BASE_URL } from "./api-config";

/** Mirrors server `PaginationMeta` (envelope.ts). */
export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/** Result of a list endpoint: unwrapped `data` array plus pagination meta. */
export interface ApiListResult<T> {
  items: T[];
  meta: PaginationMeta;
}

/**
 * Stable error vocabulary. The first seven mirror the server's `ERROR_CODES`;
 * the rest are client-side transport failures (status 0), so callers can
 * distinguish "server said no" from "server never answered".
 */
export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "PAYLOAD_TOO_LARGE"
  | "SERVICE_UNAVAILABLE"
  | "INTERNAL"
  | "NETWORK_ERROR"
  | "ABORTED"
  | "UNKNOWN_ERROR";

export class ApiClientError extends Error {
  readonly code: ApiErrorCode;
  /** HTTP status, or 0 when no response was received. */
  readonly status: number;

  constructor(code: ApiErrorCode, message: string, status: number) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.status = status;
  }

  get isUnauthorized(): boolean {
    return this.code === "UNAUTHENTICATED";
  }
}

/** Query values: scalars, or arrays (joined with commas — server parses e.g. `stores=a,b`). */
export type ApiQueryValue = string | number | boolean | readonly (string | number)[] | null | undefined;
export type ApiQuery = Record<string, ApiQueryValue>;

export interface ApiRequestOptions {
  /** JSON-serializable body. Sent only when not `undefined`. */
  body?: unknown;
  query?: ApiQuery;
  /** Caller cancellation; combined with the internal timeout when provided. */
  signal?: AbortSignal;
  /** Per-request timeout in ms (default 15s). */
  timeoutMs?: number;
  /** Extra headers. `Content-Type` is set automatically for JSON bodies. */
  headers?: Record<string, string>;
}

const DEFAULT_TIMEOUT_MS = 15_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toErrorCode(value: unknown): ApiErrorCode {
  switch (value) {
    case "VALIDATION_ERROR":
    case "UNAUTHENTICATED":
    case "FORBIDDEN":
    case "NOT_FOUND":
    case "CONFLICT":
    case "RATE_LIMITED":
    case "PAYLOAD_TOO_LARGE":
    case "SERVICE_UNAVAILABLE":
    case "INTERNAL":
      return value;
    default:
      return "UNKNOWN_ERROR";
  }
}

function buildUrl(path: string, query?: ApiQuery): string {
  // Paths are app-relative (`/api/v1/...` from api-endpoints.ts). Absolute or
  // protocol-relative URLs are rejected so a credentialed request can never
  // be aimed at a third-party origin by accident.
  if (!path.startsWith("/") || path.startsWith("//")) {
    throw new TypeError(
      `API path must be app-relative and start with a single "/": ${path}`,
    );
  }
  const url = new URL(path, API_BASE_URL);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") continue;
      const text = Array.isArray(value) ? value.join(",") : String(value);
      if (text) url.searchParams.set(key, text);
    }
  }
  return url.toString();
}

async function parseJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text.trim()) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null; // non-JSON body (e.g. HTML error page) — handled by callers below
  }
}

/** Connection between a caller signal and the per-request timeout. */
function requestSignal(options: ApiRequestOptions): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const onCallerAbort = () => controller.abort();
  if (options.signal) {
    if (options.signal.aborted) controller.abort();
    else options.signal.addEventListener("abort", onCallerAbort, { once: true });
  }
  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timeout);
      options.signal?.removeEventListener("abort", onCallerAbort);
    },
  };
}

async function send(path: string, method: string, options: ApiRequestOptions): Promise<unknown> {
  const { signal, cleanup } = requestSignal(options);
  const url = buildUrl(path, options.query); // TypeError on bad paths must not be masked as a network error
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      credentials: "include",
      cache: "no-store",
      signal,
      headers: {
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
      },
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    });
  } catch (err) {
    if (options.signal?.aborted || (err instanceof DOMException && err.name === "AbortError" && options.signal?.aborted)) {
      throw new ApiClientError("ABORTED", "Request was cancelled.", 0);
    }
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiClientError("NETWORK_ERROR", "Request timed out. Please retry.", 0);
    }
    throw new ApiClientError(
      "NETWORK_ERROR",
      "Could not reach the server. Check that the API is running and NEXT_PUBLIC_API_BASE_URL is correct.",
      0,
    );
  } finally {
    cleanup();
  }

  const payload = await parseJson(response);

  if (!response.ok) {
    if (isRecord(payload) && payload.success === false && isRecord(payload.error)) {
      throw new ApiClientError(
        toErrorCode(payload.error.code),
        typeof payload.error.message === "string" && payload.error.message
          ? payload.error.message
          : "The server returned an error.",
        response.status,
      );
    }
    throw new ApiClientError(
      "UNKNOWN_ERROR",
      `Unexpected error response (HTTP ${response.status}).`,
      response.status,
    );
  }

  if (!isRecord(payload) || payload.success !== true || !("data" in payload)) {
    // A 2xx without the envelope means we did not reach the JSON API
    // (wrong base URL, proxy/Next.js HTML, ...). Fail loudly instead of
    // handing a malformed shape to callers.
    throw new ApiClientError(
      "UNKNOWN_ERROR",
      "Invalid API response envelope. Check NEXT_PUBLIC_API_BASE_URL points at the FreshFly server origin.",
      response.status,
    );
  }
  return payload;
}

/** Perform a request and return the unwrapped envelope `data`. */
export async function apiRequest<T>(path: string, options: ApiRequestOptions & { method?: string } = {}): Promise<T> {
  const payload = (await send(path, (options.method ?? "GET").toUpperCase(), options)) as { data: T };
  return payload.data;
}

/** Perform a list request and return `{ items, meta }` from the envelope. */
export async function apiListRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<ApiListResult<T>> {
  const payload = (await send(path, "GET", options)) as { data: T[]; meta?: PaginationMeta };
  if (!Array.isArray(payload.data) || !isRecord(payload.meta)) {
    throw new ApiClientError("UNKNOWN_ERROR", "Invalid API list response: missing data/meta.", 200);
  }
  return { items: payload.data, meta: payload.meta as PaginationMeta };
}

/** Convenience verbs over `apiRequest`. Domain steps should prefer these. */
export const api = {
  get<T>(path: string, options?: ApiRequestOptions): Promise<T> {
    return apiRequest<T>(path, { ...options, method: "GET" });
  },
  list<T>(path: string, options?: ApiRequestOptions): Promise<ApiListResult<T>> {
    return apiListRequest<T>(path, options);
  },
  post<T>(path: string, body?: unknown, options?: ApiRequestOptions): Promise<T> {
    return apiRequest<T>(path, { ...options, method: "POST", body });
  },
  patch<T>(path: string, body?: unknown, options?: ApiRequestOptions): Promise<T> {
    return apiRequest<T>(path, { ...options, method: "PATCH", body });
  },
  put<T>(path: string, body?: unknown, options?: ApiRequestOptions): Promise<T> {
    return apiRequest<T>(path, { ...options, method: "PUT", body });
  },
  delete<T>(path: string, options?: ApiRequestOptions): Promise<T> {
    return apiRequest<T>(path, { ...options, method: "DELETE" });
  },
};
