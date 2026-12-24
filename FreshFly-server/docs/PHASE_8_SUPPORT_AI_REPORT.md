# Phase 8 — Support Tickets and Grounded AI Support Report

**Date:** 2026-12-24  
**Scope:** Backend only. Phase 6/7 work was preserved. No frontend or environment-file edits, deployment, commit, push, history rewrite, or broad/destructive database operation was made.  
**Verdict:** **Phase 8 implementation and its Atlas integration tests pass. The full backend test command is not green because seven integration assertions in earlier-phase suites fail; those failures are itemized below and were not changed as part of Phase 8.**

## 1. Implemented

- Customer support tickets with server-issued `#SUP-…` references, bounded plain-text subject/message, enumerated category/priority/status, optional order/product linkage, paged lists, details, and paged history.
- Store linkage is derived only from an order owned by the customer. A product can be linked only if it is a line item in that order. Unlinked or multi-store tickets without a selected item remain admin-only.
- Customer replies reopen resolved/closed tickets. Managers can read/reply/claim unassigned tickets only in their persisted store; they cannot close tickets or write to another manager's assigned ticket. Admins can moderate/assign; an assignee must be an active manager for that ticket's store.
- Ticket creation, replies, status/priority changes, claims, and assignments append timeline events transactionally. Admin ticket changes/replies/assignments also write safe admin audit records.
- Customer-only `POST /api/v1/ai/ask`: Gemini selects a supported topic/reference only. The server composes answers from verified catalogue records, configured delivery settings, an explicitly requested caller-owned order summary, or fixed policy text. Provider output is never returned as factual prose.
- Sensitive, unsupported, uncertain, unconfigured, or failed-provider requests return a generic human-support escalation. No provider tools, mutation methods, or transcript persistence exist.

## 2. Endpoints

All endpoints use the standard `{success,data}` / `{success:false,error}` envelope and require an authenticated account; suspended accounts are rejected.

| Method and path | Access | Behavior |
|---|---|---|
| `POST /api/v1/support/tickets` | Customer | Create a ticket; optional order/product links are ownership-checked; server issues reference |
| `GET /api/v1/support/tickets` | Customer / manager / admin | Customer's own tickets, manager's persisted store queue, or all tickets for admin; paged filters |
| `GET /api/v1/support/tickets/:id` | Scoped | Ticket detail; foreign customer/store tickets return 404 |
| `GET /api/v1/support/tickets/:id/history` | Scoped | Paged append-only replies and lifecycle events; internal actor IDs are omitted |
| `POST /api/v1/support/tickets/:id/replies` | Scoped customer / staff | Add a reply; customer replies reopen resolved/closed tickets |
| `PATCH /api/v1/support/tickets/:id/status` | Owning-store manager / admin | Validated lifecycle transition; manager cannot close |
| `PATCH /api/v1/support/tickets/:id` | Admin | Update status and/or priority |
| `PATCH /api/v1/support/tickets/:id/assignment` | Admin | Assign/unassign an active manager for the ticket's store |
| `POST /api/v1/support/tickets/:id/claim` | Owning-store manager | Claim an unassigned ticket in that store |
| `POST /api/v1/ai/ask` | Customer | Bounded conversation plus optional owned `orderId`; grounded answer or escalation |

Rate limits are per process/IP: ticket create 5 per 15 minutes; ticket replies 20 per minute; other ticket writes 30 per minute; AI ask 30 per minute. AI also has a persistent atomic quota of 10 provider requests per user per UTC day.

## 3. Security and grounding boundaries

