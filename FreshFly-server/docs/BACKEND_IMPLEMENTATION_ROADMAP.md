# FreshFly Backend — Implementation Roadmap & Testing Strategy (Step 01 Planning)

**Status:** Historical sequence + gates for Step 02 onward. Backend implementation has progressed through Phase 8; the roadmap remains useful for sequencing, but its original scope bullets are proposals rather than proof of implementation.

## 1. Testing strategy (cross-phase)

No test runner exists on the server yet (frontend vitest install also never completed — see architecture doc §9; tracked as its own frontend follow-up, not a backend blocker). Baseline introduced **with Phase 1**, not as separate scaffolding:

| Layer | Tooling (planned Step 02 deps) | What it covers here |
|---|---|---|
| Unit | Vitest | Pricing/totals (poisha), coupon rules, order/payment state machines, validators, money/ids helpers, ownership predicates — pure, no DB |
| Integration/API | Vitest + Supertest against the real Express `app` + ephemeral/test Atlas DB (or mongodb-memory-server) | Every route in `API_SPECIFICATION.md`: happy path + validation + envelope shape |
| AuthN/AuthZ | Integration suites per role matrix | Anonymous/customer/manager/admin × each route group; cross-user IDOR attempts (other's order/address/cart/product → 403/404); role-escalation attempts (role in body) |
| Payment verification | Fake SSLCommerz integration + synthetic IPN payloads | Valid IPN → paid exactly once; tampered signature, wrong amount, replay/duplicate IPN, return-without-IPN → **never** paid; refund pending→confirmed only via gateway confirmation |
| Database | Integration on disposable DB | Stock reserve/commit/release races (parallel orders), idempotent order placement, unique-constraint conflicts, transaction rollback on failure |
| Providers | Fakes at `integrations/*` interfaces | Mail/Gemini/storage/SSLCommerz/SMTP failures degrade gracefully; no real provider calls in CI |
| Contract/regression | API tests mirroring client expectations | Shop filter params verbatim, envelope/meta shape, error codes the future typed client will switch on |

Rules: tests are part of each phase's exit criteria (below); a phase is not "done" on manual curl evidence. CI runs unit+integration on every PR; no test may depend on production env or real credentials.

## 2. Phases

### Phase 0 — Foundations (Step 02 candidate)
- D1 is resolved: Mongoose domain models use a cached Mongoose pool; Better Auth retains the official driver pool. See `DATABASE_CONNECTION_STRATEGY.md`.
- Mongoose is already installed and used for domain models. Any future test or security dependencies (e.g. a different DB harness) require a focused justification before adoption.
- `src/app.ts`: mount `/api/v1` router skeleton (404 envelope), keep auth-first ordering; env additions per integration (Google, mail, SERVER_URL, SSLCommerz sandbox, Gemini, storage) as zod fields.
- `common/` (ApiError, envelope, pagination, money, logger), middlewares (authenticate/authorize/validate/error/rate-limit), `tests/` harness + factories/fakes.
- **Gate:** typecheck + tests green; `/health` unchanged; no domain endpoints yet.

### Phase 1 — Auth, roles, guards
- Better Auth: role/storeId fields, Google provider, reset mail via mail integration, session cookie review, rate limits.
- `requireAuth`/`requireRole`; admin-owned manager creation/approval + store linkage; seeded admin path (documented runbook, no code backdoor).
- **Gate:** authZ matrix suite green (incl. role-in-body escalation, cross-role route access); reset flow works end-to-end against the existing `/reset-password` UI shell (with the client-side `resetPassword` call wired by the frontend task).

### Phase 2 — Catalogue domain
- Categories, stores (public reads + admin/manager writes), products + inventory counters, reviews, delivery coverage; image storage integration; seed migration plans for catalogue data (replacing Unsplash hotlinks).
- Wire client shop/detail (frontend task, tracked separately).
- **Gate:** shop filter contract tests (`q/category/sort/min/max/stores/sale` + meta) green; manager ownership tests (other store's product → 404/403).

### Phase 3 — Cart, wishlist, coupons
- Server cart/wishlist, guest-merge rule, coupon validation/redemption, server pricing.
- Client cart keys re-scoped (sign-out behaviour) in the frontend task.
- **Gate:** pricing parity tests (poisha), stock-cap conflicts, coupon window/limit tests.

### Phase 4 — Orders + SSLCommerz
- Order placement (transaction: order+reserve+cart-clear, idempotency), lifecycle state machine, customer order views/cancel; payments module (initiate/return/IPN/refund, sandbox).
- Confirmation page switched to fetched status (frontend task).
- **Gate:** payment verification suite (§1) green incl. replay/tamper cases; stock race tests; COD path tests.

### Phase 5 — Customer account completion
- Profile/addresses/password/delete (D7 policy implemented), customer dashboard aggregates.
- **Gate:** ownership suite for addresses/orders; account-deletion policy tests.

### Phase 6 — Store-manager back office
- Store profile, product/inventory CRUD + bulk, fulfilment groups, sales/transactions (verified receipts), own support queue, session management UI wiring.
- **Gate:** cross-store isolation suite (manager A cannot read/mutate store B anything).

### Phase 7 — Admin back office
- Users/managers/stores/products moderation, analytics/overview aggregates, transactions + refunds, settings, support queues, exports.
- **Gate:** admin-only matrix green; refund lifecycle tests; last-admin protection.

### Phase 8 — Support and grounded AI support (implemented narrowly)
- Implemented: scoped support tickets/history/replies and a customer-only Gemini topic selector whose answers are rendered from verified catalogue, delivery, owned-order, and fixed policy data.
- Not implemented: attachments, contact, newsletter, meal plans/shopping lists, recommendations, or AI-driven mutations.
- **Gate:** Atlas support lifecycle/ownership tests and fake-provider safety/quota tests are recorded in `docs/PHASE_8_SUPPORT_AI_REPORT.md`; the complete backend integration suite still has failures in earlier-phase tests that are documented there.

### Phase 9 — Hardening & launch gates
- Rate-limit/CORS/cookie production review, secrets inventory, `npm audit` triage, backup/restore drill, IPN-reachability check, showcase routes gated/removed (D6), live SSLCommerz + Google + mail verification (§8 of integrations doc).
- **Gate:** security doc §10 checklist signed off.

## 3. Sequencing notes

- Each phase lands its matching frontend wiring (replacing that screen's mock module) in the paired frontend change — backend-only "big bang" integration is explicitly avoided.
- The response envelope + error codes freeze at Phase 0; later phases add codes only additively.
- Multi-store fulfilment groups (D5) are built in Phase 4 (orders) — deciding it later would rewrite Phase 4–7, so it is a Phase-0/1 decision gate.

## 4. Unresolved decisions tracker (from architecture doc §9)

D1 Mongoose/shared client (Phase 0 spike) · D2 poisha (assumed; confirm Phase 0) · D3 mail provider · D4 storage provider (+public vs signed URLs per asset) · D5 fulfilment groups (gate before Phase 4) · D6 showcase routes (gate before launch) · D7 account-deletion retention (gate before Phase 5) · D8 category admin UI (pass-1 seed assumption) · D9 SSLCommerz sandbox access (gate before Phase 4) · plus: real delivery fees/zones, payment-expiry window, support-ticket default assignment, migration tooling choice.

## 5. Definition of done (every phase)

Code + tests + docs updated in the same change; typecheck/lint/build green; no new secret reaches the client; no endpoint trusts client price/role/ownership/status; frontend screen wired or explicitly deferred with a tracked note. **Step 01 ends here — awaiting approval before Step 02.**
