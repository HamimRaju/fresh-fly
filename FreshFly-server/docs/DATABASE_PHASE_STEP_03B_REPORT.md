# Database Step 03B — Isolated MongoDB Target Preparation

## Environment loading findings

- `src/config/env.ts` loads `.env.local` first, then `.env`; existing process environment variables take precedence because dotenv does not override them by default. `MONGODB_DB_NAME` defaults to `freshfly` if unset.
- Both clients select the explicit `MONGODB_DB_NAME`: the driver uses `mongoClient.db(...)`, and Mongoose uses the `dbName` connection option.
- `.env`, `.env.local`, and `.env.example` are present. The effective `MONGODB_URI` and `MONGODB_DB_NAME` values come from `.env`. The resolved database name is `freshfly`; the URI is an Atlas URI with no database path. URI, host, username, password, and all other secret values were kept out of output and this report.
- `.env.example` is a placeholder template and is not loaded by the application. No `.env.test`, `.env.test.local`, `.env.testing`, or `.env.testing.local` configuration exists.
- The integration-test package script sets `NODE_ENV=test` and `MONGODB_DB_NAME=freshfly_test`, but it still uses the configured `MONGODB_URI` unless a caller provides a process-level override. The test bootstrap’s local URI is only a fallback when the variable is unset.

## Existing and test target status

| Target | Status |
|---|---|
| Current configured database | `freshfly` |
| Dedicated test database config | Not present / not verified |
| Test endpoint isolation and database-user permissions | Unknown |

## Preparation result and operator action

A test-only configuration was **not** prepared. The only configured URI is the existing Atlas credential from `.env`; configuration inspection cannot establish that its cluster is isolated from runtime or that its database user is restricted to `freshfly_test`. Reusing or copying it would therefore be an unsafe assumption. The current loader also does not load a separate `.env.test.local` file.

Operator action: obtain a test-only MongoDB URI for a non-production endpoint (or isolated local replica set) and a least-privilege user restricted to `freshfly_test`. In a separate shell, set these before launching any future verification:

```sh
export MONGODB_URI='<test-only MongoDB URI; never paste it into chat or logs>'
export MONGODB_DB_NAME='freshfly_test'
export NODE_ENV='test'
```

The explicit test URI must not identify the runtime cluster; if it includes a database path, that path must be `freshfly_test`. These process-level values take precedence over dotenv-loaded values, so no existing `.env` or `.env.local` needs to be changed. Do not proceed to database verification until the operator confirms this target is configured.

## Safety confirmation

No MongoDB connection was attempted. No environment file was created, overwritten, or edited. No database records, collections, or indexes were created, changed, or deleted; no seed or migration was run.
