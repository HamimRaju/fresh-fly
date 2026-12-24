# FreshFly Backend — Folder Structure & Layer Responsibilities (Step 01 Planning)

**Status:** Original structure proposal, incrementally implemented through Phase 8. `modules/support`, `modules/ai`, and `integrations/gemini` now contain the Phase 8 backend support/AI implementation; contact/newsletter, meal-plans, shopping-lists, recommendations, and storage remain unimplemented.

## 1. Principles

- **Module per domain, layers inside the module.** A feature's routes/controller/service/repository/model/validators live together (`modules/orders/…`), so deleting or extracting a domain touches one folder.
- **Controllers are thin**: parse → validate → call service → shape envelope. No business rules, no queries in controllers.
- **Services own business rules** and cross-module orchestration (e.g. order service calls product service for stock, payment service for initiation). Services never import another module's repository/model directly — only its service interface.
- **Repositories own persistence**: all Mongoose queries for that module. Services stay persistence-agnostic and unit-testable with fake repositories.
- **Validators (zod) own the API edge contract**; Mongoose schemas own persistence invariants. A request is validated by zod first, then model invariants re-checked by Mongoose.
- **Integrations own external SDKs** (Better Auth, SSLCommerz, Gemini, mail, storage). Domain modules depend on integration *interfaces*, so tests run with fakes and providers can be swapped.
- `app.ts` ≠ `index.ts`: wiring vs process entry (Vercel-compatible, already scaffolded).

## 2. Proposed tree

```
FreshFly-server/
├── src/
│   ├── index.ts                  (exists) process entry: listen only
│   ├── app.ts                    (exists) transport wiring: CORS → /api/auth → json → /api/v1 → errors
│   ├── config/
│   │   ├── env.ts                (exists) zod-validated env, fail-fast, names only in errors
│   │   ├── db.ts                 (exists) MongoClient/getDb — evolves to Mongoose connection singleton (D1)
│   │   └── constants.ts          pagination defaults, limits, fee/coupon rule constants
│   ├── integrations/             external providers behind interfaces (no SDK leakage into modules)
│   │   ├── better-auth/ auth.ts  (move of existing src/lib/auth.ts) instance + role/session helpers
│   │   ├── sslcommerz/           client.ts (initiate/validate/refund calls) types.ts signatures.ts
│   │   ├── gemini/               client.ts (model calls, timeouts, cost guard)
│   │   ├── mail/                 mailer.ts interface + provider impl (reset, transactional)
│   │   └── storage/              storage.ts interface (upload URL/presign or multipart) + impl
│   ├── middlewares/
│   │   ├── authenticate.ts       session resolve (tolerant) + requireAuth
│   │   ├── authorize.ts          requireRole(...roles); ownership helpers (ownStore, ownerOrStaff)
│   │   ├── validate.ts           zod schema → req.validated body/query/params
│   │   ├── rate-limit.ts         tiered limiters (auth, ai, payments, uploads, default)
│   │   ├── upload.ts             multipart, type/size checks → storage integration
│   │   └── error-handler.ts      ApiError → envelope; Mongoose/zod/unknown mapping; request-id logging
│   ├── common/
│   │   ├── api-error.ts          typed errors (code, status) — single error vocabulary
│   │   ├── async-handler.ts      Express 5 passes async rejections through; helper where needed
│   │   ├── envelope.ts           success/list/error response builders (+ meta)
│   │   ├── pagination.ts         page/limit parsing + meta builder
│   │   ├── money.ts              poisha ↔ BDT formatting/conversion (D2), rounding rules
│   │   ├── ids.ts                public order numbers, slugs, tran ids (server-generated)
│   │   └── types.ts              shared DTO/pagination types
│   ├── modules/                  one folder per domain (see §3)
│   │   ├── users/        {users,addresses}.routes/service/repository/model/validator/types
│   │   ├── stores/       stores.*
│   │   ├── categories/   categories.*
│   │   ├── products/     products.* (+ inventory logic inside product service)
│   │   ├── reviews/      reviews.*
│   │   ├── cart/         cart.*
│   │   ├── wishlist/     wishlist.*
│   │   ├── coupons/      coupons.*
│   │   ├── orders/       orders.* (+ state-machine.ts transitions, fulfilment groups)
│   │   ├── payments/     payments.* (+ sslcommerz callbacks, ledger reads)
│   │   ├── support/      support.* (tickets, ticket events/history)
│   │   ├── newsletter/   newsletter.*
│   │   └── ai/           AI support selector/quota; other AI surfaces remain future work
│   └── utils/
│       ├── logger.ts             structured logs, request ids, secret-redaction rules
│       └── dates.ts              BD locale/timezone helpers (delivery estimates, ranges)
├── tests/
│   ├── unit/                     pure services/utils (pricing, state machine, validators)
│   ├── integration/              supertest against Express app + test DB (authz matrix)
│   └── factories/fixtures        builders + fake integrations (mail, SSLCommerz, Gemini, storage)
├── docs/                         this planning set (BACKEND_*.md, API_SPECIFICATION.md, …)
├── .env.example                  (exists) extend per integration as providers are chosen
├── package.json                  (exists) deps added only in Step 02+ phases
└── tsconfig.json                 (exists) ESM NodeNext; tests excluded from build output
```

## 3. Module anatomy (identical in every module)

| File | Responsibility | Must **not** |
|---|---|---|
| `*.routes.ts` | Mount paths under `/api/v1`, attach middleware chain (auth → role → validate), map to controller | Contain logic; touch models |
| `*.controller.ts` | Read validated input, call service, send envelope | Query DB; contain rules; trust raw `req.body` |
| `*.service.ts` | Business rules, transactions, cross-module calls, ownership checks on the actual resource | Import Express types; format HTTP responses |
| `*.repository.ts` | All Mongoose queries for the module (find/filter/paginate/update), transaction session plumbing | Contain business decisions |
| `*.model.ts` | Mongoose schema, indexes, persistence invariants (Step 02+) | Express/zod-request concerns |
| `*.validator.ts` | zod schemas for body/query/params + response DTO shapes where useful | Persistence logic |
| `*.types.ts` | Module DTOs, enum consts (e.g. order states live in orders module) | Cross-module dumping ground |

## 4. Cross-cutting placement rules

- Shared enums used by ≥2 modules (roles, payment status) live in `common/` or the owning module and are imported — never re-declared.
- The order state machine lives in `modules/orders/state-machine.ts` (single source; manager/admin/customer views only *render* it).
- Anything calling an external SDK lives in `integrations/`; modules import an interface from there.
- Env access only via `config/env.ts` — no scattered `process.env` (existing scaffold already enforces this).
- No `src/lib/*-data` style shared mutable state on the server; mock modules are a frontend Phase-1 concept and do not carry over.

## 5. Migration path from the current scaffold (Step 02+)

1. `src/lib/auth.ts` → `src/integrations/better-auth/auth.ts` (import path updates only).
2. `src/config/db.ts` gains the Mongoose connection singleton; Better Auth adapter switches to the shared client (D1).
3. `src/app.ts` mounts the `/api/v1` router **after** the auth handler and JSON parser (auth handler must stay first).
4. Modules land one per roadmap phase (`BACKEND_IMPLEMENTATION_ROADMAP.md`), each with tests — never a big-bang rewrite.
5. `tests/` + test script/deps arrive with the first module (auth), not as a separate never-used scaffold.
