import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { Server } from "node:http";
import "../setup.js";

const { default: app } = await import("../../src/app.js");
const { closeDatabase } = await import("../../src/config/db.js");

let server: Server;
let baseUrl: string;

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await closeDatabase();
});

async function get(path: string, headers?: Record<string, string>) {
  const res = await fetch(`${baseUrl}${path}`, { headers });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { res, body };
}

describe("GET /", () => {
  it("returns public service information in the standard envelope", async () => {
    const { res, body } = await get("/");
    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.deepEqual(body.data, {
      service: "Fresh Fly API",
      status: "ok",
      apiVersion: "v1",
      health: "/health",
    });
  });
});

describe("GET /health", () => {
  it("returns application-only health in the standard envelope", async () => {
    const { res, body } = await get("/health");
    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    const data = body.data as Record<string, unknown>;
    assert.equal(data.status, "ok");
    assert.equal(data.environment, "test");
    assert.equal(typeof data.uptimeSec, "number");
    assert.doesNotMatch(JSON.stringify(body), /mongodb|secret|password|token/i);
  });

  it("sets correlation id and security headers, no x-powered-by", async () => {
    const { res } = await get("/health");
    assert.ok(res.headers.get("x-request-id"));
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(res.headers.get("x-powered-by"), null);
  });

  it("echoes a sane inbound x-request-id", async () => {
    const { res } = await get("/health", { "x-request-id": "test-corr-1" });
    assert.equal(res.headers.get("x-request-id"), "test-corr-1");
  });
});

describe("GET /health/database", () => {
  it("reports database status separately without leaking detail", async () => {
    const { res, body } = await get("/health/database");
    // 200 when a local mongod is up, 503 degraded when it is not — both correct.
    assert.ok(res.status === 200 || res.status === 503);
    const data = body.data as Record<string, unknown>;
    assert.equal(typeof data.driverPingOk, "boolean");
    assert.doesNotMatch(JSON.stringify(body), /mongodb:\/\/|password|secret/i);
  });
});

describe("error handling", () => {
  it("unknown routes return the NOT_FOUND envelope (JSON, not HTML)", async () => {
    const { res, body } = await get("/no-such-route");
    assert.equal(res.status, 404);
    assert.deepEqual(body, {
      success: false,
      error: { code: "NOT_FOUND", message: "Route not found: GET /no-such-route" },
    });
  });

  it("/api/v1/products serves the catalogue list (Phase 2) with list meta", async () => {
    const { body } = await get("/api/v1/products");
    assert.equal(body.success, true);
    assert.ok(Array.isArray(body.data));
    assert.ok(body.meta && typeof (body.meta as Record<string, unknown>).total === "number");
  });

  it("/api/v1/* unknown routes still return the NOT_FOUND envelope", async () => {
    const { res, body } = await get("/api/v1/no-such-module");
    assert.equal(res.status, 404);
    assert.equal(body.success, false);
    assert.equal((body.error as Record<string, unknown>).code, "NOT_FOUND");
  });

  it("malformed JSON bodies return VALIDATION_ERROR, not a 500", async () => {
    const res = await fetch(`${baseUrl}/api/v1/anything`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{not json",
    });
    const body = (await res.json()) as { error?: { code?: string } };
    assert.equal(res.status, 400);
    assert.equal(body.error?.code, "VALIDATION_ERROR");
  });
});
