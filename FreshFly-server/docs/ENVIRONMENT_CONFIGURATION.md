# Environment Configuration (Step 02)

Single source of truth: `src/config/env.ts` — zod-validated at import, fail-fast, error messages name fields only (never values). No other module reads `process.env` directly (except `dotenv/config` bootstrap inside `env.ts`).

## 1. Variables

| Variable | Required? | Default | Purpose / notes |
|---|---|---|---|
| `PORT` | no | `4000` | Listener port (local `index.ts` only; serverless ignores) |
| `NODE_ENV` | no | `development` | `development \| test \| production`; drives HSTS, log verbosity defaults |
| `MONGODB_URI` | **yes** | — | Atlas connection string. Server-only secret. |
| `MONGODB_DB_NAME` | no | `freshfly` | Database name (tests use `freshfly_test`) |
| `BETTER_AUTH_SECRET` | **yes** | — | ≥ 32 chars enforced. Server-only secret. |
| `BETTER_AUTH_URL` | **yes** | — | Public base URL of this server |
| `CLIENT_URL` | **yes** | — | Sole CORS allowlisted origin + Better Auth trusted origin. Must be an exact origin URL. |
| `SERVER_URL` | no (required by payments phase) | — | Public server base for gateway callbacks/IPN |
| `LOG_LEVEL` | no | `info` | `fatal\|error\|warn\|info\|debug` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | no (Step 03) | — | Google OAuth; server-only. Must be set **together** (blank = unset): a half-pair fails startup naming both fields. Provider registered only when both are present; redirect URI `<BETTER_AUTH_URL>/api/auth/callback/google` |
| `MAIL_PROVIDER` / `MAIL_API_KEY` | no (Step 03) | — | Transactional mail; server-only |
| `SSLCOMMERZ_STORE_ID` / `SSLCOMMERZ_STORE_PASSWORD` / `SSLCOMMERZ_SANDBOX` | no (sandbox setup phase) | sandbox=`true` | Paired gateway credentials; **server-only**. This implementation only enables sandbox; `false` fails closed and never selects live |
| `ORDER_PAYMENT_EXPIRY_MINUTES` | no | `30` | Lifetime of an unpaid online order reservation |
| `GEMINI_API_KEY` | no (AI phase) | — | Gemini support topic selection; server-only and never sent to the client or logged |
| `GEMINI_MODEL` | no (AI phase) | `gemini-2.5-flash` | Server-selected Gemini model; validated model name, server-only config |
| `STORAGE_BUCKET` / `STORAGE_ACCESS_KEY` / `STORAGE_SECRET_KEY` | no (catalogue phase) | — | Object storage; server-only |

The required set is exactly the original scaffold contract — existing deployments keep working; optional vars become mandatory only in their owning phase (enforced then by tightening the schema).

## 2. Rules

- `.env.example` contains placeholders only (`<…>`), never real values. Copy to `.env` locally; **never commit `.env`**. Production values live in the host's secret store (Vercel env / host env), not in files.
- Development vs production differ only by values (`NODE_ENV`, `CLIENT_URL`, URLs, `*_SANDBOX`): no code branches on ad-hoc env reads. Production additionally gets HSTS and longer DB-probe timeout in `/health/database`.
- Tests (`tests/setup.ts`) inject dummy values for every required var **only if unset**, use DB name `freshfly_test`, and never read real credentials.
- Secrets rotation: `BETTER_AUTH_SECRET` rotation invalidates sessions (plan a maintenance window); `MONGODB_URI` rotation via Atlas user/password reset + redeploy; provider keys per provider dashboards. None may be logged — the logger redacts secret-named keys, and env validation errors never echo values (unit-tested).
- Client exposure: the Next.js client receives only *public* values it sets itself (e.g. its own `NEXT_PUBLIC_API_BASE_URL`). No server var above is ever sent in an API response; `/health*` responses were verified to contain no URIs/secrets.
- SSLCommerz sandbox credentials are optional at server startup but required to initiate/verify payments. Missing/partial credentials fail closed; an explicit `SSLCOMMERZ_SANDBOX=false` disables SSLCommerz in this implementation. Live endpoints are not available in this code.

## 3. Verification performed

`parseEnv` unit tests: defaults applied; missing/short secret throws naming the field without leaking the value; malformed URL rejected; optional integration vars accepted when present and absent.
