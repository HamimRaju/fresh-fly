import { pathToFileURL } from "node:url";
import type { ClientSession, Connection } from "mongoose";
import { env } from "../config/env.js";
import { closeDatabase, connectMongoose } from "../config/db.js";
import { getCustomerAddressModel } from "../modules/users/addresses.model.js";
import { getProductModel } from "../modules/products/products.model.js";
import { getOrderModel } from "../modules/orders/orders.model.js";
import { getPaymentModel } from "../modules/payments/payments.model.js";
import { getCouponModel, getCouponRedemptionModel } from "../modules/coupons/coupons.model.js";
import { getReviewModel } from "../modules/reviews/reviews.model.js";
import { getTestDataSeedRunModel } from "../modules/testing-data/testing-data.model.js";
import { TEST_DATA_BATCH_ID } from "../modules/testing-data/isolation.js";
import { buildSeedFixtureBundle, seedCounts } from "../modules/testing-data/seed-factory.js";
import { classifySeedRows } from "../modules/testing-data/seed-planner.js";
import { assertTestSeedTarget, parseTestSeedOptions } from "./production-test-data-safety.js";

type SeedEntry = Record<string, unknown> & { _id: unknown };
type SeedRows = Record<string, SeedEntry[]>;

interface SeedExisting {
  _id: unknown;
  isTestData?: unknown;
  seedBatchId?: unknown;
}

export interface SeedCollection {
  find(filter: Record<string, unknown>): {
    project(projection: Record<string, 1>): { toArray(): Promise<SeedExisting[]> };
  };
  findOne(
    filter: Record<string, unknown>,
    options?: { projection?: Record<string, 1> },
  ): Promise<SeedExisting | null>;
  insertMany(docs: SeedEntry[], options: { session: ClientSession }): Promise<unknown>;
}

interface CollectionPlan {
  insert: SeedRows;
  inserted: Record<string, number>;
  skipped: Record<string, number>;
  updated: 0;
}

const COLLECTION_NAMES = [
  "users",
  "addresses",
  "products",
  "orders",
  "payments",
  "coupons",
  "redemptions",
  "reviews",
] as const;

export async function checkNaturalKeyCollisions(input: {
  users: SeedCollection;
  addresses: SeedCollection;
  products: SeedCollection;
  orders: SeedCollection;
  payments: SeedCollection;
  coupons: SeedCollection;
  redemptions: SeedCollection;
  reviews: SeedCollection;
  rows: SeedRows;
}): Promise<void> {
  const checks: Array<{ collection: SeedCollection; filter: Record<string, unknown> }> = [];
  for (const row of input.rows.users ?? []) {
    checks.push({ collection: input.users, filter: { email: row.email, _id: { $ne: row._id } } });
  }
  for (const row of input.rows.addresses ?? []) {
    checks.push({
      collection: input.addresses,
      filter: { userId: row.userId, isDefault: true, _id: { $ne: row._id } },
    });
  }
  for (const row of input.rows.products ?? []) {
    checks.push({ collection: input.products, filter: { slug: row.slug, _id: { $ne: row._id } } });
    if (row.sku) {
      checks.push({
        collection: input.products,
        filter: { storeId: row.storeId, sku: row.sku, _id: { $ne: row._id } },
      });
    }
  }
  for (const row of input.rows.orders ?? []) {
    checks.push({ collection: input.orders, filter: { publicOrderNo: row.publicOrderNo, _id: { $ne: row._id } } });
    checks.push({
      collection: input.orders,
      filter: { userId: row.userId, idempotencyKey: row.idempotencyKey, _id: { $ne: row._id } },
    });
  }
  for (const row of input.rows.payments ?? []) {
    checks.push({ collection: input.payments, filter: { tranId: row.tranId, _id: { $ne: row._id } } });
  }
  for (const row of input.rows.coupons ?? []) {
    checks.push({ collection: input.coupons, filter: { code: row.code, _id: { $ne: row._id } } });
  }
  for (const row of input.rows.redemptions ?? []) {
    checks.push({
      collection: input.redemptions,
      filter: { orderId: row.orderId, _id: { $ne: row._id } },
    });
  }
  for (const row of input.rows.reviews ?? []) {
    checks.push({
      collection: input.reviews,
      filter: { userId: row.userId, productId: row.productId, _id: { $ne: row._id } },
    });
  }
  for (const check of checks) {
    if (await check.collection.findOne(check.filter, { projection: { _id: 1 } })) {
      throw new Error("a seed identity conflicts with an existing record; no records were changed");
    }
  }
}

