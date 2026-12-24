# FreshFly Backend — System Architecture (Step 01 Planning)

**Status:** Architecture reference; backend implemented incrementally through Phase 8. Phase 8 adds the server-only Gemini support selector and scoped support tickets. **Sources:** initial frontend audits/integration map and current phase reports.

## 1. Decision summary

| Decision | Choice | Rationale |
|---|---|---|
| Architecture style | **Modular monolith** — one deployable, domain modules inside | Single small team surface; orders/payments/inventory need transactions across domains, which are painful across services. Modules keep boundaries so a module can be extracted later only if scale demands it. |
| Runtime | Node.js + Express 5 + TypeScript (ESM, `NodeNext`) — already scaffolded | Matches existing `package.json`/`src/app.ts`. |
| Deployment | Vercel-compatible: Express `app` exported separately from the listener | `src/index.ts` already only calls `listen()`; the exported `app` can be re-exported by a Vercel serverless entry later without restructuring. Long-running jobs/batch expiry must not be assumed (see §7). |
| Domain APIs | REST/JSON under **`/api/v1/*`** | Resolves the open base-path question in the integration map. `/api/auth/*` stays reserved for Better Auth (already mounted). |
| Auth | Better Auth (email/password + Google), cookie sessions | Client already wired (`better-auth/react`); server scaffold already mounts `toNodeHandler`. |
| Database | MongoDB Atlas + **Mongoose for domain models**; separate cached Mongoose and official-driver clients for Better Auth | The Better Auth MongoDB adapter requires a driver `Db`/`MongoClient`; the documented Step 02 decision keeps two small pools to avoid destabilizing auth. See `DATABASE_CONNECTION_STRATEGY.md`. |
| ODM boundary | Mongoose schemas = persistence + invariants; **zod = request/input validation** at the API edge | Client input is never trusted; both layers validate, with different jobs (see `BACKEND_FOLDER_STRUCTURE.md`). |
| Money | Integer **poisha** (minor units, currency `BDT`) stored server-side | Avoids float rounding. The current mock UI uses integer taka for display; conversion happens at the API/gateway boundary only. *(Decision D-Money, §9.)* |
| Source of truth | Server recomputes all pricing, stock, payment status, roles, ownership | The audit found the client computes totals, fabricates payment success and discards roles. None of that survives integration. |

**Rejected:** microservices (operational overhead, distributed transactions for order+stock+payment, unjustified at this scale); serverless-per-module (same objection); trusting any client-supplied price/role/status (security).

## 2. System context

```
Browser (Next.js 16 client, Vercel)
  │  HTTPS, JSON, credentials: 'include' (Better Auth session cookie)
  ▼
FreshFly-server (Express 5 modular monolith)
  ├── /api/auth/*        Better Auth handler (mounted BEFORE express.json())
  ├── /api/v1/*          Domain modules (see API_SPECIFICATION.md)
  ├── /health            Liveness (already exists)
  ├── Middlewares: CORS(allowlisted origin, credentials) → rate limit →
  │   session resolve → requireAuth → requireRole → ownership → validate → handler
  ▼
MongoDB Atlas (single DB; replica set enables multi-doc transactions)
  ├── Better-Auth-owned collections: user, session, account, verification
  └── Domain collections: see DATABASE_ARCHITECTURE.md

External (all server-side only):
  ├── Google OAuth (Better Auth social provider)
  ├── Mailer (password-reset + transactional mail) — provider TBD (§9)
  ├── SSLCommerz (initiate redirect, return, IPN webhook, validation API, refund)
  ├── Gemini (Phase 8 support topic selector only) — proxied, key server-only
  └── Image storage (product/store/avatar/support uploads) — provider TBD (§9)
```

## 3. Module map (bounded contexts)

One module per domain, each owning its routes/controller/service/repository/model (see folder doc). Cross-module calls go through the owning module's **service**, never by reaching into another module's models from a controller.

| Module | Owns | enforcement of note |
|---|---|---|
| `auth` | Better Auth instance, session resolution, role guard helpers | Roles server-owned (§3 of `AUTHENTICATION_AUTHORIZATION.md`) |
| `users` | Profile, addresses, preferences, admin user moderation | Owner-only reads/writes |
| `stores` | Store profiles, manager assignment, admin verify/suspend | Manager = own store only |
| `categories` | Category CRUD (admin), public list | — |
| `products` | Catalogue, filters, inventory/stock, manager CRUD, admin moderation | Manager = own-store products only; server re-validates price/stock |
| `reviews` | Product reviews (verified purchasers) | One review per user+product |
| `cart` | User-scoped server cart | Prices resolved server-side at read |
| `wishlist` | User wishlist | — |
| `coupons` | Coupon definitions + validation/redemption rules | Server-side only; client `FRESH10` is a spec example, not a rule |
| `orders` | Order placement, lifecycle state machine, customer/manager/admin views | Server recomputes totals; stock reserve/release |
| `payments` | SSLCommerz init/return/IPN/refund, payment ledger | IPN-validated status only; idempotent |
| `support` | Support tickets, immutable thread/history | Customer-owned; manager scoped to persisted store; admin writes audited |
| `newsletter` | Subscriptions | — |
| `ai` | Grounded support assistant and daily usage quota | Gemini selects topic/reference only; server composes reply; no tools or mutations |
| `notifications` | *(Phase 2)* — no notification-centre UI exists today | Collection planned only; no API in first pass |

