# Backend Architecture — Fresh Fly

## Existing implementation (scaffolded 2026-12-20, Prompt 02)
`FreshFly-server/` only — **no business modules/APIs yet**: `src/config/env.ts` (Zod-validated env, fails fast), `src/config/db.ts` (shared official `mongodb` driver client + `getDb()`), `src/lib/auth.ts` (Better Auth instance, MongoDB adapter, email/password enabled — flows deferred), `src/app.ts` (Express 5; CORS→Better Auth handler mounted **before** `express.json()`; `GET /health`), `src/index.ts` (listen). ESM throughout (`"type":"module"`, NodeNext); dev via `tsx watch`, build via `tsc`. Everything from "Responsibilities & module boundaries" below is **proposed** architecture for Phase 3, to be built inside this scaffold — note the module list there describes future domains, not current files.

## Responsibilities & module boundaries (proposed, one module per domain)
`auth` · `users` · `stores` · `categories` · `products` (incl. inventory) · `cart` · `orders` · `payments` · `ai` · `admin/dashboard`. Each module: route → validation → service/business logic → repository/model. Cross-module access via services, not direct collection poking.

## API architecture (proposed)
REST/JSON under a versioned base (e.g. `/api/v1`), consistent envelope: success `{ success, data, message? }`, error `{ success:false, error:{code,message,details?} }` + correct HTTP status. Pagination envelope: `{ data, meta:{page,limit,total,totalPages} }`. See API_DOCUMENTATION.md.

## Business logic organization
Services own rules (stock decrement/restore, price recomputation, order/payment status transitions, ownership). Controllers stay thin; models enforce schema validation/indexes.

## AuthN/Z
Per AUTHENTICATION.md: authenticated identity + role on every request; `requireRole` middleware; per-resource ownership checks in services.

## Request validation
Schema-validate every body/query/param server-side (types, ranges, enums: role, order/payment status). Reject unknown/over-posted fields (esp. `role`, prices, totals from client).

## Error handling
Central error handler → consistent envelope; never leak stack traces/secrets; map DB/validation errors to 400/409; unknown → 500 logged.

## Security
Password hashing (bcrypt/argon2-class), parameterized queries via ODM, CORS allow-list (prod frontend origin), rate limits on auth + AI, helmet-style headers, secrets only in server env, no secret logging.

## Payments
SSLCommerz initiation + server-side validation + callback/IPN order sync — see PAYMENT_INTEGRATION.md.

## AI
Gemini called only from server `ai` module with catalogue context; quota/cost guards — see AI_ASSISTANT.md.

## Logging & monitoring
Structured request/error logs (no secrets/PII beyond need), health endpoint (`GET /health`), uptime check on chosen host. No logging/monitoring stack exists yet — pending.

## Testing strategy
Unit (services/validation), integration (API + in-memory/test MongoDB), role/ownership matrix tests, payment callback/IPN signature tests (sandbox), AI mocked in tests. See roadmap Phase 5.
