# Design System — Fresh Fly

> **Brand source of truth still pending** (no Stitch exports in repo as of Prompt 04, 2026-12-20). **Never invent tokens.** What follows is what is *actually implemented* in `FreshFly-client/src/styles/index.css` + components: Tailwind CSS 4 framework defaults only, explicitly awaiting mapping from Stitch Step 1–20 assets.

## Implemented tokens (Prompt 04 — framework defaults, NOT brand values)
| Area | Implemented value | Source |
|---|---|---|
| Font family | System stack (`ui-sans-system, system-ui, …`) via `@theme --font-sans` | Tailwind default, recorded in `styles/index.css` |
| Colors | Neutral palette (+ red/amber/green/blue semantic states in Badge/Error) | Tailwind defaults; primary button = `neutral-900` (swap point: `src/lib/button-classes.ts`) |
| Spacing | Tailwind 4px-based scale (`p-4`, `gap-3`, section `py-12 sm:py-16`…) | Framework default |
| Border radius | `rounded-lg` controls, `rounded-xl` cards/dialog, `rounded-full` badges | Framework default |
| Shadows | `shadow-sm` cards, `shadow-lg` modal | Framework default |
| Breakpoints | `sm 640 / md 768 / lg 1024 / xl 1280 / 2xl 1536` (Tailwind defaults, unmodified) | Framework default |
| Motion | 250ms ease-out fade (`Reveal`, Motion) + CSS `motion-safe:active:scale`; all disabled/reduced under `prefers-reduced-motion` | Foundation choice, not Stitch-derived — revisit when designs arrive |

| Token area | Value |
|---|---|
| Brand colors (primary/accent/surface/text/success/warning/error) | **Pending — extract from Stitch Step 1–20** |
| Typography scale / weights | Pending |
| Font families (display/body) | Pending |
| Spacing scale | Pending |
| Border radius | Pending |
| Shadows/elevation | Pending |
| Breakpoints | Pending (adopt framework defaults only if designs don't specify; record choice) |

## Components (foundation patterns — implemented Prompt 04, restyle pending Stitch)
- **Buttons:** `Button` — primary/secondary/outline/ghost/danger × sm/md/lg, loading spinner + `aria-busy`, focus-visible ring; `buttonClasses()` for links.
- **Inputs:** `Input`/`Textarea`/`Label` — label + required `*`, hint, `role=alert` error, `aria-invalid`/`aria-describedby`, focus ring.
- **Cards:** `Card/Header/Title/Description/Content/Footer` — generic shell only; product/store cards pending designs.
- **Navigation:** foundation `Navbar` (brand + Home only, mobile menu <md) + minimal `Footer` — approved Stitch items pending, none invented.
- **States:** `Spinner`, `Skeleton`, `EmptyState`, `ErrorState` (retry callback), `Badge`, `SectionHeading`, `Container`, native-`<dialog>` `Modal`.
- **Animation:** see Motion row above; native dialog has no enter animation by design.

## Reusable visual patterns
Foundation patterns only (above). Brand patterns (badges for stock/status, price formatting, etc.) remain pending extraction from Stitch Step 1–20 when screens are implemented.

## Update rule
When Stitch exports arrive: fill every "Pending" above from actual values, note the Step/design source per token, and keep this file as the single token reference for `FreshFly-client`.
