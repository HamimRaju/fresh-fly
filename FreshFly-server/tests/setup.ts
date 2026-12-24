/**
 * Test environment bootstrap. Runs before test files import app code
 * (which parses env at import time). Uses only dummy/local values —
 * tests must never read real credentials or touch production data.
 * A local mongod on 127.0.0.1:27017 is optional: DB tests tolerate its
 * absence by asserting degraded status instead of a live connection.
 */
const defaults: Record<string, string> = {
  NODE_ENV: "test",
  PORT: "4100",
  MONGODB_URI: "mongodb://127.0.0.1:27017/freshfly_test",
  MONGODB_DB_NAME: "freshfly_test",
  BETTER_AUTH_SECRET: "test-secret-for-unit-tests-only-0123456789",
  BETTER_AUTH_URL: "http://localhost:4100",
  CLIENT_URL: "http://localhost:3000",
  LOG_LEVEL: "info",
};

for (const [key, value] of Object.entries(defaults)) {
  process.env[key] ??= value;
}