async function inspectSeedState(
    collections: Record<string, SeedCollection>,
  rows: SeedRows,
): Promise<CollectionPlan> {
  const insert: SeedRows = {};
  const inserted: Record<string, number> = {};
  const skipped: Record<string, number> = {};
  for (const name of COLLECTION_NAMES) {
    const docs = rows[name] ?? [];
    const collection = collections[name]!;
    const found = docs.length
      ? await collection
          .find({ _id: { $in: docs.map((doc) => doc._id) } })
          .project({ _id: 1, isTestData: 1, seedBatchId: 1 })
          .toArray()
      : [];
    const classified = classifySeedRows(docs, found, TEST_DATA_BATCH_ID);
    insert[name] = classified.insert;
    inserted[name] = classified.inserted;
    skipped[name] = classified.skipped;
  }
  await checkNaturalKeyCollisions({
    users: collections.users!,
    addresses: collections.addresses!,
    products: collections.products!,
    orders: collections.orders!,
    payments: collections.payments!,
    coupons: collections.coupons!,
    redemptions: collections.redemptions!,
    reviews: collections.reviews!,
    rows,
  });
  return { insert, inserted, skipped, updated: 0 };
}

function publicCounts(plan: CollectionPlan) {
  return {
    customers: plan.inserted.users,
    addresses: plan.inserted.addresses,
    products: plan.inserted.products,
    orders: plan.inserted.orders,
    payments: plan.inserted.payments,
    coupons: plan.inserted.coupons,
    couponRedemptions: plan.inserted.redemptions,
    reviews: plan.inserted.reviews,
  };
}

function summary(plan: CollectionPlan, applied = false) {
  return {
    batchId: TEST_DATA_BATCH_ID,
    seededTypes: seedCounts,
    ...(applied ? { inserted: publicCounts(plan) } : { wouldInsert: publicCounts(plan) }),
    skipped: {
      customers: plan.skipped.users,
      addresses: plan.skipped.addresses,
      products: plan.skipped.products,
      orders: plan.skipped.orders,
      payments: plan.skipped.payments,
      coupons: plan.skipped.coupons,
      couponRedemptions: plan.skipped.redemptions,
      reviews: plan.skipped.reviews,
    },
    updated: 0,
    deliveryRecords: 0,
    deliveryLimitation: "No persisted delivery/rider model exists in the current backend.",
  };
}

function buildRows(bundle: ReturnType<typeof buildSeedFixtureBundle>): SeedRows {
  const users = bundle.users.map(({ address: _address, ...user }) => user as SeedEntry);
  return {
    users,
    addresses: bundle.addresses as unknown as SeedEntry[],
    products: bundle.products as unknown as SeedEntry[],
    orders: bundle.orders as unknown as SeedEntry[],
    payments: bundle.payments as unknown as SeedEntry[],
    coupons: bundle.coupons as unknown as SeedEntry[],
    redemptions: bundle.redemptions as unknown as SeedEntry[],
    reviews: bundle.reviews as unknown as SeedEntry[],
  };
}

async function resolveCollections(connection: Connection) {
  const Address = await getCustomerAddressModel();
  const Product = await getProductModel();
  const Order = await getOrderModel();
  const Payment = await getPaymentModel();
  const Coupon = await getCouponModel();
  const Redemption = await getCouponRedemptionModel();
  const Review = await getReviewModel();
  const User = connection.db!.collection("user") as unknown as SeedCollection;
  return {
    User,
    Address,
    Product,
    Order,
    Payment,
    Coupon,
    Redemption,
    Review,
    SeedRun: await getTestDataSeedRunModel(),
    raw: {
      users: User,
      addresses: connection.db!.collection(Address.collection.name) as unknown as SeedCollection,
      products: connection.db!.collection(Product.collection.name) as unknown as SeedCollection,
      orders: connection.db!.collection(Order.collection.name) as unknown as SeedCollection,
      payments: connection.db!.collection(Payment.collection.name) as unknown as SeedCollection,
      coupons: connection.db!.collection(Coupon.collection.name) as unknown as SeedCollection,
      redemptions: connection.db!.collection(Redemption.collection.name) as unknown as SeedCollection,
      reviews: connection.db!.collection(Review.collection.name) as unknown as SeedCollection,
    } satisfies Record<string, SeedCollection>,
  };
}

