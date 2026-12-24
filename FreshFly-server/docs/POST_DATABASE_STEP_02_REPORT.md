# FreshFly — Post-Database Step 02 Report
## API Foundation & Environment Configuration

- **Date:** 2026-12-24
- **Inputs:** `POST_DATABASE_STEP_01_REPORT.md`, existing client/server routes, Better Auth config, `.env.example` files
- **Scope of this step:** A centralized frontend API client, env-based backend origin, credentialed
  JSON handling, and `/api/v1/*` endpoint alignment. **No mock page was connected and no commerce
  feature was implemented.** No real `.env`/`.env.local` file was created, edited, or overwritten;
  no secret values were printed. The full test suite was not run.

---

## 1. API client implementation details

All new code lives in `FreshFly-client/src/lib/` (no new dependency; plain `fetch`):

| File | Purpose |
|---|---|
| `api-config.ts` (new) | Single source of truth for the backend origin. Exports `API_BASE_URL`, `API_V1_BASE_URL`, `AUTH_BASE_URL`, and the pure `resolveApiBaseUrl()` resolver. |
| `api-client.ts` (new) | Credentialed JSON client: `apiRequest<T>` (unwraps envelope `data`), `apiListRequest<T>` (returns `{ items, meta }`), `api.get/list/post/patch/put/delete` conveniences, `ApiClientError`, `PaginationMeta` mirroring the server envelope. |
| `api-endpoints.ts` (new) | Every browser-facing `/api/v1/*` path as typed constants/helpers (see §4). Path segments are `encodeURIComponent`-escaped. |
| `auth-client.ts` (edited) | Now consumes `AUTH_BASE_URL` from `api-config.ts` instead of its own inline resolution, so Better Auth and REST always target the same backend origin. Public exports unchanged (`signIn`, `signUp`, `signOut`, `useSession`, `authClient`). |
| `__tests__/api-client.test.ts` (new) | Focused Vitest coverage for the resolver, client behaviour, and endpoint alignment. |

Client behaviour (`api-client.ts`):

- **Base URL:** built only from `API_BASE_URL` + an app-relative path. Absolute and
  protocol-relative paths (`https://…`, `//…`) are rejected with `TypeError`, so a credentialed
  request cannot be aimed at a third-party origin by mistake. (A focused test caught an early bug
  where this validation was masked as a network error; URL building now happens before the fetch
  try/catch, and the test passes.)
- **Query:** `query` scalars are serialized; `undefined`/`null`/`""` are skipped; arrays are
  comma-joined (the server parses e.g. `stores=a,b`).
- **Body/headers:** bodies are `JSON.stringify`-ed with `Content-Type: application/json`;
  GET/DELETE-without-body sends no content type. Requests use `cache: "no-store"` by default
  (authenticated data must not be served from a stale HTTP cache).
- **Timeout/cancellation:** 15 s default timeout (`timeoutMs` overridable), combined with any
  caller `AbortSignal`. Caller cancellation → `ABORTED`; timeout → `NETWORK_ERROR` (both status 0).
