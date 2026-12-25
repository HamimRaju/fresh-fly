import assert from "node:assert/strict";
import { describe, it } from "node:test";
import "../setup.js";
const { ApiError, ERROR_CODES } = await import("../../src/common/api-error.js");
const { buildMeta, sendError, sendList, sendSuccess } = await import("../../src/common/envelope.js");
const { parsePagination } = await import("../../src/common/pagination.js");

function fakeRes() {
  const res = {
    statusCode: 0,
    body: undefined as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

describe("envelope helpers", () => {
  it("sendSuccess shapes {success,data}", () => {
    const res = fakeRes();
    sendSuccess(res as never, { ok: 1 });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, { success: true, data: { ok: 1 } });
  });

  it("sendList adds pagination meta", () => {
    const res = fakeRes();
    sendList(res as never, [1, 2], buildMeta(1, 20, 42));
    assert.deepEqual(res.body, {
      success: true,
      data: [1, 2],
      meta: { page: 1, limit: 20, total: 42, totalPages: 3 },
    });
  });

  it("sendError uses the ApiError code/status", () => {
    const res = fakeRes();
    sendError(res as never, ApiError.notFound("gone"));
    assert.equal(res.statusCode, 404);
    assert.deepEqual(res.body, {
      success: false,
      error: { code: "NOT_FOUND", message: "gone" },
    });
  });

  it("error code table matches the Step 01 vocabulary", () => {
    assert.deepEqual(ERROR_CODES, {
      VALIDATION_ERROR: 400,
      UNAUTHENTICATED: 401,
      FORBIDDEN: 403,
      NOT_FOUND: 404,
      CONFLICT: 409,
      RATE_LIMITED: 429,
      PAYLOAD_TOO_LARGE: 413,
      SERVICE_UNAVAILABLE: 503,
      INTERNAL: 500,
    });
  });
});

describe("parsePagination", () => {
  it("defaults and computes skip", () => {
    assert.deepEqual(parsePagination({}), { page: 1, limit: 20, skip: 0 });
    assert.deepEqual(parsePagination({ page: "3", limit: "10" }), { page: 3, limit: 10, skip: 20 });
  });

  it("rejects limit above the maximum and page 0", () => {
    assert.throws(() => parsePagination({ limit: "101" }));
    assert.throws(() => parsePagination({ page: "0" }));
  });
});

describe("ApiError", () => {
  it("factories carry status and message", () => {
    const err = ApiError.rateLimited();
    assert.ok(err instanceof Error);
    assert.equal(err.status, 429);
    assert.equal(err.code, "RATE_LIMITED");
  });
});
