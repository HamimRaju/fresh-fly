# Database Step 03A — Isolated Test Configuration

## Why the current configuration targets `freshfly`

- `src/config/env.ts` loads `.env.local` and then `.env`; existing process environment variables take precedence because dotenv does not override them by default.
- `MONGODB_DB_NAME` defaults to `freshfly`. The Step 03 preflight found that value configured, while the URI had no database path.
- Both database clients explicitly select `env.MONGODB_DB_NAME`: the driver calls `mongoClient.db(...)`, and Mongoose receives it as `dbName`. Therefore, the current effective target is `freshfly`.
- The test bootstrap supplies `freshfly_test` only when `MONGODB_DB_NAME` is unset. It does not override an existing value. The integration-test npm script sets the database name but continues to use the configured `MONGODB_URI`.

## Recommended isolated configuration

Use a dedicated non-production MongoDB endpoint (or an isolated local replica set) and a database user restricted to `readWrite` on `freshfly_test`. Set both `MONGODB_DB_NAME=freshfly_test` and `NODE_ENV=test`. If the URI has a database path, make that path `freshfly_test`; never rely on changing the database name alone to make a production endpoint safe.

## Exact operator action required

In a separate terminal/session, provide the test-only URI and export the exact values below. Do not edit or replace `.env` or `.env.local`; shell variables take precedence over dotenv-loaded values.

```sh
export MONGODB_URI='<test-only MongoDB URI; never paste it into chat or logs>'
export MONGODB_DB_NAME='freshfly_test'
export NODE_ENV='test'
```

Then confirm that this isolated target is explicitly configured before requesting Step 03 verification. No configuration change has been made by this report.

## Connection and mutation status

No MongoDB connection was attempted. No collections, indexes, or documents were created or modified; no seeds or migrations were run.
