# Frontend Audit Report — Fresh Fly Client

**Date:** 2026-12-22 · **Scope:** `FreshFly-client/` (Next.js 16.5.3, React 19, TypeScript) · **Method:** full source inspection, scripted link/asset scans, production build + HTTP smoke test of every route. No UI changes were made during this audit.

> Companion docs: `FRONTEND_BACKEND_INTEGRATION_MAP.md` (feature → API mapping) and `BACKEND_FEATURE_REQUIREMENTS.md` (what the backend must provide).

---

## 1. Executive summary

The frontend is **structurally complete**: all 44 routes render, navigation resolves, the production build is green, and TypeScript/oxlint pass clean. It is, however, a **Phase-1 mock frontend**: outside Better Auth (login/register/forgot-password/Google), the client makes **zero API calls** — there is not a single `fetch()` in `app/` or `src/`. Shop, cart, checkout, orders, profile, admin, store-manager, AI assistant, meal planner, support and recommendations all run on hard-coded mock data with local state and demo feedback. That is by design (and honestly labelled in code comments), but it means backend integration is effectively a rewrite of the data layer behind every screen, not a small wiring task.

**Verdict: UI-complete, backend-ready to design against, not yet integration-ready.**

---

## 2. Project structure

```
FreshFly-client/
├── app/                  44 page.tsx routes + 3 layouts + loading/error/not-found boundaries
├── src/
│   ├── views/            38 page-level view components (one per screen, thin route wrappers in app/)
│   ├── components/       103 files: layout, ui (shared primitives), home, shop, product,
│   │                     auth, customer, admin, manager, assistant, meal-planner,
│   │                     recommendations, contact, about, support, errors, common
│   └── lib/              22 files: mock data modules, cart provider/context, auth-client
└── public/               23 local images (stitch artwork, logo, favicon) — all referenced files exist
```

