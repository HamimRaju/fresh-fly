import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import "../setup.js";

// Pin Cloudinary fixtures before env.ts loads .env so local values cannot affect this test.
process.env.CLOUDINARY_CLOUD_NAME = "fixture-cloud-name";
process.env.CLOUDINARY_API_KEY = "fixture-api-key";
process.env.CLOUDINARY_API_SECRET = "fixture-api-secret";

const { env: exportedEnv, loadServerEnvFiles, parseEnv } = await import("../../src/config/env.js");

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
    assert.equal(env.SSLCOMMERZ_SANDBOX, "true");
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
    assert.equal(env.CLOUDINARY_CLOUD_NAME, undefined);
    assert.equal(env.CLOUDINARY_API_KEY, undefined);
    assert.equal(env.CLOUDINARY_API_SECRET, undefined);
  });

  it("exposes complete Cloudinary configuration on the validated env object", () => {
    assert.equal(exportedEnv.CLOUDINARY_CLOUD_NAME, "fixture-cloud-name");
    assert.equal(exportedEnv.CLOUDINARY_API_KEY, "fixture-api-key");
    assert.equal(exportedEnv.CLOUDINARY_API_SECRET, "fixture-api-secret");
  });

  it("rejects every partial Cloudinary configuration and names missing fields", () => {
    const cloudinary = {
      CLOUDINARY_CLOUD_NAME: "fixture-cloud-name",
      CLOUDINARY_API_KEY: "fixture-api-key",
      CLOUDINARY_API_SECRET: "fixture-api-secret",
    };
    const partialConfigurations = [
      { CLOUDINARY_CLOUD_NAME: cloudinary.CLOUDINARY_CLOUD_NAME },
      { CLOUDINARY_API_KEY: cloudinary.CLOUDINARY_API_KEY },
      { CLOUDINARY_API_SECRET: cloudinary.CLOUDINARY_API_SECRET },
      {
        CLOUDINARY_CLOUD_NAME: cloudinary.CLOUDINARY_CLOUD_NAME,
        CLOUDINARY_API_KEY: cloudinary.CLOUDINARY_API_KEY,
      },
      {
        CLOUDINARY_CLOUD_NAME: cloudinary.CLOUDINARY_CLOUD_NAME,
        CLOUDINARY_API_SECRET: cloudinary.CLOUDINARY_API_SECRET,
      },
      {
        CLOUDINARY_API_KEY: cloudinary.CLOUDINARY_API_KEY,
        CLOUDINARY_API_SECRET: cloudinary.CLOUDINARY_API_SECRET,
      },
    ];

    for (const partial of partialConfigurations) {
      const missing = Object.keys(cloudinary).filter(
        (field) => !(field in partial),
      );
      assert.throws(
        () => parseEnv({ ...base, ...partial }),
        (err: unknown) => {
          const message = (err as Error).message;
          return (
            missing.every((field) => message.includes(field)) &&
            !message.includes("fixture-")
          );
        },
      );
    }
  });

  it("treats blank Cloudinary values as unset", () => {
    const env = parseEnv({
      ...base,
      CLOUDINARY_CLOUD_NAME: "  ",
      CLOUDINARY_API_KEY: "",
      CLOUDINARY_API_SECRET: "\t",
    });
    assert.equal(env.CLOUDINARY_CLOUD_NAME, undefined);
    assert.equal(env.CLOUDINARY_API_KEY, undefined);
    assert.equal(env.CLOUDINARY_API_SECRET, undefined);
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

describe("loadServerEnvFiles", () => {
  it("blank .env.local entries never shadow .env credentials; non-blank locals win", () => {
    const dir = mkdtempSync(join(tmpdir(), "freshfly-env-"));
    try {
      writeFileSync(join(dir, ".env"), "SSLCOMMERZ_STORE_ID=store-from-env\nSSLCOMMERZ_STORE_PASSWORD=pass-from-env\nSERVER_URL=https://env.example\n");
      writeFileSync(join(dir, ".env.local"), "SSLCOMMERZ_STORE_ID=\nSERVER_URL=http://localhost:4001\n");
      const target: NodeJS.ProcessEnv = {};
      loadServerEnvFiles(dir, target);
      assert.equal(target.SSLCOMMERZ_STORE_ID, "store-from-env");
      assert.equal(target.SSLCOMMERZ_STORE_PASSWORD, "pass-from-env");
      assert.equal(target.SERVER_URL, "http://localhost:4001");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("real process env wins over both files", () => {
    const dir = mkdtempSync(join(tmpdir(), "freshfly-env-"));
    try {
      writeFileSync(join(dir, ".env"), "SSLCOMMERZ_STORE_ID=from-file\n");
      const target: NodeJS.ProcessEnv = { SSLCOMMERZ_STORE_ID: "from-process" };
      loadServerEnvFiles(dir, target);
      assert.equal(target.SSLCOMMERZ_STORE_ID, "from-process");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
