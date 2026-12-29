# Fresh Fly

A multi-vendor grocery marketplace and delivery platform connecting customers with grocery stores.

> **Brand note:** Assignment material may use the name *GreenBasket*. The actual project brand is **Fresh Fly**. Use Fresh Fly everywhere; do not rename the app to GreenBasket.

## Project purpose

Customers browse stores, explore products, search/filter, build a cart, order, pay via SSLCommerz, and track delivery. Store Managers manage their assigned stores, products, inventory, and orders. Admins manage the whole marketplace.

## Core features (target — see status)

- Authentication + role-based authorization (Customer / Store Manager / Admin)
- Store & product browsing, advanced search/filtering, pagination
- Cart, checkout, orders, delivery tracking
- SSLCommerz payments
- Google Gemini AI Grocery Assistant
- MongoDB aggregation dashboard analytics
- Admin & Store Manager dashboards

## Technology stack — MERN + Better Auth (scaffolded 2026-12-20)

| Area | Choice (installed) |
|---|---|
| Frontend | Next.js 16 (App Router) + React 19 + TypeScript (`FreshFly-client/`) |
| Routing | Next.js App Router (`app/page.tsx`, `app/shop/page.tsx`, `app/shop/[id]/page.tsx`, `app/about/page.tsx`, `app/contact/page.tsx`) |
| Styling | Tailwind CSS 4 via `@tailwindcss/postcss` (brand tokens in `app/globals.css` @theme, from Stitch Step 1–20) |
| Animation / icons | Motion 15 (`motion/react`), Lucide React |
| Backend | Node.js (v24 dev runtime) + Express 5 + TypeScript, ESM (`FreshFly-server/`) |
| Database | MongoDB via official `mongodb` driver 7; MongoDB Atlas in production |
| Auth | **Better Auth 1.7.31** — MongoDB adapter, email/password, React client (config scaffolded; flows/RBAC are a later step) |
| Server validation/env | Zod (env + future request validation), dotenv, CORS |
| Image upload/storage | Pending |
| Forms | Pending (no form library installed yet — add only when forms are built) |
| Payment | SSLCommerz Hosted Checkout (backend-only secrets; sandbox-only implementation) |
| AI | Google Gemini (planned, backend-only key) |
| Deployment | Frontend: Vercel (Root Directory `FreshFly-client`). Backend: TBD after runtime assessment. DB: MongoDB Atlas |

Installed versions are pinned in each app's `package-lock.json`. No business modules, APIs, or seed data exist yet — scaffolding only.

## Project architecture

```
FreshFly/                    # ONE git repo → ONE GitHub repo
├── FreshFly-client/         # Frontend  → Vercel (Root Directory = FreshFly-client)
├── FreshFly-server/         # Backend   → host TBD after stack decision
├── docs/                    # Detailed documentation
├── README.md
├── AGENTS.md                # Short instructions for coding agents
└── .gitignore
```

- Never create separate git repos inside `FreshFly-client/` or `FreshFly-server/`.
- Never expose backend secrets (`MONGODB_URI`, SSLCommerz keys, Gemini key, JWT secret) as frontend env vars.
- Frontend talks to backend only via the configured public API base URL; CORS must allow the production frontend origin.

## Installation & development commands

Prereqs: Node.js ≥20, npm. From the repo root — each app installs independently:

```bash
# Frontend (FreshFly-client/)
cd FreshFly-client && npm install
npm run dev        # Next.js dev server (http://localhost:3000)
npm run build      # typecheck + production build
npm run typecheck  # tsc -b
npm run lint       # oxlint
npm run start      # production server (port 3000)

# Backend (FreshFly-server/)
cd FreshFly-server && npm install
cp .env.example .env   # then fill placeholders locally (never commit .env)
npm run dev        # tsx watch src/index.ts
npm run build      # tsc → dist/
npm run start      # node dist/index.js
npm run typecheck  # tsc --noEmit
```

## Environment variables

Copy each `.env.example` to the app's git-ignored `.env` / `.env.local`; placeholders only in examples, never commit real values (names only below).

- **Client (public only):** `VITE_API_BASE_URL` (server origin, e.g. `http://localhost:4000`), `VITE_APP_URL`.
- **Server (secret, server-only):** `PORT`, `NODE_ENV`, `MONGODB_URI`, `MONGODB_DB_NAME`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `CLIENT_URL`. Later phases add SSLCommerz/Gemini names (see PAYMENT_INTEGRATION.md / AI_ASSISTANT.md) — server-only, never `VITE_`-prefixed.

## Deployment

- **Frontend:** Vercel, Root Directory `FreshFly-client`, SPA/SSR config per chosen framework.
- **Backend:** host must support the Express API, MongoDB transactions, HTTPS provider callbacks, and reachable SSLCommerz IPN endpoints.
- **Database:** MongoDB Atlas (cluster connection via server env only).
- **Payments:** keep `SSLCOMMERZ_SANDBOX=true`; configure the empty server-only placeholders in `FreshFly-server/.env.example` during the separate sandbox setup. Live mode is disabled in this implementation.
- Single GitHub repository containing the whole `FreshFly/` root.

## Project status

- Steps 1–20: designed in Google Stitch (external asset — **not present/implemented in this repo**; no Fresh Fly screens built yet).
- Steps 21–47: not designed, not in scope. Do not invent them.
- Codebase: MERN + Better Auth **scaffolds created 2026-12-20** (`FreshFly-client/`, `FreshFly-server/`) — both typecheck + build pass; no business features, auth flows, or database data yet.
- This documentation set: created 2026-12-20, updated with the scaffold at setup.

## Detailed documentation

- [Project overview](docs/PROJECT_OVERVIEW.md) · [Requirements](docs/REQUIREMENTS.md)
- [Frontend guidelines](docs/FRONTEND_GUIDELINES.md) · [Design system](docs/DESIGN_SYSTEM.md)
- [Backend architecture](docs/BACKEND_ARCHITECTURE.md) · [Database schema](docs/DATABASE_SCHEMA.md)
- [API documentation](docs/API_DOCUMENTATION.md) · [Authentication](docs/AUTHENTICATION.md)
- [Payment integration](docs/PAYMENT_INTEGRATION.md) · [AI assistant](docs/AI_ASSISTANT.md)
- [Implementation roadmap](docs/IMPLEMENTATION_ROADMAP.md) · [Development rules](docs/DEVELOPMENT_RULES.md)
- [Agent instructions](AGENTS.md)