- Role and status are re-read from the persisted Better Auth user record for support actions. Manager scope comes from persisted `storeId`, never a request field.
- Strict request schemas reject extra/mass-assignment fields. Product linkage requires both an owned order and a matching order item. Foreign order/ticket access is not-found.
- Ticket messages strip control characters and HTML tags and are length-bounded. Attachments are not accepted because file storage is not implemented.
- Admin assignment verifies the target's active persisted manager role and matching store. Timeline assignment values and audit details do not expose manager IDs.
- Gemini receives only the latest customer message after common email, Bangladesh phone, credential, and payment-number redaction, plus minimal candidate data when relevant. Order context is restricted to the caller's own selected order and omits address, user IDs, payment references, and ticket history.
- The Gemini key is server-only and sent in a request header. The fixed system instruction describes the provider as an untrusted topic selector; output has a strict enum/reference schema. The API resolves references against server-side candidates and constructs the final answer itself.
- Refunds, payment disputes/failures, order changes/cancellations, and account-security requests bypass the provider. Invalid selections, unsupported intents, unavailable facts, missing credentials, and provider errors fall back without exposing provider text.
- Daily usage is stored in `ai_daily_usage` with a unique `(userId,dayKey)` index and 90-day TTL. Ticket records and append-only timeline events use `supporttickets` and `supportticket_events`; no chat transcript collection is created.

## 4. Verification results

Atlas SRV lookup resolved three records and the Atlas node A lookups resolved at test time. Integration execution used `NODE_ENV=test` and `MONGODB_DB_NAME=freshfly_test`; the Phase 8 test file itself rejects a non-Atlas hostname or a different database. No localhost database fallback was used.

| Check | Result |
|---|---|
| Unit suite (`npm run test:unit`) | **106 passed, 0 failed** |
| Focused Phase 8 Atlas integration (`NODE_ENV=test MONGODB_DB_NAME=freshfly_test node --import tsx --import ./src/config/env.ts --test tests/integration/support-ai.test.ts`) | **7 passed, 0 failed** |
| Full Atlas integration suite (`npm run test:integration`, as part of `npm test`) | **130 passed, 7 failed** |
| Phase 8 Atlas integration cases inside that run | **7 passed, 0 failed** (five support API cases; two AI cases covering catalogue/delivery/order grounding, redaction/fallback, injection resistance, and quota) |
| Typecheck (`npm run typecheck`) | Pass |
| Lint (`npm run lint`) | Pass |
| Build (`npm run build`) | Pass |
| Whitespace (`git diff --check`) | Pass |
| Overall `npm test` | **Failed** because the integration suite has the seven earlier-phase failures listed below |

Earlier-phase failures observed in the full integration run; root cause was not investigated as Phase 8 work:

1. `tests/integration/admin.test.ts`, cross-store orders/payments: `detail.json.data.payments` was undefined where the test expected one payment.
2. `tests/integration/admin.test.ts`, delivery/audit: expected audit action `order.status_changed` was absent.
3. `tests/integration/catalogue.test.ts`, delivery coverage: expected `covered: true`, received false.
4. `tests/integration/store-manager.test.ts`, store B order detail: expected gross `20000` poisha, received `10000`.
5. `tests/integration/store-manager.test.ts`, store A payment allocation: expected `9000` poisha, received `8500`.
6. `tests/integration/store-manager.test.ts`, dashboard recognized revenue: expected `9000` poisha, received `8500`.
7. `tests/integration/store-manager.test.ts`, store B report gross: expected `40000` poisha, received `20000`.

The Phase 8 fixtures use unique IDs and targeted cleanup; the integration file's teardown completed and closed the DB connections. The shared support reference counter is intentionally retained to avoid reusing public references. No independent residual-record audit was run.

Gemini behavior was exercised with injected fake selectors and provider failures; no live Gemini API request was made. No frontend integration or support UI was included.

## 5. Limitations and follow-up

- Human support staffing, response SLA, retention policy, and attachment storage remain product decisions/work.
- Contact and newsletter APIs, meal plans, shopping lists, recommendations, and AI mutations are not implemented.
- Per-IP rate limiting is in-memory and therefore per server process; persistent daily AI quota is database-backed.
- Full-suite integration failures in the earlier-phase tests need separate review before the overall backend suite can be called green.

## 6. Git and operational status

- Changes remain uncommitted; no commit, push, deployment, or history rewrite was performed.
- Existing Phase 6/7 changes and reports were preserved. `FreshFly-client/package.json` and `FreshFly-client/package-lock.json` were already modified before this Phase 8 work and were left untouched.
- Phase 8 adds backend support/AI modules, Atlas integration and unit tests, API/schema/business/integration documentation, and the report itself.
- No `.env` file was modified and no credentials or provider responses were disclosed.
- Final `git status --short --branch` after the report was added:

```text
## main...origin/main
 M FreshFly-client/package-lock.json
 M FreshFly-client/package.json
 M FreshFly-server/docs/API_SPECIFICATION.md
 M FreshFly-server/docs/AUTHENTICATION_AUTHORIZATION.md
 M FreshFly-server/docs/BACKEND_FOLDER_STRUCTURE.md
 M FreshFly-server/docs/BACKEND_IMPLEMENTATION_ROADMAP.md
 M FreshFly-server/docs/BACKEND_SYSTEM_ARCHITECTURE.md
 M FreshFly-server/docs/BUSINESS_LOGIC_SPECIFICATION.md
 M FreshFly-server/docs/DATABASE_ARCHITECTURE.md
 M FreshFly-server/docs/ENVIRONMENT_CONFIGURATION.md
 M FreshFly-server/docs/EXTERNAL_INTEGRATIONS.md
 M FreshFly-server/docs/ROLE_PERMISSION_MATRIX.md
 M FreshFly-server/package.json
 M FreshFly-server/src/config/env.ts
 M FreshFly-server/src/integrations/better-auth/auth.ts
 M FreshFly-server/src/integrations/better-auth/role-assignment.ts
 M FreshFly-server/src/middlewares/authenticate.ts
 M FreshFly-server/src/modules/cart/pricing.service.ts
 M FreshFly-server/src/modules/categories/categories.routes.ts
 M FreshFly-server/src/modules/categories/categories.service.ts
 M FreshFly-server/src/modules/coupons/coupons.routes.ts
 M FreshFly-server/src/modules/coupons/coupons.service.ts
 M FreshFly-server/src/modules/delivery/delivery.routes.ts
 M FreshFly-server/src/modules/delivery/delivery.service.ts
 M FreshFly-server/src/modules/orders/orders.model.ts
 M FreshFly-server/src/modules/orders/orders.service.ts
 M FreshFly-server/src/modules/payments/payments.service.ts
 M FreshFly-server/src/modules/products/products.model.ts
 M FreshFly-server/src/modules/products/products.routes.ts
 M FreshFly-server/src/modules/products/products.service.ts
 M FreshFly-server/src/modules/products/products.validator.ts
 M FreshFly-server/src/modules/reviews/reviews.service.ts
 M FreshFly-server/src/modules/router.ts
 M FreshFly-server/src/modules/stores/stores.model.ts
 M FreshFly-server/src/modules/stores/stores.routes.ts
 M FreshFly-server/src/modules/stores/stores.service.ts
 M FreshFly-server/src/modules/stores/stores.validator.ts
 M FreshFly-server/tests/integration/catalogue.test.ts
 M FreshFly-server/tests/integration/orders.test.ts
 M FreshFly-server/tests/unit/catalogue.test.ts
 M FreshFly-server/tests/unit/env.test.ts
 M docs/AI_ASSISTANT.md
 M docs/API_DOCUMENTATION.md
 M docs/DATABASE_SCHEMA.md
?? FreshFly-server/docs/PHASE_6_STORE_MANAGER_REPORT.md
?? FreshFly-server/docs/PHASE_7_ADMIN_DASHBOARD_REPORT.md
?? FreshFly-server/docs/PHASE_8_SUPPORT_AI_REPORT.md
?? FreshFly-server/src/common/admin-security.ts
?? FreshFly-server/src/integrations/gemini/client.ts
?? FreshFly-server/src/modules/admin/
?? FreshFly-server/src/modules/ai/
?? FreshFly-server/src/modules/delivery/delivery-config.model.ts
?? FreshFly-server/src/modules/delivery/delivery-config.service.ts
?? FreshFly-server/src/modules/inventory/
?? FreshFly-server/src/modules/store-manager/
?? FreshFly-server/src/modules/support/
?? FreshFly-server/tests/integration/admin.test.ts
?? FreshFly-server/tests/integration/store-manager.test.ts
?? FreshFly-server/tests/integration/support-ai.test.ts
?? FreshFly-server/tests/unit/admin.test.ts
?? FreshFly-server/tests/unit/store-manager.test.ts
?? FreshFly-server/tests/unit/support-ai.test.ts
```
