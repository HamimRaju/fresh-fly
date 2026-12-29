import { ObjectId } from "mongodb";
import { Types } from "mongoose";
import { ApiError } from "../../common/api-error.js";
import { assertAdminActor, recordAdminAction } from "../../common/admin-security.js";
import { escapeRegExp } from "../../common/model-registry.js";
import { connectMongoose } from "../../config/db.js";
import { normalizeRole, type Role } from "../../common/roles.js";
import { getAdminAuditModel } from "./admin.model.js";
import { getOrderModel } from "../orders/orders.model.js";
import { getPaymentModel } from "../payments/payments.model.js";
import { getCustomerAddressModel } from "../users/addresses.model.js";
import { getReviewModel } from "../reviews/reviews.model.js";
import { getCouponRedemptionModel } from "../coupons/coupons.model.js";
import { getTestDataSeedRunModel } from "../testing-data/testing-data.model.js";
import { TEST_DATA_BATCH_ID } from "../testing-data/isolation.js";
import { getStoreModel } from "../stores/stores.model.js";
import { getProductModel } from "../products/products.model.js";
import { getCategoryModel } from "../categories/categories.model.js";
import { getCouponModel } from "../coupons/coupons.model.js";
import { adminTransitionOrder, toOrderDto } from "../orders/orders.service.js";
import { adminDeleteReview, listAdminReviews } from "../reviews/reviews.service.js";
import { BUSINESS_TIMEZONE, reportUtcRange } from "../store-manager/reporting.logic.js";
import type { AdminUserUpdateInput } from "./admin.validator.js";
import {
  getDeliverySettings,
  updateDeliverySettings,
  type DeliverySettings,
} from "../delivery/delivery-config.service.js";

type UserRecord = Record<string, unknown> & { _id: ObjectId | string };

function userIdCandidates(id: string): Array<ObjectId | string> {
  const result: Array<ObjectId | string> = [];
  if (/^[a-f\d]{24}$/i.test(id)) result.push(new ObjectId(id));
  result.push(id);
  return result;
}

function userDto(user: UserRecord) {
  return {
    id: String(user._id),
    email: typeof user.email === "string" ? user.email : "",
    name: typeof user.name === "string" ? user.name : "",
    phone: typeof user.phone === "string" ? user.phone : null,
    image: typeof user.image === "string" ? user.image : null,
    emailVerified: user.emailVerified === true,
    role: normalizeRole(user.role),
    storeId: typeof user.storeId === "string" ? user.storeId : null,
    status: user.status === undefined || user.status === null || user.status === "active" ? "active" : "suspended",
    createdAt: user.createdAt instanceof Date ? user.createdAt : null,
    updatedAt: user.updatedAt instanceof Date ? user.updatedAt : null,
  };
}

export async function listUsers(
  query: { q?: string; role?: Role; status?: "active" | "suspended"; page: number; limit: number },
  actorId: string,
) {
  await assertAdminActor(actorId);
  const User = (await connectMongoose()).collection<UserRecord>("user");
  const clauses: Record<string, unknown>[] = [{ isTestData: { $ne: true } }];
  if (query.q) {
    const rx = new RegExp(escapeRegExp(query.q), "i");
    clauses.push({ $or: [{ name: rx }, { email: rx }] });
  }
  if (query.role) clauses.push({ role: query.role });
  if (query.status === "suspended") clauses.push({ status: "suspended" });
  if (query.status === "active") {
    clauses.push({ $or: [{ status: "active" }, { status: { $exists: false } }] });
  }
  const filter: Record<string, unknown> = { $and: clauses };
  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    User.find(filter, { projection: { password: 0, passwordHash: 0, sessions: 0, accounts: 0 } })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .toArray(),
    User.countDocuments(filter),
  ]);
  return { items: docs.map(userDto), total };
}

export async function getUser(userId: string, actorId: string) {
  await assertAdminActor(actorId);
  const User = (await connectMongoose()).collection<UserRecord>("user");
  let user: UserRecord | null = null;
  for (const _id of userIdCandidates(userId)) {
    user = await User.findOne(
      { _id, isTestData: { $ne: true } },
      { projection: { password: 0, passwordHash: 0, sessions: 0, accounts: 0 } },
    );
    if (user) break;
  }
  if (!user) throw ApiError.notFound("User not found");
  return userDto(user);
}

/**
 * Role/status update is transactional with session revocation and its audit
 * row. A singleton guard serializes last-admin checks across concurrent writes.
 */