## 4. Request lifecycle

1. CORS (single allowlisted client origin(s) from env, `credentials: true` — already scaffolded; must never be `*` with credentials).
2. Rate limiting on auth/AI/payment-init/upload routes (per-IP and per-user where applicable).
3. Better Auth handler for `/api/auth/*` (before the JSON body parser — already the scaffold's ordering constraint).
4. Session resolution middleware (tolerant: anonymous allowed on public routes).
5. `requireAuth` / `requireRole(...)` guards on protected routes.
6. Ownership scoping inside services (manager store, customer order) — guards check *role*, services check *ownership of this resource*.
7. zod request validation → controller → service → repository → Mongoose.
8. Uniform envelope on the way out: success `{ success: true, data, message? }`, lists add `meta: { page, limit, total, totalPages }`, error `{ success: false, error: { code, message } }` (already the `/health` shape).

## 5. Client–server contract

- The client today makes **zero domain `fetch()` calls**; integration introduces one typed API client on the frontend and replaces the ≥5 duplicated mock catalogue modules screen-by-screen.
- Query contract already fixed by the UI shop URL: `q, category, sort (recommended|price-asc|price-desc|newest|discount), min, max, stores (comma list), sale=1`, plus `page/limit`.
- IDs: backend exposes stable public identifiers (product `slug`, order public number `#FF-…`) alongside internal ids, so existing route shapes (`/shop/[id]`, `/orders/[id]`) survive.
- The confirmation page contract changes fundamentally: it must **fetch** order/payment status from `GET /api/v1/orders/:id`; `?status=` query params are never proof (the frontend stabilization work already removed the auto-"Payment Verified" claim).

## 6. Data & consistency model

- Single Atlas database; Better Auth collections are owned by the adapter and must not be hand-edited by domain code (read via Better Auth APIs or read-only queries).
- Multi-document transactions (Atlas replica set) for: order placement (order + stock reserve + cart clear), payment confirmation (payment ledger + order status + stock commit). Everywhere else single-document atomic updates suffice.
- MongoDB is the system of record for money and stock; caches, if ever added, are read-through only.
- Soft-delete/audit: moderation-relevant entities (users, stores, products, orders, payments, tickets) keep `createdAt/updatedAt` and status fields; hard deletion is reserved for account deletion flows (policy in business-logic doc).

## 7. Deployment shape (Vercel-compatible)

- Keep `app.ts` (transport wiring) separate from `index.ts` (local `listen`) — a Vercel entry can `export default app`.
- Consequences to design around, not discover later: no in-process cron (order-payment expiry, IPN reconciliation → external scheduler hitting a protected admin endpoint, or lazy expiry on read); request-scoped connections via a cached Mongoose connection singleton; body-size limits; IPN/return endpoints must work as plain POST handlers.
- Backend host is still TBD per `AGENTS.md`; the architecture must not depend on long-lived local state (sessions in DB via adapter, uploads in external storage).

## 8. Cross-cutting concerns (detail in companions)

Security → `SECURITY_ARCHITECTURE.md`; external providers → `EXTERNAL_INTEGRATIONS.md`; business rules/state machines → `BUSINESS_LOGIC_SPECIFICATION.md`; testing → §9 of the roadmap doc / `BACKEND_IMPLEMENTATION_ROADMAP.md` Phase gates.

## 9. Known gaps & unresolved decisions

**From the prior (interrupted) frontend stabilization task** — frontend-only items that remain open and are *not* silently assumed done here: (a) `docs/FRONTEND_STABILIZATION_REPORT.md`/`FRONTEND_TESTING_GUIDE.md` were not yet written; (b) the vitest install did not complete (no test script/run yet) — production build/visual pass for that phase is unverified. Backend planning below does not depend on them except where noted (showcase routes decision).

| # | Decision needed | Options | Recommendation |
|---|---|---|---|
| D1 | Mongoose adoption + driver sharing | Mongoose domain + Better Auth adapter on driver client; share the underlying pool or keep two | **Resolved:** keep two cached pools; see `DATABASE_CONNECTION_STRATEGY.md`, revisit only if pool pressure appears |
| D2 | Money unit | poisha integers (recommended) vs taka decimals | Poisha integers, `currency: "BDT"` |
| D3 | Mail provider for reset/transactional mail | SMTP vs transactional API (e.g. Resend/SES) | Transactional API; any provider behind one `integrations/mail` interface |
| D4 | Image storage | S3-compatible vs Cloudinary vs local disk | S3-compatible bucket; local disk is not Vercel-safe |
| D5 | Multi-store orders | One order + per-store fulfilment groups (recommended) vs restrict checkout to single store | Fulfilment groups; UI is single-store-shaped today, so manager/customer order views need group-aware rendering at integration |
| D6 | Showcase routes (`/empty-states`, `/error-pages`, `/loading-states`, `/assistant/states`) | Ship / gate / remove before production | **Gate or remove pre-launch**; keep in repo during development. No production nav links to them (verified: only cross-links among themselves) |
| D7 | Account-deletion order retention | Block while orders active vs anonymise | Product decision — see business logic doc |
| D8 | Category admin UI | Seed-managed vs new admin screen | Seed + admin API in pass 1; UI only if product wants it |
| D9 | SSLCommerz sandbox availability/credentials | Sandbox first, then live | Sandbox through payment integration phase; live creds are launch gate |

*Step 01 ends here for approval. No code, schemas or dependencies are introduced by this document set.*