- **Envelope handling:** success unwraps `{ success: true, data, message? }`; lists additionally
  require `meta`. Server errors unwrap `{ success: false, error: { code, message } }` into
  `ApiClientError({ code, status, message, isUnauthorized })`, with codes mirroring the server's
  `ERROR_CODES` (`VALIDATION_ERROR`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`,
  `RATE_LIMITED`, `INTERNAL`) plus client-side `NETWORK_ERROR`/`ABORTED`/`UNKNOWN_ERROR`.
  A 2xx (or error) body without the envelope — e.g. an HTML page from a wrong base URL — becomes
  `UNKNOWN_ERROR` with a message pointing at `NEXT_PUBLIC_API_BASE_URL`, instead of leaking a
  malformed shape into callers. Request bodies/payloads are never logged.

## 2. Environment configuration

Contract for `NEXT_PUBLIC_API_BASE_URL` (documented in both `.env.example` files and `api-config.ts`):

- **Origin only** — scheme + host (+ port), e.g. `http://localhost:4000` locally or the deployed
  backend origin in production. No `/api/v1` or `/api/auth` suffix, no trailing slash. A trailing
  `/api/v1`/`/api` segment is stripped defensively, and the value is rebuilt from
  `protocol//host` so stray paths/queries cannot leak into concatenated request URLs.
- **Production:** required. Must be set in the client host's dashboard (e.g. Vercel) for production
  builds. `resolveApiBaseUrl` now **throws at startup naming the variable** when it is unset/empty
  in production — replacing the old behaviour where Better Auth silently fell back to the Next.js
  origin (`:3000/api/auth/...` → 404 with a misleading network error). This resolves the Step-01
  production auth base-URL issue at the code/config level; whether the hosted dashboard actually
  has the variable set cannot be verified from this repo and remains an ops check (see §6).
- **Local dev:** unset/empty falls back to `http://localhost:4000`; the existing local
  `.env.local` (untouched) already sets this explicitly.
- Invalid URLs and non-http(s) schemes throw immediately, naming the variable (values are public
  origins, but error messages deliberately do not echo configuration back).

Changes made:

- `FreshFly-client/.env.example` — rewritten with the contract above; removed the unused
  `NEXT_PUBLIC_APP_URL` (never referenced in code; flagged in Step 01). The local `.env.local`
  still contains it harmlessly and was not modified.
- `FreshFly-server/.env.example` — targeted comment additions only (file already had unrelated
  pre-existing modifications, preserved): the client's `NEXT_PUBLIC_API_BASE_URL` must equal the
  `BETTER_AUTH_URL`/`SERVER_URL` origin in every environment, local overrides belong in the
  server's `.env.local`, and `CLIENT_URL` must be the exact client origin. No values changed.
- No server env validation changes were needed: `BETTER_AUTH_URL`, `CLIENT_URL`, and `SERVER_URL`
  are already required/validated URLs with trailing-slash stripping in `src/config/env.ts`.

## 3. Authentication / cookie handling

- **Better Auth (unchanged wire behaviour, shared origin):** `createAuthClient({ baseURL: AUTH_BASE_URL })`;
  the client appends `/api/auth`. Because `api-config.ts` is now the only resolver, auth and REST
  calls cannot drift to different backends via divergent env handling.
- **REST calls:** every request sends `credentials: "include"`, so the httpOnly Better Auth session
  cookie set by `/api/auth/*` is presented on cross-origin `/api/v1/*` calls to the backend origin.
  The server already answers with an explicit allowlisted origin (`CLIENT_URL`, plus
  `http://localhost:3000` outside production) and `credentials: true` — never `*` — and its cookie
  policy (`httpOnly`, `SameSite=None; Secure` for https/production, `Lax` for local http) is
  unchanged and compatible with this client. No tokens are stored or handled client-side.
- **No auth-flow changes:** sign-in/sign-up/Google/sign-out forms, session hooks, password-reset
  stubs, role selection, and route guards were deliberately left untouched (Step 03+ concerns).
  Server RBAC (`authenticate`/`requireAuth`/`requireRole`) remains authoritative; the client sends
  no role claims.

## 4. Endpoint alignment

`api-endpoints.ts` mirrors the verified server surface (`src/app.ts` → `/api/v1` →
`src/modules/router.ts` → module routers). Coverage:

- **Customer:** `users/me*` (profile, password, overview, addresses + default action),
  `categories`, `stores`, `products` (+ detail by id-or-slug, reviews), `delivery/coverage`,
  `cart` (root/items/item/coupon/merge), `wishlist`, `coupons/validate`,
  `orders` (create/list/detail/cancel/reorder), `payments/initiate|retry`.
- **Store Manager:** dashboard, reports, sales, transactions, orders (+ detail, fulfilment),
  `store` (GET/PUT), products (+ detail, bulk), inventory (+ adjustments list/create).
- **Admin:** dashboard, users (+detail), orders (+detail/status), payments, reviews (+delete),
  delivery-config, `reports/:kind`, audit-logs, categories/stores/products/coupons CRUD sub-trees.
- **Support/AI:** tickets (list/create/detail/history/replies/status/update/assignment/claim), `ai/ask`.
- **Root:** `GET /health` (liveness, mounted outside `/api/v1` in `app.ts`).

Deliberate exclusions, per the "do not invent endpoints" rule:

- `payments/return` and `payments/ipn` — SSLCommerz gateway callbacks (browser redirect /
  server-to-server), never fetch targets for this client.
- Paths from stale client TODO comments that **do not exist** server-side — contact endpoint,
  `/admin/customers`, `/admin/store-managers`, `/admin/overview`, `/admin/analytics`,
  `/admin/transactions`, `/admin/settings`, `/admin/support-tickets`, `/store/profile`,
  `/store/products` — are absent; correct equivalents (e.g. `/admin/dashboard`, `/admin/payments`,
  `/admin/reports/:kind`, `/store-manager/...`) are provided instead.
- `/api/auth/*` paths — owned by Better Auth via `auth-client.ts`, not hand-written.

No page/component imports the new modules yet, so runtime behaviour of the existing app is unchanged.

## 5. Focused validation results

Run from `FreshFly-client/`; the full test suite was **not** run, per instructions.

| Check | Command | Result |
|---|---|---|
| Focused unit tests | `npx vitest run src/lib/__tests__/api-client.test.ts` | **12/12 passed** — resolver (strip suffix/slashes, dev fallback, production throw, invalid URL), credentialed request + envelope unwrap, JSON body/query serialization, list `meta`, error-envelope mapping, network-failure distinction, malformed-envelope rejection, absolute-path rejection, `/api/v1` endpoint alignment |
| Typecheck | `npm run typecheck` (`tsc --noEmit`) | **Passed** (no output) |
| Lint (touched files) | `npx oxlint src/lib/api-config.ts src/lib/api-client.ts src/lib/api-endpoints.ts src/lib/auth-client.ts src/lib/__tests__/api-client.test.ts` | **Passed** (exit 0, no findings) |
| Production build | `npm run build` | **Passed** — all routes prerendered as before. Note: the build loaded the existing local `.env.local`, so it does not exercise the production-missing-variable path; that path is covered by the unit test above |

Not run: full Vitest suite, server tests, live client↔server calls (no domain page consumes the
client yet, and Step 02 forbids connecting commerce pages).

## 6. Remaining blockers

Unchanged from Step 01 except where noted; none are in Step-02 scope:

1. **Foundation is unused** — no page calls `api-client.ts` yet. Wiring catalogue/cart/checkout/
   orders/profile/admin/manager/support is later-step work (Step 03+), including the DTO shape
   mappings documented in Step 01 §5 (poisha↔taka, ObjectId/slug routing, status vocabularies).
2. **Hosted env unverified** — production `NEXT_PUBLIC_API_BASE_URL` (client host) and the matching
   server `BETTER_AUTH_URL`/`SERVER_URL`/`CLIENT_URL` must be confirmed in the hosting dashboards;
   the code now fails fast instead of silently misrouting, but cannot set dashboard variables.
3. **Payments still unconfigured server-side** — SSLCommerz credentials empty in the local server
   env (sandbox must be provisioned server-only before any payment wiring).
4. **Password reset still incomplete** — server has no `sendResetPassword`/mail provider; client
   reset form remains a stub. Registration role UX and password-copy drift also untouched.
5. **No client-side route guards** for `/admin/*` and `/store-manager/*` yet — must precede wiring
   real admin/manager data (server RBAC already enforces).
6. **Minor:** `FreshFly-client/README.md` is still the stale Vite template text (pre-existing,
   unrelated to this step); `.oxlintrc`/Vitest config warnings predate this change. The local
   client `.env.local` still defines the now-undocumented `NEXT_PUBLIC_APP_URL` (harmless, untouched
   per rules).

---

**Step 02 status: complete.** API foundation, env contract, credentialed envelope handling, and
endpoint alignment are in place and validated; stopped here without starting Step 03.
