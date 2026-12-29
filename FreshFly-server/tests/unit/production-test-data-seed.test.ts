import assert from "node:assert/strict";
import { describe, it } from "node:test";
import "../setup.js";

const [{ buildSeedFixtureBundle, deterministicObjectId, seedCounts }, isolation, planner, safety, seeder] =
  await Promise.all([
    import("../../src/modules/testing-data/seed-factory.js"),
    import("../../src/modules/testing-data/isolation.js"),
    import("../../src/modules/testing-data/seed-planner.js"),
    import("../../src/scripts/production-test-data-safety.js"),
    import("../../src/scripts/seed-production-test-data.js"),
  ]);

describe("production test-data seed fixtures", () => {
  const bundle = buildSeedFixtureBundle({
    storeId: "64b000000000000000000001",
    categoryId: "64b000000000000000000002",
    now: new Date("2026-12-29T12:00:00.000Z"),
  });

  it("uses the stable batch and creates realistic, linked records in planned quantities", () => {
    assert.deepEqual(seedCounts, {
      customers: 12,
      addresses: 12,
      products: 4,
      orders: 28,
      payments: 6,
      coupons: 5,
      redemptions: 1,
      reviews: 8,
    });
    assert.equal(bundle.users.every((user) => user.isTestData && user.seedBatchId === isolation.TEST_DATA_BATCH_ID), true);
    assert.equal(bundle.users.every((user) => user.email.endsWith("@example.invalid")), true);
    assert.equal(bundle.users.every((user) => user.address.userId.equals(user._id)), true);
    assert.equal(bundle.orders.every((order) => order.isTestData && order.seedBatchId === isolation.TEST_DATA_BATCH_ID), true);
    assert.equal(bundle.orders.every((order) => order.items.every((item) => item.isTestData)), true);
    assert.equal(bundle.orders.every((order) => !("userId" in order.address) && !("isDefault" in order.address)), true);
    assert.equal(bundle.orders.every((order) => order.userId.equals(bundle.users.find((user) => user._id.equals(order.userId))!._id)), true);
    assert.deepEqual(
      new Set(bundle.orders.map((order) => order.status)),
      new Set(["pending_payment", "confirmed", "processing", "out_for_delivery", "delivered", "cancelled"]),
    );
  });

  it("keeps all money arithmetic in integer poisha and stock scenarios isolated", () => {
    for (const order of bundle.orders) {
      const itemSubtotal = order.items.reduce((sum, item) => sum + item.pricePoisha * item.quantity, 0);
      assert.equal(Number.isSafeInteger(itemSubtotal), true);
      assert.equal(order.totals.subtotalPoisha, itemSubtotal);
      assert.equal(
        order.totals.totalPoisha,
        order.totals.subtotalPoisha - order.totals.discountPoisha + order.totals.deliveryFeePoisha!,
      );
    }
    assert.deepEqual(bundle.products.map((product) => product.testFixtureType), [
      "normal",
      "low_stock",
      "out_of_stock",
      "restock",
    ]);
    assert.equal(bundle.products.every((product) => product.isTestData), true);
    assert.equal(bundle.products.find((product) => product.testFixtureType === "out_of_stock")?.stockQty, 0);
    assert.equal(bundle.products.find((product) => product.testFixtureType === "low_stock")?.stockQty, 3);
    assert.equal(bundle.products.every((product) => product.reservedQty >= 0), true);
  });

  it("never creates paid payments or gateway verification artifacts", () => {
    assert.equal(bundle.payments.some((payment) => payment.status === "paid"), false);
    assert.equal(bundle.payments.every((payment) => payment.valId === null), true);
    assert.equal(bundle.payments.every((payment) => payment.gatewayStatus === null), true);
    assert.equal(bundle.payments.every((payment) => payment.gatewayUrl === null), true);
    assert.equal(bundle.payments.every((payment) => payment.tranId.startsWith("TEST_ONLY_NO_GATEWAY_")), true);
    assert.equal(bundle.payments.every((payment) => payment.isTestData), true);
    assert.equal(bundle.redemptions[0]!.orderId.equals(bundle.orders[6]!._id), true);
  });

  it("uses deterministic IDs so retries target the same record", () => {
    assert.equal(
      deterministicObjectId("order", "order-1").toHexString(),
      deterministicObjectId("order", "order-1").toHexString(),
    );
  });
});

