# Database Connection Strategy — Mongoose Spike Results (Step 02)

**Question (Step 01, D1):** can Mongoose coexist with the existing official-driver setup used by the Better Auth MongoDB adapter, under a Vercel/serverless execution model?

## 1. Pre-spike baseline

- Before the connection spike, `src/config/db.ts` provided one official `mongodb` `MongoClient` from `MONGODB_URI`; `getDb()` returned `mongoClient.db(MONGODB_DB_NAME)`.
- `src/lib/auth.ts` (scaffold): `mongodbAdapter(getDb(), { client: mongoClient })` — the adapter requires a driver `Db`/`MongoClient` and, per the scaffold comment, Atlas replica-set status enables adapter transactions. The client connects **lazily** (no connect at import).
- Mongoose was not yet installed at that baseline. No Atlas connection or local `mongod`/Docker was available for live verification.

## 2. Spike implementation

`src/config/db.ts` now provides, alongside the untouched driver client:

- `connectMongoose()` — creates **one** `mongoose.createConnection(MONGODB_URI, { dbName, maxPoolSize: 10, serverSelectionTimeoutMS: 10_000 })`, caches `{connection, promise}` on `globalThis`, and returns the same promise/connection on repeat calls. A failed connect clears the cache so later calls can retry. Connecting is lazy (first explicit call; `index.ts` warms it in the background, failure is non-fatal and logged). `autoIndex` is enabled in development/test and disabled in production; production index changes require an explicit reviewed migration.
- `getMongooseConnection()` — returns the cached connection (or `null`) without connecting.
- `getDatabaseStatus(timeoutMs)` — driver `ping` raced against a timeout; reports `{ driverPingOk, mongooseReadyState }`; never throws; exposes no URIs/hosts/errors.
- `closeDatabase()` — closes Mongoose (if created) and the driver client; resets the cache. Used by tests and graceful shutdown.

## 3. Results

| Spike item | Result | Evidence |
|---|---|---|
| Mongoose installs & loads (v9, `^9.13.1`) | ✅ | Installed from npm cache (registry DNS was down); typechecks against the codebase |
| Connection lifecycle (lazy create, no connect at import) | ✅ | Unit test: `getMongooseConnection()` is `null` before first call, set after |
| Connection reuse / singleton | ✅ | Unit test: second `connectMongoose()` returns the identical in-flight promise; no duplicate clients |
| Graceful degradation without DB | ✅ | `getDatabaseStatus(300)` → `{driverPingOk:false, …}` without throwing; `/health` stays 200 while `/health/database` returns 503 (`mongooseReadyState: 2` = connecting, observed in prod smoke) |
| Close / reset semantics | ✅ | Tests + SIGTERM smoke: connections close, cache resets |
| **Live connection to Atlas/local mongod** | ⚠️ **NOT VERIFIED** | No mongod, Docker, or Atlas URI available in this environment. The singleton test against an unreachable `127.0.0.1:27017` exercised the failure path only (10s server-selection timeout) |
| **Transactions** | ⚠️ **NOT VERIFIED** | Requires a replica-set mongod/Atlas. Expected available on Atlas (scaffold comment) — must be re-verified with a real URI before orders/payments phases rely on it |
| Shared single driver client between adapter + Mongoose | ❌ Not adopted | Two pools to the same database instead (below) |

## 4. Decision recorded

**Use Mongoose for domain models with its own cached connection; keep the official driver client exclusively for the Better Auth adapter.** Both point at the same Atlas database (`MONGODB_DB_NAME`). Rationale: the adapter's contract is a driver `Db`/`MongoClient`; preserving the scaffold's proven wiring avoids destabilising auth for an optimisation. Cost: two small pools (capped `maxPoolSize: 10` each) per warm instance — acceptable for Atlas connection limits at this scale, and revisitable if pool pressure appears. This is the current decision; older one-pool proposals are superseded.

## 5. Serverless/Vercel notes

- `app.ts` imports without connecting, listening, or touching the filesystem → importable as a serverless handler entry.
- The Better Auth driver client is cached on `globalThis`; the Mongoose connection was already cached there. This prevents duplicate clients on warm invocations/HMR.
- `closeDatabase()` is a no-op on Vercel: the runtime may reuse a warm module, and a closed driver topology cannot be reopened. Standalone Node shutdown and tests still close both clients normally.
- Small pools bound worst-case connections (instances × 20). No in-process cron is used anywhere; future expiry/reconciliation must be external-scheduler or lazy-on-read (per Step 01 architecture).
- A production sign-up failure on 2026-12-29 was traced in Vercel logs to `MongoTopologyClosedError`; after deploying this lifecycle fix, verify a new email/password sign-up and session retrieval before closing the launch gate.

## 6. Required follow-up (Step 03 entry gate)

Provide a (sandbox/dev) `MONGODB_URI`, then: connect both clients to the same DB, run a two-document transaction with rollback, confirm adapter collections + a Mongoose model coexist, and record pool counts. Until then, transaction-dependent design remains marked unverified.
