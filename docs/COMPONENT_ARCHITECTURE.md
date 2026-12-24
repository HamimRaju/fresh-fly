# Component Architecture — Fresh Fly Frontend Foundation

> Created in Prompt 04 (2026-12-20). Note: `docs/FRONTEND_IMPLEMENTATION_MAP.md` referenced by Prompt 04 does **not exist** in this repo (Prompt 03 was not run) — this file + FRONTEND_TASKS.md record the actual foundation instead. No Stitch assets are in the repo; nothing here claims Stitch fidelity.

## Structure (actual)
```
FreshFly-client/src/
├── main.tsx                  # BrowserRouter + styles/index.css
├── App.tsx                   # Routes: MainLayout → index HomePage (only route)
├── styles/index.css          # Tailwind import + @theme (system font; brand tokens PENDING)
├── layouts/MainLayout.tsx    # skip-link + Navbar + <main><Reveal><Outlet/></Reveal> + Footer
├── pages/HomePage.tsx        # placeholder route proving layout/routing
├── components/
│   ├── layout/Navbar.tsx     # brand link, Home NavLink, mobile menu (md breakpoint)
│   ├── layout/Footer.tsx     # brand + copyright only
│   ├── common/Reveal.tsx     # sole Motion use: subtle fade-in, disabled if reduced-motion
│   └── ui/                   # Button, Input, Textarea, Label, Badge, Card(+parts),
│                             # Container, SectionHeading, Spinner, Skeleton,
│                             # EmptyState, ErrorState, Modal (native <dialog>)
└── lib/                      # cx.ts, button-classes.ts, auth-client.ts (existing, untouched)
```
No `hooks/`, `routes/`, `types/`, `assets/` dirs were created — nothing needs them yet (avoid empty abstractions). `src/index.css` was moved to `src/styles/index.css`.

## Component rules
- UI primitives are typed, forward refs where native, accessible (labels/`aria-describedby`/`aria-invalid` on fields, `role=status|alert` on states, dialog semantics, focus-visible rings everywhere).
- Variants/sizes are closed unions; brand-palette swaps happen in `lib/button-classes.ts` / badge+field class maps once Stitch tokens land — never per-page.
- `buttonClasses()` is exported for styling `Link`/`NavLink` as buttons.
- Motion only via `Reveal` (and CSS `motion-safe/reduce` utilities); no scroll animations.
- Responsive: mobile-first Tailwind defaults — Container `max-w-7xl px-4→sm:px-6→lg:px-8`, navbar collapses below `md`, headings scale `sm:`, cards/footer stack on mobile. No fixed widths → no horizontal overflow by construction.

## Explicitly not built
Pages (except placeholder Home), auth UI, product/store/cart components, dashboards (Steps 21–47), API client — all later prompts, gated on Stitch Step 1–20 assets.