export async function updateUser(
  targetId: string,
  actorId: string,
  input: AdminUserUpdateInput,
) {
  await assertAdminActor(actorId);
  if (!/^[a-f\d]{24}$/i.test(targetId)) throw ApiError.validation("Invalid user id");
  if (targetId === actorId) throw ApiError.conflict("Admins cannot change their own role or status");

  const conn = await connectMongoose();
  const session = await conn.startSession();
  let result: ReturnType<typeof userDto> | null = null;
  try {
    await session.withTransaction(async () => {
      const users = conn.collection<UserRecord>("user");
      const guard = conn.collection("admin_guard");
      await guard.updateOne(
        { _id: "active-admin-count" } as never,
        { $inc: { revision: 1 } },
        { upsert: true, session },
      );
      const objectId = new ObjectId(targetId);
      const current = await users.findOne(
        { _id: objectId, isTestData: { $ne: true } },
        { session },
      );
      if (!current) throw ApiError.notFound("User not found");
      const oldRole = normalizeRole(current.role);
      const oldStatus =
        current.status === undefined || current.status === null || current.status === "active"
          ? "active"
          : "suspended";
      const nextRole = input.role ?? oldRole;
      const nextStatus = input.status ?? oldStatus;

      if (oldRole === "admin" && (nextRole !== "admin" || nextStatus === "suspended")) {
        const remainingAdmins = await users.countDocuments(
          {
            role: "admin",
            _id: { $ne: objectId },
            isTestData: { $ne: true },
            $or: [{ status: "active" }, { status: { $exists: false } }, { status: null }],
          },
          { session },
        );
        if (remainingAdmins === 0) throw ApiError.conflict("The last active admin cannot be demoted or suspended");
      }

      const $set: Record<string, unknown> = { role: nextRole, status: nextStatus, updatedAt: new Date() };
      if (nextRole !== "store_manager") $set.storeId = null;
      const filter: Record<string, unknown> = { _id: objectId, isTestData: { $ne: true } };
      if (current.updatedAt instanceof Date) filter.updatedAt = current.updatedAt;
      const updated = await users.findOneAndUpdate(
        filter,
        { $set },
        { returnDocument: "after", includeResultMetadata: false, session },
      );
      if (!updated) throw ApiError.conflict("User changed concurrently; please retry");

      if (nextRole !== "store_manager") {
        const Store = await getStoreModel();
        await Store.updateMany(
          { managerId: objectId },
          { $set: { managerId: null } },
          { session },
        );
      }
      if (nextStatus === "suspended" && oldStatus !== "suspended") {
        const ids = userIdCandidates(targetId);
        await conn.collection("session").deleteMany({ userId: { $in: ids } } as never, { session });
      }
      await recordAdminAction(
        actorId,
        {
          action: "user.access_updated",
          targetType: "user",
          targetId,
          details: {
            roleFrom: oldRole,
            roleTo: nextRole,
            statusFrom: oldStatus,
            statusTo: nextStatus,
          },
        },
        session,
      );
      result = userDto(updated as UserRecord);
    });
    if (!result) throw ApiError.internal("User update did not complete");
    return result;
  } finally {
    await session.endSession();
  }
}

async function recognizedRevenuePipeline(match: Record<string, unknown>) {
  const Payment = await getPaymentModel();
  return [
    { $match: { ...match, isTestData: { $ne: true } } },
    {
      $lookup: {
        from: Payment.collection.name,
        let: { orderId: "$_id" },
        pipeline: [
          {
            $match: {
              $expr: { $eq: ["$orderId", "$$orderId"] },
              isTestData: { $ne: true },
            },
          },
        ],
        as: "paymentAttempts",
      },
    },
    {
      $set: {
        paidAttemptCount: {
          $size: {
            $filter: {
              input: "$paymentAttempts",
              as: "attempt",
              cond: {
                $and: [
                  { $eq: ["$$attempt.status", "paid"] },
                  { $ne: ["$$attempt.riskHold", true] },
                  { $ne: ["$$attempt.isTestData", true] },
                ],
              },
            },
          },
        },
        refundAttemptCount: {
          $size: {
            $filter: {
              input: "$paymentAttempts",
              as: "attempt",
              cond: {
                $and: [
                  { $in: ["$$attempt.status", ["refund_pending", "refunded"]] },
                  { $ne: ["$$attempt.isTestData", true] },
                ],
              },
            },
          },
        },
      },
    },
    {
      $set: {
        recognizedRevenuePoisha: {
          $cond: [
            {
              $or: [
                {
                  $and: [
                    { $eq: ["$paymentMethod", "sslcommerz"] },
                    { $eq: ["$paymentStatus", "paid"] },
                    { $ne: ["$status", "cancelled"] },
                    { $gt: ["$paidAttemptCount", 0] },
                    { $eq: ["$refundAttemptCount", 0] },
                  ],
                },
                {
                  $and: [
                    { $eq: ["$paymentMethod", "cod"] },
                    { $eq: ["$status", "delivered"] },
                    { $eq: ["$paymentStatus", "paid"] },
                    { $eq: ["$refundAttemptCount", 0] },
                  ],
                },
              ],
            },
            { $ifNull: ["$genuineTotalPoisha", "$totals.totalPoisha"] },
            0,
          ],
        },
      },
    },
  ];
}

