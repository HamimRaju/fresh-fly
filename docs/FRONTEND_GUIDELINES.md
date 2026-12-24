# Frontend Guidelines — Fresh Fly

## Existing architecture (verified 2026-12-20, Prompt 04 foundation)
`FreshFly-client/`: React 19 + Vite 8 + TypeScript (strict), React Router 7. Structure: `src/main.tsx` (BrowserRouter), `src/App.tsx` (routes: `MainLayout` → placeholder `HomePage` only), `src/layouts/MainLayout.tsx`, `src/pages/`, `src/components/{ui,layout,common}` (Button/Input/Textarea/Label/Badge/Card/Container/SectionHeading/Spinner/Skeleton/EmptyState/ErrorState/Modal; Navbar/Footer; Motion `Reveal`), `src/styles/index.css` (Tailwind 4 defaults, brand tokens pending — see DESIGN_SYSTEM.md), `src/lib/` (`cx`, `button-classes`, existing `auth-client.ts`). No pages beyond placeholder Home, no auth UI/API client yet. Full map: COMPONENT_ARCHITECTURE.md; task state: FRONTEND_TASKS.md. Note: `FRONTEND_IMPLEMENTATION_MAP.md` (Prompt 03) does not exist yet. Everything from "Route organization" below remains target convention for Phase 1 screens.

## Route organization (target)
- Public: home/store listing, store detail, product listing/detail, search results.
- Auth: login, register.
- Customer protected: cart, checkout, orders/tracking, profile.
- Store Manager / Admin protected: dashboards — **UI Steps 21–47, not designed yet; do not invent.**
Match routes to the Step 1–20 Stitch screens once exports/screenshots are supplied. Route-group names follow the chosen framework's convention (pending).

## Component & layout organization (target)
Reusable layout (header/nav/footer, cart affordance), shared UI primitives (buttons/inputs/cards per DESIGN_SYSTEM.md), feature components (product card, filters, pagination, cart summary). Reuse before creating new; keep data-fetching near features, presentation dumb where practical.

## Styling conventions
Follow DESIGN_SYSTEM.md once tokens are extracted from Stitch Step 1–20 assets. No tokens exist in repo yet — never invent brand colors/typography. Responsive mobile-first; test every approved screen at mobile/tablet/desktop widths.

## Forms
Controlled forms with client validation for UX + server validation as source of truth. Show inline errors, disable submit while pending, never trust client-computed prices/roles.

## API integration strategy
Single configured API client (public base URL from client env). Central handling of auth token, error envelope, and redirects on 401. No direct DB/Gemini/SSLCommerz calls from the browser. Mock adapters allowed in Phase 1 only, isolated behind the same client interface so backend swap is drop-in.

## States (every data screen)
- Loading: skeleton/spinner patterns consistent with design (no generic spinners if designs say otherwise).
- Error: recoverable message + retry; field-level for forms.
- Empty: honest empty state (no results / empty cart) with next action.

## Accessibility
Semantic HTML, labels on inputs, focus-visible styles, sufficient contrast, keyboard operability, alt text on product images.

## Rules for Step 1–20 implementation
Implement only approved Stitch Step 1–20 screens; NaN-free fidelity to layout/brand; Steps 21–47 reserved — flag any screen requested beyond 20 as blocked on design. Do not redesign or add generic AI-looking patterns.
