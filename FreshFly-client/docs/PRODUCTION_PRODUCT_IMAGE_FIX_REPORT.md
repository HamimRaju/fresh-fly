# Production Product Image Fix Report

Date: 2026-12-29
Scope: demo product images on localhost vs Vercel production. No commits,
pushes, deployments, Vercel settings, MongoDB data, or Cloudinary assets
were changed. The 180 production products were not modified.

## 1. Root cause

The image files were never missing. The demo catalogue that references them
was disabled in production builds:

- `src/lib/demo-catalogue.ts` — `resolveDemoCatalogueEnabled()` returned
  `true` in production only when `NEXT_PUBLIC_DEMO_CATALOGUE=true`.
  In development (`npm run dev`, `NODE_ENV=development`) it defaulted to
  `true`. That is why the same app showed the 18 demo products with local
  photos on localhost.
- On Vercel, `NEXT_PUBLIC_DEMO_CATALOGUE` is not set, so the production
  build resolved the flag to `false`. `src/lib/catalogue.ts` then served
  the backend catalogue: the 180 production products, whose `images`
  fields are `https://placehold.co/600x600/png?text=…` URLs (verified
  read-only against the production API: 180/180 products, all
  `placehold.co`, none empty). Those placeholder graphics are what Vercel
  displayed instead of the demo photos.

Ruled out by inspection:

- Missing/untracked files: all 18 files exist in
  `FreshFly-client/public/images/products/`, are tracked by Git, and are
  present on `origin/main` (local HEAD is even with `origin/main`).
- `.gitignore`: no rule excludes image directories or files (root and
  client `.gitignore` checked); `git status --ignored` shows no image
  files ignored. No change needed.
- Case sensitivity: every referenced filename matches the on-disk/Git
  filename exactly (all lowercase, e.g. `orange-juice.jpg`,
  `olive-oil.jpg`). No mismatches.
- Relative paths: all demo references are root-relative
  (`/images/products/*.jpg`) from `DEMO_PRODUCT_IMAGES` in
  `src/lib/demo-catalogue.ts`. No local absolute filesystem paths.
- `next.config.ts`: no `images` configuration is needed. Product cards,
  gallery, cart, search, and category views render product images with
  plain `<img>` (e.g. `src/components/shop/ProductCard.tsx`), and the
  demo assets are local static files served from `public/`. No change.
- Live check of the current deployment: all 18 URLs
  `https://fresh-fly.vercel.app/images/products/<name>.jpg` already
  return HTTP 200 `image/jpeg`. The static assets deploy fine; only the
  catalogue selection in the production build was wrong.

## 2. Fix applied

Make the demo catalogue the default in every environment, including
production builds, so localhost and Vercel render the identical bundled
photos. Opt out remains possible with `NEXT_PUBLIC_DEMO_CATALOGUE=false`.
No Vercel environment variable was changed (per instructions); the new
default takes effect on the next deployment built from this code.

Exact files changed (4):

1. `FreshFly-client/src/lib/demo-catalogue.ts` —
   `resolveDemoCatalogueEnabled()` now returns `flag !== "false"`
   (NODE_ENV no longer gates it; signature kept for compatibility).
2. `FreshFly-client/src/lib/__tests__/demo-catalogue.test.ts` — updated
   expectation: production with no flag now resolves to `true`;
   `production` + `"false"` resolves to `false`.
3. `FreshFly-client/.env.example` — comment updated to describe the
   default-on behaviour.
4. `FreshFly-client/DEMO_CATALOGUE.md` — "Enable on Vercel" and opt-out
   sections updated to match the new default; documents that no Vercel
   variable is required for the demo storefront.

Explicitly not changed: `.gitignore` (both), `next.config.ts`, any image
file, product data/inventory, server code, MongoDB, Cloudinary, Vercel
project settings/environment variables. Nothing was committed or pushed.

Note on behaviour: with the demo catalogue default-on in production, the
public storefront shows the 18 demo products (and demo cart; checkout/
orders/payments remain disabled in demo mode, as before locally). The 180
backend products are untouched in the database/API and return immediately
by setting `NEXT_PUBLIC_DEMO_CATALOGUE=false` for a deployment.

## 3. Images checked and verified