async function recognizedRevenue(match: Record<string, unknown> = {}) {
  const Order = await getOrderModel();
  const pipeline = await recognizedRevenuePipeline(match);
  const [row] = await Order.aggregate([
    ...pipeline,
    { $group: { _id: null, revenuePoisha: { $sum: "$recognizedRevenuePoisha" } } },
  ]);
  return row?.revenuePoisha ?? 0;
}

export async function getDashboard(actorId: string) {
  await assertAdminActor(actorId);
  const User = (await connectMongoose()).collection("user");
  const [Store, Product, Category, Coupon, Order, Payment, revenuePoisha] = await Promise.all([
    getStoreModel(),
    getProductModel(),
    getCategoryModel(),
    getCouponModel(),
    getOrderModel(),
    getPaymentModel(),
    recognizedRevenue(),
  ]);
  const [users, suspendedUsers, stores, pendingStores, products, draftProducts, categories, coupons, orders, pendingOrders, riskHolds] =
    await Promise.all([
      User.countDocuments({ isTestData: { $ne: true } }),
      User.countDocuments({ status: "suspended", isTestData: { $ne: true } }),
      Store.countDocuments({}),
      Store.countDocuments({ status: "pending" }),
      Product.countDocuments({ isTestData: { $ne: true } }),
      Product.countDocuments({ status: "draft", isTestData: { $ne: true } }),
      Category.countDocuments({}),
      Coupon.countDocuments({ isActive: true, isTestData: { $ne: true } }),
      Order.countDocuments({ isTestData: { $ne: true } }),
      Order.countDocuments({ status: "pending_payment", isTestData: { $ne: true } }),
      Payment.countDocuments({ riskHold: true, status: "initiated", isTestData: { $ne: true } }),
    ]);
  return {
    users: { total: users, active: users - suspendedUsers, suspended: suspendedUsers },
    stores: { total: stores, pending: pendingStores },
    products: { total: products, draft: draftProducts },
    categories: { total: categories },
    activeCoupons: coupons,
    orders: { total: orders, pendingPayment: pendingOrders },
    revenuePoisha,
    currency: "BDT",
    pendingTasks: {
      storesAwaitingReview: pendingStores,
      productsAwaitingModeration: draftProducts,
      ordersAwaitingPayment: pendingOrders,
      paymentsOnRiskHold: riskHolds,
    },
  };
}

function statusCounts(rows: Array<{ _id: unknown; count: number }>): Record<string, number> {
  return Object.fromEntries(rows.map((row) => [String(row._id ?? "unknown"), row.count]));
}

/**
 * Internal, admin-only summary. This intentionally returns counts and status
 * buckets only—no synthetic names, addresses, emails, comments, or record IDs.
 */
