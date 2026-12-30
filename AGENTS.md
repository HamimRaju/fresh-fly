# AGENTS.md — Fresh Fly (read first, keep short)

## Context
Fresh Fly is a multi-vendor grocery marketplace: Customers order groceries; Store Managers manage assigned stores/products/inventory/orders; Admins manage the whole platform. Brand is **Fresh Fly** (never "GreenBasket" in app/docs output, even if assignment text says so).

## Repo structure (mandatory)
```
FreshFly/                 # ONE git repo, ONE GitHub repo
├── FreshFly-client/      # Frontend → Vercel (Root Directory = FreshFly-client)
├── FreshFly-server/      # Backend → host TBD once framework chosen
├── docs/  README.md  AGENTS.md  .gitignore
```
No nested git repos, no alternative app directory names. DB: MongoDB Atlas. Frontend/backend env vars stay separate; backend secrets never reach the client.

## Verified stack (scaffolded 2026-12-20, Prompt 02)
- Client `FreshFly-client/`: Next.js 16 (App Router, `app/`) + React 19 + TypeScript, Tailwind CSS 4 (`@tailwindcss/postcss`), Motion 15, Lucide React, Better Auth React client (`better-auth/react`). Migrated from Vite + React Router 2026-12-20 at owner request; dev server pinned to port 3000. Scripts: `dev|build|start|typecheck|lint(oxlint)`.
- Server `FreshFly-server/`: Node + Express 5 + TypeScript (ESM, `tsx` dev / `tsc` build), official `mongodb` driver 7, Better Auth 1.7.31 (`better-auth/adapters/mongodb`, `toNodeHandler` from `better-auth/node`), `cors`, `dotenv`, `zod` (env validation in `src/config/env.ts`). Scripts: `dev|build|start|typecheck` (no lint configured).
- Auth config only exists so far (`src/lib/auth.ts`, `src/lib/auth-client.ts`) — **no auth flows, protected routes, or RBAC implemented yet**; that's a separate step per AUTHENTICATION.md.
- Still pending: Stitch Step 1–20 assets/tokens, image storage, form library, SSLCommerz/Gemini keys, backend deployment host. Verify versions in each `package.json`/`package-lock.json`; update README when reality changes.

## Architecture rules
- Inspect before modifying. Reuse existing components/utilities; don't duplicate logic.
- Frontend ↔ backend only via documented REST API (docs/API_DOCUMENTATION.md). No DB access from client.
- Server is source of truth: validate all input server-side, never trust frontend role/ownership/pricing claims, enforce Store Manager ownership + Admin rights on the server.
- Secrets (DB URI, JWT, SSLCommerz, Gemini) live only in server env. Never log/print/commit them.
- SSLCommerz & Gemini keys are backend-only. Payments verified server-side (+ IPN); AI calls proxied through backend.

## Protected authentication flows
- Treat sign-in, sign-up, and Google sign-in/sign-up as frozen, protected functionality. Do not edit, refactor, rename, remove, or otherwise change their code or behavior—including their UI, routes, hooks, auth client/server configuration, OAuth settings, or environment wiring—unless the user explicitly commands an authentication change.
- For unrelated work, leave these flows untouched. If a requested change appears to require touching them, stop and ask for explicit authorization first.

## Scope rules
- Only Google Stitch Steps 1–20 are approved designs. Steps 21–47 do not exist yet — do not invent/design them. Store Manager Dashboard and later steps are out of current scope.
- Preserve approved Fresh Fly visual identity; don't redesign screens or add generic AI-looking patterns.
- Mock data only where backend isn't ready (Phase 1), clearly isolated/replaceable.

## Conventions
- Consistent API response envelope + error format (see BACKEND_ARCHITECTURE.md); consistent naming with surrounding code once it exists.
- Small, focused changes; no unrelated refactoring; no new dependency without justification.
- Doc updates in the same change when architecture/API/schema changes.

## Security
AuthN/Z per AUTHENTICATION.md; hash passwords (never plain); parameterized queries/ODM; ownership checks on every resource access; rate-limit/cost-guard auth & AI endpoints; never expose secrets in responses/logs.

## Testing
Meaningful tests for auth, ownership, cart/order/payment flows, validation; responsive check per breakpoint. No test scaffolding exists yet — follow IMPLEMENTATION_ROADMAP.md Phase 5.

## Docs map
README.md (overview) · docs/PROJECT_OVERVIEW.md · REQUIREMENTS.md · FRONTEND_GUIDELINES.md · DESIGN_SYSTEM.md · BACKEND_ARCHITECTURE.md · DATABASE_SCHEMA.md · API_DOCUMENTATION.md · AUTHENTICATION.md · PAYMENT_INTEGRATION.md · AI_ASSISTANT.md · IMPLEMENTATION_ROADMAP.md · DEVELOPMENT_RULES.md
