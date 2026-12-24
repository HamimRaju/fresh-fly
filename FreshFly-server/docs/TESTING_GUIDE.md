# Backend Testing Guide (Step 02)

## 1. Runner and commands

Tests use the **Node.js built-in test runner** (`node:test`) with the pre-existing `tsx` loader — no new test dependencies. (Step 01 planned Vitest + Supertest; the npm registry was unreachable in this environment and those tarballs were not cached, so they could not be installed. The suite is structured so migrating to Vitest later is mechanical; nothing depends on runner-specific APIs beyond `describe/it`.)

```bash
npm test        # node --import tsx --test <all suites>
npm run typecheck
npm run lint    # oxlint src tests
npm run build   # tsc → dist/
```

## 2. Layout

```
tests/
  setup.ts                     dummy env bootstrap (runs first in every file)
  unit/
    env.test.ts                parseEnv: defaults, fail-fast w/o leaking values, URL checks, optional vars
    envelope.test.ts           sendSuccess/sendList/sendError shapes, error-code table, pagination bounds, ApiError
    db.test.ts                 Mongoose singleton caching (identity), degraded getDatabaseStatus, close/reset
  integration/
    health.test.ts             real Express app on an ephemeral port via fetch:
                                 /health envelope + no-secret-leak, request-id echo, security headers,
                                 /health/database degraded shape, 404 envelope (app + /api/v1/*),
                                 malformed-JSON → VALIDATION_ERROR
```

## 3. Environment & data safety

- `tests/setup.ts` sets dummy values (`NODE_ENV=test`, `BETTER_AUTH_SECRET` fake, `CLIENT_URL=http://localhost:3000`, DB `freshfly_test` at `127.0.0.1:27017`) **only for variables not already set** — real environment values always win, and no test requires them.
- Tests must never touch production data: the only DB interactions are a `ping` and connection open/close. No collections are created by these tests (Better Auth may attempt index creation if a local mongod is reachable — against the `freshfly_test` database only).
- If a local mongod is absent, DB-dependent assertions check *degraded* behaviour instead of failing.

## 4. Last executed results (2026-12-22)

- `npm test`: **20 pass / 0 fail** (9 suites). The Mongoose singleton test takes ~10s when no mongod answers (server-selection timeout) — expected locally.
- `npm run typecheck`: PASS · `npm run lint`: PASS · `npm run build`: PASS.
- Production smoke (`node dist/index.js`, dummy env): `/health` 200, `/health/database` 503-degraded, `/api/v1/*` 404-envelope, `/api/auth/get-session` 200, SIGTERM graceful shutdown — all as designed.

## 5. Adding tests (conventions for later steps)

- **Unit:** pure logic (pricing, state machines, validators) — no imports of `app.ts`, no DB.
- **Integration:** boot the real app on an ephemeral port (`app.listen(0)`) and use `fetch`, or migrate to Supertest when available. Assert envelope + status + error code, not message text (except where pinned).
- **AuthZ suites (Step 03+):** role matrix per route group + cross-user ownership attempts; run against a disposable DB (`freshfly_test` or memory-server) — never shared/dev data.
- **Payments (later):** synthetic IPN payloads against the fake SSLCommerz integration; CI must never call real providers (gateway, Gemini, mail, storage) — fake at the `integrations/*` boundary.
- Every new module lands with its tests in the same change; a phase is not done on manual curl evidence alone.