export async function getTestingDataSummary(actorId: string) {
  await assertAdminActor(actorId);
  const User = (await connectMongoose()).collection("user");
  const [Order, Payment, Product, Coupon, Review, Address, Redemption, SeedRun] = await Promise.all([
    getOrderModel(),
    getPaymentModel(),
    getProductModel(),
    getCouponModel(),
    getReviewModel(),
    getCustomerAddressModel(),
    getCouponRedemptionModel(),
    getTestDataSeedRunModel(),
  ]);
  const batch = { isTestData: true, seedBatchId: TEST_DATA_BATCH_ID };
  const [customers, addresses, orders, orderRows, payments, paymentRows, products, productRows, coupons, reviews, redemptions, lastRun] =
    await Promise.all([
      User.countDocuments(batch),
      Address.countDocuments(batch),
      Order.countDocuments(batch),
      Order.aggregate([
        { $match: batch },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Payment.countDocuments(batch),
      Payment.aggregate([
        { $match: batch },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Product.countDocuments(batch),
      Product.aggregate([
        { $match: batch },
        { $group: { _id: "$testFixtureType", count: { $sum: 1 } } },
      ]),
      Coupon.find(batch).select("isActive endsAt usageLimit usedCount minSubtotalPoisha").lean(),
      Review.countDocuments(batch),
      Redemption.countDocuments(batch),
      SeedRun.findOne({ batchId: TEST_DATA_BATCH_ID, isTestData: true }).sort({ createdAt: -1 }).lean(),
    ]);
  const now = new Date();
  return {
    batchId: TEST_DATA_BATCH_ID,
    label: "Internal test data — excluded from public and genuine business metrics",
    customers,
    addresses,
    products: { total: products, byScenario: statusCounts(productRows) },
    orders: { total: orders, byStatus: statusCounts(orderRows) },
    payments: { total: payments, byStatus: statusCounts(paymentRows) },
    coupons: {
      total: coupons.length,
      active: coupons.filter((coupon) => coupon.isActive && (!coupon.endsAt || coupon.endsAt > now)).length,
      expired: coupons.filter((coupon) => coupon.endsAt && coupon.endsAt <= now).length,
      usageLimitReached: coupons.filter(
        (coupon) => coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit,
      ).length,
      minimumOrder: coupons.filter((coupon) => coupon.minSubtotalPoisha != null).length,
    },
    couponRedemptions: redemptions,
    reviews,
    delivery: {
      supported: false,
      total: 0,
      limitation: "The current backend has no persisted delivery/rider model or tracking-event service.",
    },
    lastSeedExecution: lastRun
      ? {
          at: lastRun.createdAt,
          inserted: lastRun.inserted,
          skipped: lastRun.skipped,
          updated: lastRun.updated,
        }
      : null,
  };
}

export async function getAdminDeliverySettings(actorId: string): Promise<DeliverySettings> {
  await assertAdminActor(actorId);
  return getDeliverySettings();
}

export async function setAdminDeliverySettings(
  actorId: string,
  input: Partial<DeliverySettings>,
): Promise<DeliverySettings> {
  return updateDeliverySettings(actorId, input);
}

function orderIdFilter(id: string) {
  if (/^[a-f\d]{24}$/i.test(id)) return { _id: new Types.ObjectId(id) };
  return { publicOrderNo: id };
}

function paymentDto(payment: Record<string, unknown>) {
  return {
    id: String(payment._id),
    orderId: String(payment.orderId),
    publicOrderNo: payment.publicOrderNo,
    userId: String(payment.userId),
    tranId: payment.tranId,
    amountPoisha: payment.amountPoisha,
    currency: payment.currency,
    status: payment.status,
    riskHold: payment.riskHold === true,
    gatewayStatus: payment.gatewayStatus ?? null,
    initiatedAt: payment.initiatedAt ?? null,
    confirmedAt: payment.confirmedAt ?? null,
    createdAt: payment.createdAt,
    updatedAt: payment.updatedAt,
  };
}

export async function listOrders(
  query: {
    q?: string;
    status?: string;
    paymentStatus?: string;
    paymentMethod?: string;
    from?: string;
    to?: string;
    page: number;
    limit: number;
  },
  actorId: string,
) {
  await assertAdminActor(actorId);
  const Order = await getOrderModel();
  const filter: Record<string, unknown> = { isTestData: { $ne: true } };
  if (query.status) filter.status = query.status;
  if (query.paymentStatus) filter.paymentStatus = query.paymentStatus;
  if (query.paymentMethod) filter.paymentMethod = query.paymentMethod;
  if (query.from && query.to) {
    const range = reportUtcRange(query.from, query.to);
    if (range.toExclusive.getTime() - range.from.getTime() > 366 * 86_400_000) {
      throw ApiError.validation("Date range cannot exceed 366 days");
    }
    filter.createdAt = { $gte: range.from, $lt: range.toExclusive };
  }
  if (query.q) filter.publicOrderNo = new RegExp(escapeRegExp(query.q), "i");
  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(query.limit).lean(),
    Order.countDocuments(filter),
  ]);
  return {
    items: docs.map((doc) => {
      const dto = toOrderDto(doc as never);
      return {
        ...dto,
        userId: String(doc.userId),
        itemCount: (doc.items ?? []).filter((item) => item.isTestData !== true).reduce((count, item) => count + item.quantity, 0),
      };
    }),
    total,
  };
}

export async function getOrder(id: string, actorId: string) {
  await assertAdminActor(actorId);
  const Order = await getOrderModel();
  const order = await Order.findOne({ ...orderIdFilter(id), isTestData: { $ne: true } }).lean();
  if (!order) throw ApiError.notFound("Order not found");
  const Payment = await getPaymentModel();
  const payments = await Payment.find({ orderId: order._id, isTestData: { $ne: true } }).sort({ createdAt: -1 }).lean();
  return {
    ...toOrderDto(order as never),
    userId: String(order.userId),
    payments: payments.map((payment) => paymentDto(payment as unknown as Record<string, unknown>)),
  };
}

export async function transitionOrder(id: string, status: Parameters<typeof adminTransitionOrder>[2], actorId: string) {
  await assertAdminActor(actorId);
  return adminTransitionOrder(actorId, id, status);
}

export async function listPayments(
  query: { q?: string; status?: string; from?: string; to?: string; page: number; limit: number },
  actorId: string,
) {
  await assertAdminActor(actorId);
  const Payment = await getPaymentModel();
  const filter: Record<string, unknown> = { isTestData: { $ne: true } };
  if (query.status) filter.status = query.status;
  if (query.q) {
    const rx = new RegExp(escapeRegExp(query.q), "i");
    filter.$or = [{ publicOrderNo: rx }, { tranId: rx }];
  }
  if (query.from && query.to) {
    const range = reportUtcRange(query.from, query.to);
    if (range.toExclusive.getTime() - range.from.getTime() > 366 * 86_400_000) {
      throw ApiError.validation("Date range cannot exceed 366 days");
    }
    filter.createdAt = { $gte: range.from, $lt: range.toExclusive };
  }
  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    Payment.find(filter).sort({ createdAt: -1 }).skip(skip).limit(query.limit).lean(),
    Payment.countDocuments(filter),
  ]);
  return { items: docs.map((doc) => paymentDto(doc as unknown as Record<string, unknown>)), total };
}