async function insertMissing(
  models: Awaited<ReturnType<typeof resolveCollections>>,
  plan: CollectionPlan,
  session: ClientSession,
): Promise<void> {
  const rows = plan.insert;
  if (rows.users!.length) await models.User.insertMany(rows.users!, { session });
  if (rows.addresses!.length) await models.Address.insertMany(rows.addresses! as never[], { session });
  if (rows.products!.length) await models.Product.insertMany(rows.products! as never[], { session });
  if (rows.coupons!.length) await models.Coupon.insertMany(rows.coupons! as never[], { session });
  if (rows.orders!.length) await models.Order.insertMany(rows.orders! as never[], { session });
  if (rows.redemptions!.length) await models.Redemption.insertMany(rows.redemptions! as never[], { session });
  if (rows.payments!.length) await models.Payment.insertMany(rows.payments! as never[], { session });
  if (rows.reviews!.length) await models.Review.insertMany(rows.reviews! as never[], { session });
}

async function applySeed(
  connection: Connection,
  models: Awaited<ReturnType<typeof resolveCollections>>,
  plan: CollectionPlan,
): Promise<void> {
  const session = await connection.startSession();
  try {
    await session.withTransaction(async () => {
      await insertMissing(models, plan, session);
      await models.SeedRun.create(
        [
          {
            batchId: TEST_DATA_BATCH_ID,
            isTestData: true,
            seedBatchId: TEST_DATA_BATCH_ID,
            inserted: publicCounts(plan),
            skipped: {
              customers: plan.skipped.users,
              addresses: plan.skipped.addresses,
              products: plan.skipped.products,
              orders: plan.skipped.orders,
              payments: plan.skipped.payments,
              coupons: plan.skipped.coupons,
              couponRedemptions: plan.skipped.redemptions,
              reviews: plan.skipped.reviews,
            },
            updated: 0,
          },
        ],
        { session },
      );
    });
  } finally {
    await session.endSession();
  }
}

async function run(): Promise<void> {
  const options = parseTestSeedOptions(process.argv.slice(2));
  if (!options) {
    console.error(
      "usage: seed:production-test-data [--dry-run] | --apply --confirm-target=<database>@<mongodb-host> [--confirm-production-test-data]",
    );
    process.exitCode = 1;
    return;
  }
  try {
    assertTestSeedTarget(options, {
      nodeEnv: env.NODE_ENV,
      databaseName: env.MONGODB_DB_NAME,
      configuredDatabaseName: process.env.MONGODB_DB_NAME,
      mongoUri: env.MONGODB_URI,
    });
  } catch (error) {
    console.error(`production-test-data-seed: refused — ${error instanceof Error ? error.message : "unsafe target"}`);
    process.exitCode = 1;
    return;
  }

  let connected = false;
  try {
    // Keep even non-production dry-runs strictly read-only; model compilation
    // must not auto-create indexes as a side effect of planning.
    const connection = await connectMongoose({ autoIndex: false });
    connected = true;
    const models = await resolveCollections(connection);
    const candidates = await models.Product.find({
      status: "active",
      isTestData: { $ne: true },
    })
      .select("storeId categoryId")
      .limit(100)
      .lean();
    let source: (typeof candidates)[number] | undefined;
    for (const candidate of candidates) {
      const [store, category] = await Promise.all([
        connection.db!.collection("stores").findOne(
          { _id: candidate.storeId, status: "verified" },
          { projection: { _id: 1 } },
        ),
        connection.db!.collection("categories").findOne(
          { _id: candidate.categoryId, isActive: true },
          { projection: { _id: 1 } },
        ),
      ]);
      if (store && category) {
        source = candidate;
        break;
      }
    }
    if (!source) throw new Error("no genuine active product has verified store/category references");
    const bundle = buildSeedFixtureBundle({
      storeId: String(source.storeId),
      categoryId: String(source.categoryId),
    });
    const rows = buildRows(bundle);
    const plan = await inspectSeedState(models.raw, rows);
    if (!options.apply) {
      console.log(JSON.stringify({ mode: "dry-run", databaseContacted: true, ...summary(plan) }));
      return;
    }
    await applySeed(connection, models, plan);
    console.log(JSON.stringify({ mode: "applied", ...summary(plan, true) }));
  } catch {
    console.error("production-test-data-seed: failed; no record values, personal data, or connection details were logged");
    process.exitCode = 1;
  } finally {
    if (connected) await closeDatabase().catch(() => undefined);
  }
}

const isMain = process.argv[1] !== undefined && pathToFileURL(process.argv[1]).href === import.meta.url;
if (isMain) void run();
