import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import "../setup.js";
const {
  closeDatabase,
  connectMongoose,
  getDatabaseStatus,
  getMongooseConnection,
  mongoClient,
} = await import("../../src/config/db.js");

after(async () => {
  await closeDatabase();
});

describe("mongoose connection singleton", () => {
  it("creates the connection object lazily, exactly once", async () => {
    assert.equal(getMongooseConnection(), null);
    const first = connectMongoose();
    // Avoid an unhandled rejection if no mongod answers during the test.
    void first.catch(() => undefined);
    const connection = getMongooseConnection();
    assert.notEqual(connection, null);
    // Second call returns the same in-flight promise — no duplicate clients.
    assert.equal(connectMongoose(), first);
    await closeDatabase().catch(() => undefined);
    assert.equal(getMongooseConnection(), null);
  });
});

describe("serverless database lifecycle", () => {
  it("does not close the shared MongoClient in a Vercel runtime", async () => {
    const previousVercel = process.env.VERCEL;
    const originalClose = mongoClient.close;
    let closeCalled = false;

    process.env.VERCEL = "1";
    mongoClient.close = async () => {
      closeCalled = true;
    };

    try {
      await closeDatabase();
      assert.equal(closeCalled, false);
    } finally {
      mongoClient.close = originalClose;
      if (previousVercel === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = previousVercel;
    }
  });
});

describe("getDatabaseStatus", () => {
  it("degrades gracefully (no throw) when the DB is unreachable, or reports ok if local mongod is up", async () => {
    const status = await getDatabaseStatus(300);
    assert.equal(typeof status.driverPingOk, "boolean");
    assert.ok(
      status.mongooseReadyState === null || typeof status.mongooseReadyState === "number",
    );
  });
});