function boundedRange(from: string, to: string) {
  const range = reportUtcRange(from, to);
  if (range.toExclusive.getTime() - range.from.getTime() > 366 * 86_400_000) {
    throw ApiError.validation("Date range cannot exceed 366 days");
  }
  return range;
}

export async function getReport(
  kind: "sales" | "revenue" | "orders" | "users" | "stores" | "products",
  from: string,
  to: string,
  actorId: string,
) {
  await assertAdminActor(actorId);
  const range = boundedRange(from, to);
  const bounds = { $gte: range.from, $lt: range.toExclusive };
  if (kind === "sales" || kind === "revenue") {
    const Order = await getOrderModel();
    const pipeline = await recognizedRevenuePipeline({ createdAt: bounds });
    const rows = await Order.aggregate([
      ...pipeline,
      {
        $group: {
          _id: {
            $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: BUSINESS_TIMEZONE },
          },
          orderCount: { $sum: 1 },
          grossOrderValuePoisha: {
            $sum: { $ifNull: ["$genuineSubtotalPoisha", "$totals.subtotalPoisha"] },
          },
          recognizedRevenuePoisha: { $sum: "$recognizedRevenuePoisha" },
        },
      },
      { $sort: { _id: 1 } },
    ]);
    return { kind, from, to, timezone: BUSINESS_TIMEZONE, rows };
  }

  const model =
    kind === "orders"
      ? await getOrderModel()
      : kind === "users"
        ? null
        : kind === "stores"
          ? await getStoreModel()
          : await getProductModel();
  const collection = kind === "users" ? (await connectMongoose()).collection("user") : model!.collection;
  const statusField = kind === "orders" ? "status" : kind === "users" ? "role" : "status";
  const rows = await collection
    .aggregate([
      { $match: { createdAt: bounds, isTestData: { $ne: true } } },
      {
        $group: {
          _id: {
            date: {
              $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: BUSINESS_TIMEZONE },
            },
            state: `$${statusField}`,
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { "_id.date": 1, "_id.state": 1 } },
    ])
    .toArray();
  return { kind, from, to, timezone: BUSINESS_TIMEZONE, rows };
}

export async function listAuditLogs(
  query: {
    actorId?: string;
    action?: string;
    targetType?: string;
    targetId?: string;
    from?: string;
    to?: string;
    page: number;
    limit: number;
  },
  actorId: string,
) {
  await assertAdminActor(actorId);
  const Audit = await getAdminAuditModel();
  const filter: Record<string, unknown> = {};
  if (query.actorId) filter.actorId = new Types.ObjectId(query.actorId);
  if (query.action) filter.action = query.action;
  if (query.targetType) filter.targetType = query.targetType;
  if (query.targetId) filter.targetId = query.targetId;
  if (query.from && query.to) {
    const range = boundedRange(query.from, query.to);
    filter.createdAt = { $gte: range.from, $lt: range.toExclusive };
  }
  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    Audit.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(query.limit).lean(),
    Audit.countDocuments(filter),
  ]);
  return { items: docs, total };
}

export { adminDeleteReview, listAdminReviews };
