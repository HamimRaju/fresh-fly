# Database Phase Step 03D — Isolated MongoDB Setup Readiness

## Findings

- Reviewed the Step 03A, 03B, and 03C reports and current loader/test configuration.
- `src/config/env.ts` loads `.env.local` then `.env`; existing process variables take precedence. `MONGODB_DB_NAME` defaults to `freshfly`.
- The driver selects `mongoClient.db(MONGODB_DB_NAME)` and Mongoose passes the same value as `dbName`.
- The integration test script sets `NODE_ENV=test` and `MONGODB_DB_NAME=freshfly_test`, but not `MONGODB_URI`. If the URI is not explicitly provided in the process environment, dotenv can still load the existing URI. The test bootstrap’s local URI is only a fallback when no URI has been loaded.
- There is no automatic `.env.test` / `.env.test.local` loading. A test target can be passed explicitly as process environment variables; this does not require modifying `.env` or `.env.local`.
- The existing Atlas URI is not verified as isolated or restricted to the test database, so it must not be reused.

## Atlas operator setup

1. In Atlas, select or create a **non-production test cluster**; do not use the runtime/production cluster.
2. Under **Security → Database Access**, create a dedicated database user with a newly generated password. For read-only collection/index/count verification, grant the built-in `read` role scoped only to `freshfly_test`. If later test implementation requires writes, grant `readWrite` on `freshfly_test` only; do not grant database-wide or cluster-wide roles.
3. Under **Security → Network Access**, allow only the operator’s current IP (or approved private network); do not use `0.0.0.0/0`.
4. Choose **Connect → Drivers** for that test cluster and copy its Node.js URI locally. Use the test user, and make any URI database path `freshfly_test`. Do not put the URI or password in chat, logs, or this report.

## Test-only environment and no-fallback procedure

Required process environment:

- `MONGODB_URI`: URI for the dedicated non-production test cluster and test-only database user.
- `MONGODB_DB_NAME=freshfly_test`.
- `NODE_ENV=test`.

The loader honors process variables over dotenv values, so set both MongoDB variables before starting Node. **Do not launch a test/verification command if the dedicated test URI is unset.** In particular, the existing npm integration script sets the database name but can otherwise fall back to the URI in `.env`.

In a dedicated shell, after Atlas has supplied the test URI, the operator can set:

```sh
export MONGODB_URI='<Atlas-provided test-only URI; enter locally>'
export MONGODB_DB_NAME='freshfly_test'
export NODE_ENV='test'
```

The placeholder is not a credential; replace it locally and never paste the URI into chat or logs.

For a persistent local workflow, keep the test URI in a separate secret store or a manually sourced, access-restricted, ignored test-only file; the current loader does not automatically load `.env.test.local`. A one-session shell export is simpler and avoids editing `.env` or `.env.local`. Always explicitly provide both `MONGODB_URI` and `MONGODB_DB_NAME`; setting only the database name is not proof of endpoint isolation.

## Readiness

**Isolated target confirmed: No. Connection verification can safely begin: No.** A dedicated test URI, user, and endpoint have not been supplied or verified. The application can select `freshfly_test` explicitly when both process variables are set, but its loader does not independently reject a production host or prevent the default `freshfly` database when configuration is omitted. Require the operator’s explicit test-target confirmation before a later connection step.

## Safety confirmation

No MongoDB connection was attempted. No Atlas resources, environment files, application code, collections, indexes, or documents were created or modified. No seeds or migrations were run.