- Demo product images referenced: 18
  (`apples, avocado, bread, broccoli, carrots, cheese, croissants, eggs,
  grains, honey, milk, olive-oil, orange-juice, oranges, salmon, spinach,
  strawberries, tomatoes` — all `.jpg`).
- Successfully verified (exist on disk + Git-tracked + correct case +
  served 200 by a local production build): **18 / 18**.
- All local image references in client source (including `/stitch/*`,
  logos, fallback): 42 checked, 0 missing, 0 untracked.
- Product cards, product detail (`ProductGallery`), search/results,
  category pages/tiles, cart, wishlist, and related-products all consume
  the same `images[0]` / `DEMO_PRODUCT_IMAGES` paths, so the single
  catalogue-gate fix covers every location.

## 4. Git tracking status

All 18 required images are tracked (`git ls-files`) and already present
on `origin/main`. Nothing is excluded by `.gitignore`; there are no
untracked or ignored image files to add. The fix itself is currently
**uncommitted** in the working tree (4 modified files listed above);
`tsconfig.tsbuildinfo` noise from verification was reverted.

## 5. Path compatibility findings

- Demo paths: root-relative `/images/products/*.jpg` → production-safe
  on Vercel/Linux.
- Exact-case filename match for all 18 (case-sensitive filesystem safe).
- No `localhost`, absolute filesystem, or Windows-style paths anywhere
  in demo references.
- Backend-catalogue products (180) use external `placehold.co` URLs;
  those are production data and were left untouched per instructions.

## 6. Verification results (local, 2026-12-29)

Run in `FreshFly-client/` against a production build with no
`NEXT_PUBLIC_DEMO_CATALOGUE` set (same conditions as Vercel):

- `npm run typecheck` (`tsc --noEmit`): **PASS** (exit 0).
- `npm run lint` (oxlint): **PASS** (no findings).
- `npx vitest run src/lib/__tests__/demo-catalogue.test.ts`: **PASS**
  (4/4 tests).
- `npm run build`: **PASS** (all routes built).
- Production server smoke test (`npm run start`): all 18
  `/images/products/*.jpg` returned HTTP 200 `image/jpeg`.
- Built client bundle (`.next/static/chunks`) contains all 18
  `/images/products/*.jpg` paths and the demo product data
  (`FF-DEMO-001`); product grids fetch client-side, so the paths appear
  in JS chunks rather than prerendered HTML — same structure as the
  current live site.
- Live deployment (read-only): all 18 image URLs on
  `https://fresh-fly.vercel.app` currently return HTTP 200. Live
  *storefront* verification after this fix is not yet possible because
  nothing has been committed/pushed/deployed — that step is waiting for
  approval (see §8). No live-production claim is made for the fix itself.

## 7. Remaining issues

- None for the image files/paths. The only pending step is the owner's
  commit/push, after which Vercel rebuilds and the demo photos appear in
  production.
- Pre-existing, out of scope: backend catalogue products still carry
  `placehold.co` image URLs in MongoDB. If the backend catalogue is ever
  made the production default again, real product imagery (e.g.
  Cloudinary URLs) must be populated in that data first.

## 8. Commands for the owner to push the fix and trigger Vercel

Run from the repository root (`FreshFly/`), after reviewing the diff.
Nothing below has been run by the agent; Vercel deploys automatically on
push to the tracked branch. Do not deploy manually.

```sh
# 1. Review exactly what will be committed (expect the 4 files from §2)
git status --short
git diff

# 2. Stage only the fix files
git add FreshFly-client/src/lib/demo-catalogue.ts \
        FreshFly-client/src/lib/__tests__/demo-catalogue.test.ts \
        FreshFly-client/.env.example \
        FreshFly-client/DEMO_CATALOGUE.md \
        FreshFly-client/docs/PRODUCTION_PRODUCT_IMAGE_FIX_REPORT.md

# 3. (Optional sanity re-check before committing)
git diff --cached --stat

# 4. Commit and push — the push triggers the Vercel production build
git commit -m "fix: enable demo catalogue by default in production so product images render on Vercel"
git push origin main

# 5. After the Vercel deployment finishes, verify in the browser:
#    https://fresh-fly.vercel.app/shop  (demo product photos, not placehold.co)
#    and spot-check https://fresh-fly.vercel.app/images/products/avocado.jpg
```

(Agent stopped here as instructed: no commit, push, or deployment made.)
