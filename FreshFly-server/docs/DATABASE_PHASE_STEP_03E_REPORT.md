# Database Phase Step 03E — Existing Atlas Configuration Check

## Existing configuration findings

- The sanitized inspection found that `.env` supplies the effective Mongo settings; no shell-level Mongo overrides were present. The configured database name is `freshfly`.
- The existing URI is an Atlas SRV URI with credentials and no database path. No URI, hostname, username, password, or other secret was emitted or recorded.
- Atlas database-user roles are not encoded in the URI or `.env`; the user’s access to `freshfly_test` cannot be determined from local configuration alone.

## Reuse and target selection

The application can select `freshfly_test` without editing `.env`: `getDb()` passes `MONGODB_DB_NAME` to the driver, and Mongoose receives it as `dbName`. An explicit database override selects the test database at the client layer, but it does **not** prove that the Atlas endpoint is non-production or that the user is authorized for that database.

**Reuse of the existing URI is not verified safe.** The current Atlas project/cluster purpose and database-user roles have not been checked. Do not use the existing URI for a test connection until the operator verifies both.

## Exact operator action

1. In Atlas, confirm the URI belongs to a non-production project/cluster. Under **Security → Database Access**, inspect that user’s assigned roles and database scopes. The minimum for read-only collection/index/count verification is `read` on `freshfly_test`; future test writes require `readWrite` on `freshfly_test`. Avoid `readAnyDatabase`, `readWriteAnyDatabase`, or administrative roles. Prefer a separate test-only user restricted to `freshfly_test`; do not broaden a runtime credential. Restrict **Network Access** to the operator’s approved IP.
2. If the existing user lacks the required scope, the minimum Atlas permission change for this read-only verification is to grant `read` on `freshfly_test`. Prefer applying that scope to a dedicated test user rather than broadening a runtime credential. Do not copy credentials into this report or chat.
3. After the endpoint and role are verified, set the URI into a shell variable using a secure local method. For a one-command override, use this fail-closed pattern (replace `<read-only-command>` only in the operator’s terminal):

   ```sh
   : "${FRESHFLY_TEST_MONGODB_URI:?Set a verified test-only URI in this shell}"
   MONGODB_URI="$FRESHFLY_TEST_MONGODB_URI" \
   MONGODB_DB_NAME=freshfly_test \
   NODE_ENV=test \
   <read-only-command>
   ```

   Process variables take precedence over dotenv, so the URI and database name are explicit; if the dedicated URI is absent, the shell guard stops before the application starts. Do not run the command until Atlas verification is complete.

## Status and safety

**Safe to connect now: No.** Atlas endpoint isolation and role scope remain unverified. No MongoDB connection or database operation was attempted; no environment files, credentials, application code, or data were modified.
