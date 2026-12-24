# Frontend Tasks — Fresh Fly

> Created/maintained from Prompt 04 (2026-12-20). Done = verified in code + build. Blocked items need assets/decisions outside this repo.

## Done (Prompt 04 — foundation)
- [x] App structure: `layouts/`, `pages/`, `components/{ui,layout,common}`, `styles/`, `lib/` (+ `cx`, `button-classes`)
- [x] Shared UI: Button (5 variants × 3 sizes, loading), Input/Textarea/Label (hint/error/a11y), Badge, Card parts, Container, SectionHeading, Spinner, Skeleton, EmptyState, ErrorState, Modal (native dialog)
- [x] Shared layout: Navbar (responsive mobile menu), Footer, MainLayout with skip-link + Reveal
- [x] Tailwind `@theme` font stack; framework-default spacing/radius/shadow/breakpoints documented as pending brand mapping
- [x] QA: `tsc -b` ✅, `oxlint` ✅ (0 warnings), production build ✅, preview HTTP 200 ✅

## Step 05 gate check (2026-12-20) — STOPPED, no pages implemented
- Foundation verified intact: typecheck ✅, oxlint ✅, production build ✅ (re-run at Step 05).
- Blockers: `FRONTEND_IMPLEMENTATION_MAP.md`, `FRONTEND_ROUTE_MAP.md`, `ASSET_INVENTORY.md` all **missing** (Prompt 03 not run); **zero** Stitch Step 1–20 references/assets in repo (only `public/favicon.svg` + placeholder `HomePage`). First page batch cannot be selected/identified without inventing designs, so Step 05 made no page changes → unblock by supplying Stitch exports + running Prompt 03.

## Blocked — needs Stitch Step 1–20 assets (not in repo)
- [ ] Extract brand tokens (colors/typography/radius/shadows) into `styles/index.css` `@theme` + DESIGN_SYSTEM.md
- [ ] Replace foundation Navbar/Footer items with the approved Stitch navigation/footer (current: brand + Home only, deliberately minimal)
- [ ] Restyle UI primitives to approved button/input/card visuals
- [ ] Run Prompt 03 to produce `FRONTEND_IMPLEMENTATION_MAP.md` (screen-by-screen Step 1–20 map)

## Next (after assets arrive)
- [ ] Implement Step 1–20 pages one by one reusing these primitives (no page designs invented here)
- [ ] API client + mock adapter (Phase 1), then feature components (product card, filters, pagination, cart)

## Out of scope until designed (Steps 21–47)
- [ ] Store Manager Dashboard and all later-step screens — do not build now
