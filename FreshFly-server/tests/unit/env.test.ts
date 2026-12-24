import assert from "node:assert/strict";
import { describe, it } from "node:test";
import "../setup.js";
const { parseEnv } = await import("../../src/config/env.js");

const base = {
  MONGODB_URI: "mongodb://127.0.0.1:27017/freshfly_test",
  BETTER_AUTH_SECRET: "x".repeat(40),
  BETTER_AUTH_URL: "http://localhost:4100",
  CLIENT_URL: "http://localhost:3000",
} as NodeJS.ProcessEnv;

describe("parseEnv", () => {
  it("applies scaffold defaults", () => {
    const env = parseEnv(base);
    assert.equal(env.PORT, 4000);
    assert.equal(env.NODE_ENV, "development");
    assert.equal(env.MONGODB_DB_NAME, "freshfly");
    assert.equal(env.SSLCOMMERZ_SANDBOX, "false");
    assert.equal(env.GEMINI_MODEL, "gemini-2.5-flash");
  });

  it("fails fast naming fields, never values", () => {
    assert.throws(() => parseEnv({} as NodeJS.ProcessEnv), /MONGODB_URI/);
    assert.throws(
      () => parseEnv({ ...base, BETTER_AUTH_SECRET: "shorty" }),
      (err: unknown) => {
        const msg = (err as Error).message;
        return msg.includes("BETTER_AUTH_SECRET") && !msg.includes("shorty");
      },
    );
  });

  it("rejects malformed URLs", () => {
    assert.throws(() => parseEnv({ ...base, CLIENT_URL: "not-a-url" }), /CLIENT_URL/);
  });

  it("accepts optional future integration vars without requiring them", () => {
    const env = parseEnv({ ...base, GEMINI_API_KEY: "k" });
    assert.equal(env.GEMINI_API_KEY, "k");
    assert.equal(env.GOOGLE_CLIENT_ID, undefined);
    assert.equal(env.GOOGLE_CLIENT_SECRET, undefined);
  });

  it("accepts the paired Google OAuth credentials", () => {
    const env = parseEnv({
      ...base,
      GOOGLE_CLIENT_ID: "id",
      GOOGLE_CLIENT_SECRET: "secret",
    });
    assert.equal(env.GOOGLE_CLIENT_ID, "id");
    assert.equal(env.GOOGLE_CLIENT_SECRET, "secret");
  });

  it("rejects a half-configured Google OAuth pair, naming both fields", () => {
    assert.throws(() => parseEnv({ ...base, GOOGLE_CLIENT_ID: "id" }), /GOOGLE_CLIENT_ID/);
    assert.throws(() => parseEnv({ ...base, GOOGLE_CLIENT_SECRET: "s" }), /GOOGLE_CLIENT_SECRET/);
  });

  it("treats blank Google credentials as unset", () => {
    const env = parseEnv({ ...base, GOOGLE_CLIENT_ID: "  ", GOOGLE_CLIENT_SECRET: "" });
    assert.equal(env.GOOGLE_CLIENT_ID, undefined);
    assert.equal(env.GOOGLE_CLIENT_SECRET, undefined);
  });
});