describe("insert-only seed planning and retry behavior", () => {
  it("inserts missing rows, skips same-batch rows, and never reports updates", () => {
    const desired = [{ _id: "a" }, { _id: "b" }];
    const plan = planner.classifySeedRows(
      desired,
      [{ _id: "a", isTestData: true, seedBatchId: isolation.TEST_DATA_BATCH_ID }],
      isolation.TEST_DATA_BATCH_ID,
    );
    assert.deepEqual(plan.insert, [{ _id: "b" }]);
    assert.equal(plan.inserted, 1);
    assert.equal(plan.skipped, 1);
    assert.equal(plan.updated, 0);
  });

  it("treats missing markers as genuine and refuses them without overwriting", () => {
    assert.throws(
      () => planner.classifySeedRows([{ _id: "a" }], [{ _id: "a" }], isolation.TEST_DATA_BATCH_ID),
      /non-test or different-batch/,
    );
    assert.throws(
      () =>
        planner.classifySeedRows(
          [{ _id: "a" }],
          [{ _id: "a", isTestData: true, seedBatchId: "another-batch" }],
          isolation.TEST_DATA_BATCH_ID,
        ),
      /non-test or different-batch/,
    );
  });

  it("allows retry after an interrupted partial batch without replacing existing rows", () => {
    const desired = [{ _id: "a", value: 1 }, { _id: "b", value: 2 }];
    const retryPlan = planner.classifySeedRows(
      desired,
      [{ _id: "a", isTestData: true, seedBatchId: isolation.TEST_DATA_BATCH_ID }],
      isolation.TEST_DATA_BATCH_ID,
    );
    assert.deepEqual(retryPlan.insert, [{ _id: "b", value: 2 }]);
    assert.equal(retryPlan.updated, 0);
  });

  it("refuses a natural-key collision even when the deterministic ID is unoccupied", async () => {
    const empty = { findOne: async () => null };
    const collidingUsers = {
      findOne: async (filter: Record<string, unknown>) =>
        filter.email === "reserved@example.invalid" ? { _id: "existing-user" } : null,
    };
    await assert.rejects(
      seeder.checkNaturalKeyCollisions({
        users: collidingUsers,
        addresses: empty,
        products: empty,
        orders: empty,
        payments: empty,
        coupons: empty,
        redemptions: empty,
        reviews: empty,
        rows: { users: [{ _id: "new-user", email: "reserved@example.invalid" }] },
      } as never),
      /seed identity conflicts/,
    );
  });
});

describe("test-data seed command safeguards", () => {
  const productionTarget = {
    nodeEnv: "production",
    databaseName: "freshfly",
    configuredDatabaseName: "freshfly",
    mongoUri: "mongodb+srv://operator:secret@cluster.example.mongodb.net/freshfly",
  };

  it("defaults to read-only dry-run and rejects ambiguous or conflicting flags", () => {
    assert.deepEqual(safety.parseTestSeedOptions([]), {
      apply: false,
      confirmProductionTestData: false,
    });
    assert.deepEqual(safety.parseTestSeedOptions(["--dry-run"]), {
      apply: false,
      confirmProductionTestData: false,
    });
    assert.equal(safety.parseTestSeedOptions(["--apply", "--dry-run"]), null);
    assert.equal(safety.parseTestSeedOptions(["--mystery"]), null);
    assert.equal(safety.parseTestSeedOptions(["--confirm-production-test-data"]), null);
    assert.equal(safety.parseTestSeedOptions(["--apply", "--apply"]), null);
    assert.equal(safety.parseTestSeedOptions(["--apply", "--confirm-target=a", "--confirm-target=b"]), null);
  });

  it("requires apply, explicit production confirmation, and exact target binding", () => {
    const dryRun = safety.parseTestSeedOptions([])!;
    assert.doesNotThrow(() => safety.assertTestSeedTarget(dryRun, productionTarget));
    const options = safety.parseTestSeedOptions([
      "--apply",
      "--confirm-production-test-data",
      "--confirm-target=freshfly@cluster.example.mongodb.net",
    ])!;
    assert.doesNotThrow(() => safety.assertTestSeedTarget(options, productionTarget));
    assert.throws(
      () => safety.assertTestSeedTarget({ ...options, confirmProductionTestData: false }, productionTarget),
      /requires --confirm-production-test-data/,
    );
    assert.throws(
      () => safety.assertTestSeedTarget({ ...options, confirmTarget: "freshfly@other.mongodb.net" }, productionTarget),
      /unsafe or unconfirmed seed target/,
    );
  });

  it("fails closed for production with an unrecognized database/host and outside dev/test apply environments", () => {
    const options = safety.parseTestSeedOptions([
      "--apply",
      "--confirm-production-test-data",
      "--confirm-target=freshfly@localhost:27017",
    ])!;
    assert.throws(
      () => safety.assertTestSeedTarget(options, { ...productionTarget, mongoUri: "mongodb://localhost:27017/freshfly" }),
      /production test-data target is not recognized/,
    );
    const devApply = safety.parseTestSeedOptions([
      "--apply",
      "--confirm-target=freshfly_test@localhost:27017",
    ])!;
    assert.doesNotThrow(() =>
      safety.assertTestSeedTarget(devApply, {
        nodeEnv: "test",
        databaseName: "freshfly_test",
        configuredDatabaseName: "freshfly_test",
        mongoUri: "mongodb://localhost:27017/freshfly_test",
      }),
    );
  });
});

describe("test-data classification defaults", () => {
  it("treats missing markers as genuine and only explicit true as test data", () => {
    assert.equal(isolation.isTestDataRecord({}), false);
    assert.equal(isolation.isTestDataRecord({ isTestData: false }), false);
    assert.equal(isolation.isTestDataRecord({ isTestData: true }), true);
    assert.deepEqual(isolation.GENUINE_DATA_FILTER, { isTestData: { $ne: true } });
  });
});
