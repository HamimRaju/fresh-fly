# FreshFly Production Connection Diagnostic — Step 01

**Audit date:** 2026-12-25  
**Mode:** Read-only. No application, Vercel, or database changes were made.

## Executive finding

The production frontend is reaching the intended backend successfully. Production API health, MongoDB health, CORS, catalogue routes, and response envelopes all pass.

**Root cause established: the production MongoDB collections for categories, stores, and products are empty.** The public endpoints return successful responses with zero rows, which explains the empty Shop, Categories, and Sale states. This is not a frontend-to-backend connection, API URL, CORS, MongoDB availability, endpoint, or response-format failure. Draft/unpublished records are not the explanation: there are no records in any of the audited collections.

## Check results

| Check | Result | Evidence |
|---|---|---|
| Frontend production API URL | **PASS** | Authenticated Vercel production environment resolves `NEXT_PUBLIC_API_BASE_URL` to `https://freshfly-server-zeta.vercel.app`, the responding FreshFly backend. |
| Frontend-to-backend connectivity | **PASS** | Read-only GET requests to the configured backend returned responses. |
| Shop, Categories, and Sale endpoints | **PASS** | The three expected public catalogue routes returned HTTP 200 and successful API envelopes. |
| API response format | **PASS** | Categories returned an array in `data`; product lists returned `data` plus pagination `meta`, matching the frontend client’s expectations. |
| Production CORS/origin | **PASS** | Backend production `CLIENT_URL` is `https://fresh-fly.vercel.app`. Requests with that origin received matching `Access-Control-Allow-Origin` and `Access-Control-Allow-Credentials: true`. |
| Backend production environment | **PASS** | Effective production configuration reports `NODE_ENV=production`; the backend and client origins are consistent. Secret values were not recorded. |
| Backend health | **PASS** | `GET /health` returned HTTP 200 with application status `ok`. |
| Backend-to-MongoDB connectivity | **PASS** | `GET /health/database` returned HTTP 200 with database status `ok`; a read-only connection using the backend’s production environment also connected and pinged successfully. |
| Production catalogue records | **FAIL** | The configured production database has zero category, store, and product records. |
| Product/category publication state | **PASS — checked** | No documents exist, so no inactive categories or draft/archived products are being hidden by publication filters. |
| Vercel configuration access | **PASS** | Authenticated read-only Vercel CLI access was available for both projects; no settings were changed. |

## Frontend audit

- `FreshFly-client/src/lib/api-config.ts` reads `NEXT_PUBLIC_API_BASE_URL`, requires it in production, and resolves it to a backend origin. The production value does not contain a path suffix.
- `FreshFly-client/src/lib/api-client.ts` sends credentialed requests, unwraps the standard `{ success, data, ... }` envelope, validates list `data` and `meta`, and distinguishes network, HTTP, and malformed-envelope errors.
- Shop requests:
  - `GET /api/v1/categories`
  - `GET /api/v1/stores`
  - `GET /api/v1/products` (with the current shop filters and pagination)
- Home Categories requests `GET /api/v1/categories`.
- Sale requests `GET /api/v1/products?sale=1&sort=discount&page=1&limit=4`.
- Transport/API failures have separate error states. The observed empty messages are consistent with successful empty API results, not swallowed connection errors.

## Live production endpoint verification

Requests were sent to the configured production backend with the production frontend origin.

| Request | HTTP | Result |
|---|---:|---|
| `GET /health` | 200 | `success: true`, application `ok` |
| `GET /health/database` | 200 | `success: true`, database `ok` |
| `GET /api/v1/categories` | 200 | `success: true`, `data` array length 0 |
| `GET /api/v1/products?limit=1` | 200 | `success: true`, `data` array length 0, `meta.total` 0 |
| `GET /api/v1/products?sale=1&limit=1` | 200 | `success: true`, `data` array length 0, `meta.total` 0 |

## Backend filters and database counts

The production database name is `freshfly`. The collections exist, but read-only counts and grouped status counts returned:

| Collection | Total | State counts |
|---|---:|---|
| `categories` | 0 | `isActive=true`: 0; `isActive=false`: 0 |
| `stores` | 0 | No status groups |
| `products` | 0 | `active`: 0; `draft`: 0; `archived`: 0 |

The public categories service filters on `isActive: true`. The public products service filters on `status: "active"` and excludes products whose store is suspended or missing. Sale results further require `compareAtPoisha` to be greater than `pricePoisha`. None of these filters can produce the observed zero results from the current database because all three collections have no documents.

The code’s product states are `active`, `draft`, and `archived`; there is no separate `published` field. The seed catalogue currently defaults products to `draft` and stores to `pending`, so a future data load must use the approved activation/moderation workflow before expecting public product results. No seed script was run.

## Vercel findings

- Authenticated access was available for the frontend and backend Vercel projects.
- The frontend production environment has `NEXT_PUBLIC_API_BASE_URL` configured to the reachable backend origin above. The effective frontend origin is `https://fresh-fly.vercel.app`.
- The backend production environment reports `NODE_ENV=production`, `MONGODB_URI` present, and `MONGODB_DB_NAME=freshfly`. Its effective `CLIENT_URL` matches the frontend origin; `BETTER_AUTH_URL` and `SERVER_URL` match the backend origin.
- Vercel production deployment listings include Ready deployments for both projects. Older deployment failures are present in history, but the currently configured backend answered the live checks successfully.
- Database credentials, auth secrets, and other secret values were not printed or included in this report.

## Root cause and limitations

**Established immediate cause:** the configured production database contains no categories, stores, or products. The site receives successful empty results and renders its empty states.

**Not established:** why the production catalogue is empty (for example, whether catalogue data was never loaded or whether a different database was intended). No expected production record counts or authoritative catalogue source were provided for comparison.

The production API and database were checked directly, but no browser DevTools session or user-specific browser state was inspected. The database audit reported counts/statuses only and did not read or expose document contents.

## Recommended fixes — priority order

1. **Confirm the intended production database.** Verify that the Vercel backend’s configured `freshfly` database is the approved production target before any write operation. If it is not, plan a reviewed configuration correction.
2. **Load approved catalogue data using an authorized, reviewed operation.** Ensure categories are active, products are `active`, products reference valid categories and non-suspended stores, and sale products have `compareAtPoisha > pricePoisha`. Do not apply the current seed catalogue unchanged: its products default to draft.
3. **Verify after the approved data load.** Recheck category/store/product totals and status counts, then confirm `GET /api/v1/categories`, `GET /api/v1/products`, and the sale-filtered product endpoint return the expected records.

No fixes were applied as part of this diagnostic. Production data or configuration changes require approval.
