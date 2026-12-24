# Implementation Roadmap — Fresh Fly

Phases are sequential; tasks within a phase are small and independently executable. Current state (2026-12-20, Prompt 02): **MERN + Better Auth scaffolds done; no features yet.**

## Phase 1 — Existing Frontend Implementation
- [ ] Obtain Step 1–20 Stitch exports/screenshots + tokens; fill DESIGN_SYSTEM.md (no invented tokens).
- [x] Scaffold frontend in `FreshFly-client/` — React 19 + Vite 8 + TS, Router 7, Tailwind 4, Motion, Lucide, Better Auth client config (Prompt 02).
- [ ] Implement only approved Step 1–20 screens + shared layout/components; responsive at all breakpoints.
- [ ] Mock-data adapter behind API client interface (isolated, replaceable) where backend absent.
- [ ] Loading/error/empty states per screen.

## Phase 2 — Remaining Frontend Design (reserved)
- Steps 21–47 (incl. Store Manager Dashboard): future design work only. **Do not invent or implement now.**

## Phase 3 — Backend Development (`FreshFly-server/`)
- [x] Scaffold backend — Express 5 + TS (ESM), `GET /health`, Zod env validation, Better Auth *configuration* (adapter + handler + client) (Prompt 02). Note: `/health` uses the standard envelope; other endpoints don't exist yet.
- [ ] Auth flows + RBAC + ownership checks (AUTHENTICATION.md) — separate step; config scaffolded, flows not implemented.
- [ ] Users, stores, categories, products + inventory, search/filter/pagination.
- [ ] Cart, orders + status transitions, SSLCommerz payments, Gemini AI proxy.
- [ ] Admin/Store Manager dashboard aggregations.

## Phase 4 — Database Implementation
- [ ] MongoDB Atlas connection (server env only); ODM/models per DATABASE_SCHEMA.md.
- [ ] Collections, validation, unique/compound/text indexes; ownership rules; aggregation pipelines.

## Phase 5 — Integration & Testing
- [ ] Wire frontend to real API (drop mock adapter); auth + RBAC matrix tests.
- [ ] Payment sandbox tests (success/fail/cancel/IPN/duplicates); AI tests (mocked provider).
- [ ] Responsive + accessibility checks; production-mode test pass.

## Phase 6 — Deployment & Final Audit
- [ ] Vercel frontend (`FreshFly-client` root dir); backend host per framework; Atlas prod config.
- [ ] Separate prod env vars; CORS + API URL verification; security audit (secrets, ownership, validation).
- [ ] Live API + payment callback verification; checklist against REQUIREMENTS.md mandatory items.
