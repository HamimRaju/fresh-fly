/**
 * Single source of truth for the backend origin on the client.
 *
 * Contract for the public backend origin:
 * - Prefer NEXT_PUBLIC_API_BASE_URL (canonical).
 * - NEXT_PUBLIC_BETTER_AUTH_URL is accepted as a compatibility fallback.
 * Both are public, browser-safe origins — never secrets.
 * - It is the backend SERVER ORIGIN only, e.g. `http://localhost:4000` locally
 *   or `https://fresh-fly-server.vercel.app` in production.
 * - No path suffix: do NOT include `/api/v1` or `/api/auth` — callers append
 *   those (REST: `${API_BASE_URL}/api/v1/...`, Better Auth appends `/api/auth`).
 *   A trailing `/api/v1` or `/api` segment is stripped defensively so a
 *   misconfigured value still resolves to the origin instead of doubling paths.
 * - No trailing slash (stripped here).
 *
 * Resolution:
 * - configured value wins in every environment;
 * - empty/unset outside production → `http://localhost:4000` (local dev);
 * - empty/unset in production → throw immediately, naming the variable.
 *   Silently falling back to the Next.js origin (the old behaviour) made
 *   Better Auth call `:3000/api/auth/...` and 404 with a misleading network
 *   error. The hosting dashboard must set NEXT_PUBLIC_API_BASE_URL for
 *   production builds — see `.env.example` in this package. Next.js freezes
 *   NEXT_PUBLIC_* values at build time, so redeploy after changing them.
 */

const LOCAL_DEV_ORIGIN = "http://localhost:4000";

function stripTrailingSlashes(value: string): string {
  return value.replace(/\/+$/, "");
}

/** Strip a mistaken `/api/v1` or `/api` suffix (with optional trailing slash). */
function stripApiSuffix(origin: string): string {
  return origin.replace(/\/api(?:\/v1)?$/, "");
}

/**
 * Resolve the backend origin from a raw env value. Exported pure for tests.
 * Throws (naming NEXT_PUBLIC_API_BASE_URL, never echoing secrets) when the
 * value is an invalid URL, or when production has no value configured.
 */
export function resolveApiBaseUrl(
  configured: string | undefined,
  nodeEnv: string | undefined,
  betterAuthUrlFallback?: string,
): string {
  const trimmed = configured?.trim() || betterAuthUrlFallback?.trim() || "";
  if (!trimmed) {
    if (nodeEnv === "production") {
      throw new Error(
        "NEXT_PUBLIC_API_BASE_URL (or NEXT_PUBLIC_BETTER_AUTH_URL) is not set. " +
          "Set it to the backend origin " +
          "(e.g. https://fresh-fly-server.vercel.app) in the hosting dashboard " +
          "for production builds; see FreshFly-client/.env.example.",
      );
    }
    return LOCAL_DEV_ORIGIN;
  }

  const origin = stripApiSuffix(stripTrailingSlashes(trimmed));
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    throw new Error(
      "NEXT_PUBLIC_API_BASE_URL is not a valid URL. Set it to the backend " +
        "origin only (scheme + host + optional port, no path).",
    );
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(
      "NEXT_PUBLIC_API_BASE_URL must use http:// or https://.",
    );
  }
  // Rebuild from protocol+host so any stray path/query/fragment cannot leak
  // into request URLs built by string concatenation.
  return `${parsed.protocol}//${parsed.host}`;
}

/** Backend server origin (no trailing slash, no `/api/v1` suffix). */
export const API_BASE_URL = resolveApiBaseUrl(
  process.env.NEXT_PUBLIC_API_BASE_URL,
  process.env.NODE_ENV,
  process.env.NEXT_PUBLIC_BETTER_AUTH_URL,
);

/** REST base: `${API_V1_BASE_URL}/products`, etc. */
export const API_V1_BASE_URL = `${API_BASE_URL}/api/v1`;

/** Better Auth base for `createAuthClient` (it appends `/api/auth`). */
export const AUTH_BASE_URL = API_BASE_URL;
