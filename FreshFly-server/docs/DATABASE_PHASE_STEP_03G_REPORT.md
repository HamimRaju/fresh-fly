# Database Phase Step 03G — Test-Only Target Readiness

## Findings

- `src/config/env.ts` loads `.env.local` followed by `.env`; pre-existing process variables take precedence. `MONGODB_DB_NAME` defaults to `freshfly`.
- Prior sanitized inspection found `.env` supplies the current Atlas URI and `MONGODB_DB_NAME=freshfly`; the URI has no database path. No URI or credentials were printed or copied.
- `src/config/db.ts` explicitly selects `MONGODB_DB_NAME` for both the MongoDB driver and Mongoose, so an explicit `freshfly_test` override is technically supported without editing `.env`.
- This override does not establish that the Atlas cluster is non-production or that the URI’s user may access `freshfly_test`. Prior reports confirm that endpoint isolation and Atlas roles remain unknown.

## Reuse decision

**Reuse is not established as safe.** Do not prepare or run a command that promotes the existing URI into `FRESHFLY_TEST_MONGODB_URI` until the Atlas project/cluster and user roles are checked. The URI’s ability to connect to `freshfly` does not prove access to `freshfly_test`.

## Required operator confirmation

In Atlas, verify the existing URI belongs to a non-production cluster. Under **Security → Database Access**, inspect that user’s roles and database scope. The minimum for a read-only ping/collection inventory is the `read` role on `freshfly_test`. If that role is absent, grant `read` on `freshfly_test`—preferably to a dedicated test user, not a runtime credential. If the URI points to a production/runtime cluster, do not reuse it; provide a dedicated non-production test URI and user instead.

After those checks, a one-command override can use process variables so dotenv will not replace them:

```sh
: "${FRESHFLY_TEST_MONGODB_URI:?Set a verified test URI in this shell}"
MONGODB_URI="$FRESHFLY_TEST_MONGODB_URI" \
MONGODB_DB_NAME=freshfly_test \
NODE_ENV=test \
<read-only-command>
```

This command pattern is documented only; it was not run. It fails before application startup if the explicit test URI is unset.

## Status and safety

**Test-only configuration ready: No. Read-only connection check ready: No.** Atlas endpoint isolation and permission scope must first be confirmed. No MongoDB connection or database operation occurred. No environment files, application code, credentials, or database resources were changed.