- **Routes:** 44 `page.tsx` (see §3). Dynamic segments: `/shop/[id]`, `/orders/[id]`, `/store-manager/orders/[id]`, `/store-manager/products/[id]/edit`.
- **Layouts:** root (`app/layout.tsx` — fonts, `CartProvider`, Navbar/Footer, skip-link), `app/admin/layout.tsx` → `AdminShell`, `app/store-manager/layout.tsx` → `ManagerShell`. Navbar/Footer self-hide on `/admin/**` and `/store-manager/**` (`Navbar.tsx:82`, `Footer.tsx:14`).
- **No route handlers:** `app/api/` does not exist; the client expects auth at `NEXT_PUBLIC_API_BASE_URL/api/auth`.
- **No middleware/proxy file** — no client-side route guards at all (see §6, Critical).
- **Dependencies** (`package.json`): `next ^16.5.3`, `react/react-dom ^19.3.1`, `better-auth ^1.7.31`, `motion`, `lucide-react`, Tailwind CSS 4 (`@tailwindcss/postcss`, `@tailwindcss/forms`, `@tailwindcss/container-queries`). Dev: `typescript ~7.0.2`, `oxlint`. **No form library, no data-fetching library, no test runner.**
- **Config:** `next.config.ts` only pins Turbopack root; **no `images.remotePatterns`** (remote images use plain `<img>`, so this doesn't break today). `tsconfig` strict. `.oxlintrc.json` enables react + typescript plugins.
- **Env:** only `NEXT_PUBLIC_API_BASE_URL` is read in code (`src/lib/auth-client.ts:10`). `NEXT_PUBLIC_APP_URL` is declared in `.env.example` but never referenced. No `.env.local` present.
- **Working tree note:** at audit time the tree already had uncommitted changes (`app/globals.css`, `app/page.tsx`, `src/views/ShopPage.tsx`, new `src/components/home/promo/`, `stitch/`). Findings describe the tree as found.

## 3. Route inventory (all verified HTTP 200 on the production build)

| Area | Routes |
|---|---|
| Public | `/`, `/about`, `/contact`, `/support` |
| Catalogue | `/shop`, `/shop/[id]` (11 prerendered products) |
| Customer | `/dashboard`, `/cart`, `/checkout`, `/order-confirmation`, `/orders`, `/orders/[id]` (5 prerendered), `/profile`, `/wishlist` |
| Auth | `/login` (only dynamic ƒ route), `/register`, `/forgot-password` |
| AI / planning | `/assistant`, `/assistant/states`, `/meal-planner`, `/recommendations` |
| Admin (10) | `/admin`, `/admin/analytics`, `/admin/users`, `/admin/store-managers`, `/admin/stores`, `/admin/products`, `/admin/orders`, `/admin/transactions`, `/admin/help`, `/admin/settings` |
| Store manager (9) | `/store-manager`, `/store-manager/my-store`, `/store-manager/products`, `/store-manager/products/new`, `/store-manager/products/[id]/edit`, `/store-manager/orders`, `/store-manager/orders/[id]`, `/store-manager/sales`, `/store-manager/help`, `/store-manager/settings` |
| Design-system showcases | `/empty-states`, `/error-pages`, `/loading-states`, `/assistant/states` — intentional Stitch state catalogues, **not product features** (see §5) |

Invalid dynamic IDs (`/shop/does-not-exist`, `/orders/NOPE`) correctly return **404** in production via `notFound()` + `app/orders/[id]/not-found.tsx`.

## 4. Checks — passed / failed

| Check | Result | Evidence |
|---|---|---|
| TypeScript (`npm run typecheck`) | ✅ Pass | `tsc --noEmit`, exit 0 |
| Lint (`npm run lint`) | ✅ Pass* | `oxlint` exit 0. *ESLint is **not configured** — oxlint is the linter; the audit brief's "ESLint issues" item therefore has no ESLint run to report. |
| Production build (`npm run build`) | ✅ Pass | Compiled, 71 static pages generated, exit 0 |
| Route smoke test (prod server) | ✅ Pass | 44/44 routes HTTP 200; invalid IDs and unknown paths HTTP 404 |
| Internal links | ✅ Pass (1 exception) | All literal, templated, nav-array and hash/query targets resolve — except `/reset-password` (§6) |
| Local images | ✅ Pass | 24 unique local image refs, 0 missing; spot-checked assets serve 200 |
| Remote images | ⚠️ Risk | Product imagery depends on `images.unsplash.com` hotlinks (+1 `lh3.googleusercontent.com`); will break/be blocked if Unsplash changes hotlink policy |
| Tests | ❌ None | No test files, no test runner, no Playwright/Cypress in the client |
| Accessibility (code level) | ⚠️ Mostly good | Skip-link, 255 `aria-label`s, all `htmlFor` resolve, status roles present; one `<img>` without `alt` (`PromotionalCampaignPopup.tsx:184`, decorative-context); no automated a11y run performed |
| Responsive (code level) | ⚠️ Mostly good | 311 `sm:` / 274 `md:` / 199 `lg:` usages; wide tables use `min-w-[…]` inside `overflow-x-auto` (intentional horizontal scroll). **No browser/visual pass at each breakpoint was performed in this audit** — recommend one before backend work freezes the UI. |
| Loading / empty / error states | ✅ Present | `app/loading.tsx`, `app/error.tsx`, `app/global-error.tsx`, `app/not-found.tsx`, `app/shop/[id]/loading.tsx`, `EmptyState`/`ErrorState`/`Skeleton(s)` components, plus showcase pages |

## 5. UI & functional findings

### 5.1 Broken link (1)

- **`/reset-password` does not exist.** `ForgotPasswordForm.tsx:49` emails users to `${origin}/reset-password`; there is no `app/reset-password/page.tsx` (verified 404). The form's own comment acknowledges the landing page is a follow-up. **This is a frontend fix needed before the password-reset flow can work end-to-end** (backend must also send mail).

### 5.2 Dead buttons (no handler at all)

| Button | Location |
|---|---|
| "Check Availability" | `src/components/product/DeliveryStoreCards.tsx:55` (input also uncontrolled) |
| "Write a Review" | `src/components/product/ProductTabs.tsx:183` (comment: wire to `POST /api/products/:id/reviews`) |
| "Select Map Pin" | `src/views/MyStorePage.tsx:345` (copy admits "static placeholder") |
| Pagination page-number + Prev/Next | `src/views/ShopPage.tsx:266-283` (Prev/Next honestly `disabled`; single-page catalogue) |
| Showcase catalogue buttons | `EmptyStatesPage.tsx` (Reset/Retry/Clear Search…), `AssistantStatesPage.tsx:255,261` — acceptable on design-showcase routes, dead if ever linked as product UI |

### 5.3 Demo-only forms/actions (submit succeeds locally, nothing persists)

Every form below validates and shows success feedback but calls no API and discards data: **checkout/order placement** (fabricates order + transaction IDs, §6), **profile save / address save / password change / account delete** (`ProfilePage.tsx`), **all admin settings and status mutations**, **all export buttons** (admin — "export prepared (preview…)", no file generated; exceptions: Manager Sales *does* generate a real CSV from mock rows), **add/edit product, my-store save, manager order status changes, bulk actions**, **support form** (450 ms timer, fabricated `#SUP-…` reference, attachment never uploaded), **contact form**, **home newsletter**, **AI assistant** (keyword-matching mock responder, `ai-data.ts:133`), **meal planner** (replace-meal is a hard-coded dish), **order cancel / payment retry** (toast only).

### 5.4 Placeholder content

- Support phone shown literally as `[+880 1XXX-XXXXXX placeholder]` (`src/lib/support-data.ts:133`).
- Hard-coded demo identity fallbacks: profile prefills "Alex Morgan" when anonymous; admin/manager shells fall back to mock `ADMIN`/`MANAGER`/`STORE` constants.
- `DEMO_ORDER` (#FF-4829) is rendered on `/order-confirmation` when no localStorage snapshot exists — i.e. a direct visit shows a fake paid order.

### 5.5 Honest disabled states (not defects)

Out-of-stock add-to-cart, shop pagination, "Custom Range" date picker (`ManagerOverviewPage.tsx:107`, "coming in a later step"), manager sidebar `soon` mechanism — correctly disabled rather than fake-functional.

## 6. Critical issues requiring fixes

1. **No route protection anywhere.** `/admin/**`, `/store-manager/**` and customer account pages render fully for anonymous visitors. `AdminShell.tsx:77` / `ManagerShell.tsx:74` carry "TODO(phase-2): gate server-side" comments. There is no middleware, no session read in any layout, and no role check in the client. (Server-side enforcement is still mandatory, but the UX/security expectation must be set now: today anyone can browse every admin screen.)
2. **Roles are collected then discarded.** Registration offers Normal User / Store Manager (`RoleSelector.tsx`), but `RegisterForm.tsx:82-87` deliberately does **not** send the role to the server; nothing in the app reads `session.user.role`. Login always redirects to `/` (or a `callbackUrl` that nothing produces). Backend must own role assignment (e.g. additional field + admin-provisioned managers) and the client must be updated to route by role.
3. **`/reset-password` page missing** (§5.1) — password-reset emails dead-end at a 404.
4. **Checkout/payment are simulated end-to-end.** `CheckoutPage.tsx:97-136` invents order/transaction IDs, clears the cart *before* payment, and "verifies" via timers; `OrderConfirmationPage.tsx` trusts `?status=` query params and auto-promotes "redirecting → success" after 2.6 s. Anyone can forge a "Payment Verified" screen by editing the URL. **The confirmation screen's contract must be replaced with server-verified status before any real payment integration.**
5. **Cart/wishlist are not user-scoped.** `localStorage` keys `freshfly-cart`/`freshfly-wishlist` are shared across accounts on the same browser and survive sign-out; pricing is computed client-side from the static catalogue (incl. `FRESH10` coupon logic in `customer-data.ts`). Server must become the pricing authority; client keys/state must be re-scoped.
6. **No automated tests and no ESLint** (§4) — regression safety net does not exist for the coming integration rewrite.
7. **Product truth is duplicated across ≥5 mock modules** (`shop-data.ts` catalogue, `product/data.ts` detail copy, `manager-data.ts`, `admin-data/catalogue.ts`, `ai-data.ts` recommendations) with overlapping shapes/IDs. Integration must collapse these into one API-backed model; expect ID/shape mismatches to surface then.
8. **Remote image hotlinks** (Unsplash) with plain `<img>` and no `remotePatterns` config; product image upload/storage is unaddressed. One `<img>` lacks `alt`.

## 7. Code-quality observations

- **Organization is consistent**: thin `app/**/page.tsx` wrappers → `src/views/*Page.tsx` → feature components → `src/lib/*-data.ts`. No duplicate component basenames. Shared primitives in `components/ui/` (`Button`, `Input`, `Select`, `Modal`, `EmptyState`, `Skeletons`, …) plus parallel `admin-ui.tsx`/`manager-ui.tsx` token sets for the two dashboards.
- **Monolith views**: several views are 20–34 KB single files (`MyStorePage`, `AddProductPage`, `ProfilePage`, `AdminSettingsPage`) carrying their own mock interaction logic — these are the riskiest integration rewrites.
- **Error handling**: route-level `error.tsx`/`global-error.tsx` log only digest/message; client validation exists in auth (`auth-validation.ts`, `auth-errors.ts`), checkout and profile, but is not shared with any server contract yet.
- **Stale comment**: `auth-client.ts:3-5` still says sign-in/up flows are "implemented in a later step" — they have been implemented since.
- **Showcase routes** (`/empty-states`, `/error-pages`, `/loading-states`, `/assistant/states`) are design catalogues; decide explicitly whether they ship to production or are removed/gated.

## 8. Backend-readiness summary

Ready *to design against*: stable route map, labelled mock boundaries (`TODO(phase-2)` endpoint hints in ~50 places), real Better Auth client wiring, URL-synced shop filters (`?q=&category=&sort=&min=&max=&stores=&sale=`).

Not ready: zero REST calls, no guards/roles, simulated payment, unscoped local cart, duplicated mock catalogues, missing `/reset-password`, no tests.

**Recommended next step:** fix the three frontend blockers that don't need a backend (add `/reset-password` page shell, decide showcase-route fate, add a minimal test/lint baseline), then implement the backend in the order given in `BACKEND_FEATURE_REQUIREMENTS.md` §9 (auth+roles → catalogue → cart/orders → SSLCommerz → dashboards → AI/support).
