import { Types, type PipelineStage } from "mongoose";
import { ApiError } from "../../common/api-error.js";
import { escapeRegExp } from "../../common/model-registry.js";
import { connectMongoose } from "../../config/db.js";
import { getProductModel } from "../products/products.model.js";
import { LOW_STOCK_THRESHOLD_QTY } from "../inventory/inventory.service.js";
import { getOrderModel, type OrderDoc } from "../orders/orders.model.js";
import { canTransitionOrder, ORDER_STATUSES, type OrderStatus } from "../orders/state-machine.js";
import { getPaymentModel } from "../payments/payments.model.js";
import type { StoreOrderListQuery, StoreReportQuery, StoreTransactionsQuery } from "./store-manager.validator.js";
import { BUSINESS_TIMEZONE, dhakaDateRange, dhakaDateString, reportUtcRange } from "./reporting.logic.js";

type OrderLean = OrderDoc & { _id: unknown };
type StatusCountRow = { _id: string; count: number };
type FinancialSummaryRow = {
  orderCount: number;
  grossOrderValuePoisha: number;
  recognizedRevenuePoisha: number;
  cancelledOrderCount: number;
  pendingPaymentOrderCount: number;
  refundedOrderCount: number;
  failedPaymentAttemptCount: number;
};

function requireAssignedStore(storeId: string | null): Types.ObjectId {
  if (!storeId) throw ApiError.forbidden("No store assigned to this manager");
  if (!/^[a-f\d]{24}$/i.test(storeId)) throw ApiError.forbidden("No valid store is assigned to this manager");
  return new Types.ObjectId(storeId);
}

function statusCounts(rows: StatusCountRow[]): Record<OrderStatus, number> {
  const counts = Object.fromEntries(ORDER_STATUSES.map((status) => [status, 0])) as Record<OrderStatus, number>;
  for (const row of rows) {
    if (ORDER_STATUSES.includes(row._id as OrderStatus)) counts[row._id as OrderStatus] = row.count;
  }
  return counts;
}

function effectiveStoreStatusStage(storeId: Types.ObjectId): PipelineStage[] {
  return [
    { $set: { storeGroups: { $filter: { input: "$fulfilmentGroups", as: "group", cond: { $eq: ["$$group.storeId", storeId] } } } } },
    { $unwind: "$storeGroups" },
    { $set: { managerStatus: { $cond: [{ $eq: ["$status", "cancelled"] }, "cancelled", "$storeGroups.status"] } } },
  ];
}

async function financialPipeline(
  storeId: Types.ObjectId,
  range?: { from: Date; toExclusive: Date },
): Promise<PipelineStage[]> {
  const match: Record<string, unknown> = { "fulfilmentGroups.storeId": storeId, isTestData: { $ne: true } };
  if (range) match.createdAt = { $gte: range.from, $lt: range.toExclusive };
  const Payment = await getPaymentModel();
  return [
    { $match: match },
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
        storeItems: {
          $filter: {
            input: "$items",
            as: "item",
            cond: {
              $and: [
                { $eq: ["$$item.storeId", storeId] },
                { $ne: ["$$item.isTestData", true] },
              ],
            },
          },
        },
        paidAttemptCount: {
          $size: {
            $filter: {
              input: "$paymentAttempts",
              as: "payment",
              cond: {
                $and: [
                  { $eq: ["$$payment.status", "paid"] },
                  { $ne: ["$$payment.riskHold", true] },
                  { $ne: ["$$payment.isTestData", true] },
                ],
              },
            },
          },
        },
        refundAttemptCount: {
          $size: {
            $filter: {
              input: "$paymentAttempts",
              as: "payment",
              cond: {
                $and: [
                  { $in: ["$$payment.status", ["refund_pending", "refunded"]] },
                  { $ne: ["$$payment.isTestData", true] },
                ],
              },
            },
          },
        },
        failedPaymentAttemptCount: {
          $size: {
            $filter: {
              input: "$paymentAttempts",
              as: "payment",
              cond: {
                $and: [
                  { $in: ["$$payment.status", ["failed", "cancelled", "expired"]] },
                  { $ne: ["$$payment.isTestData", true] },
                ],
              },
            },
          },
        },
      },
    },
    {
      $set: {
        storeGrossPoisha: { $sum: "$storeItems.lineSubtotalPoisha" },
        recognizedOrder: {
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
        allocatedDiscountPoisha: {
          $cond: [
            {
              $gt: [
                { $ifNull: ["$genuineSubtotalPoisha", "$totals.subtotalPoisha"] },
                0,
              ],
            },
            {
              $floor: {
                $add: [
                  {
                    $divide: [
                      { $multiply: ["$totals.discountPoisha", { $sum: "$storeItems.lineSubtotalPoisha" }] },
                      { $ifNull: ["$genuineSubtotalPoisha", "$totals.subtotalPoisha"] },
                    ],
                  },
                  0.5,
                ],
              },
            },
            0,
          ],
        },
      },
    },
    {
      $set: {
        recognizedRevenuePoisha: {
          $cond: [
            "$recognizedOrder",
            { $max: [0, { $subtract: ["$storeGrossPoisha", "$allocatedDiscountPoisha"] }] },
            0,
          ],
        },
      },
    },
  ];
}

async function getOrderStatusCounts(
  storeId: Types.ObjectId,
  range?: { from: Date; toExclusive: Date },
): Promise<Record<OrderStatus, number>> {
  const Order = await getOrderModel();
  const match: Record<string, unknown> = { "fulfilmentGroups.storeId": storeId, isTestData: { $ne: true } };
  if (range) match.createdAt = { $gte: range.from, $lt: range.toExclusive };
  const rows = await Order.aggregate<StatusCountRow>([
    { $match: match },
    ...effectiveStoreStatusStage(storeId),
    { $group: { _id: "$managerStatus", count: { $sum: 1 } } },
  ]);
  return statusCounts(rows);
}

async function getFinancialSummary(
  storeId: Types.ObjectId,
  range: { from: Date; toExclusive: Date },
): Promise<FinancialSummaryRow> {
  const Order = await getOrderModel();
  const rows = await Order.aggregate<FinancialSummaryRow>([
    ...(await financialPipeline(storeId, range)),
    {
      $group: {
        _id: null,
        orderCount: { $sum: 1 },
        grossOrderValuePoisha: { $sum: "$storeGrossPoisha" },
        recognizedRevenuePoisha: { $sum: "$recognizedRevenuePoisha" },
        cancelledOrderCount: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] } },
        pendingPaymentOrderCount: { $sum: { $cond: [{ $eq: ["$status", "pending_payment"] }, 1, 0] } },
        refundedOrderCount: { $sum: { $cond: [{ $gt: ["$refundAttemptCount", 0] }, 1, 0] } },
        failedPaymentAttemptCount: { $sum: "$failedPaymentAttemptCount" },
      },
    },
  ]);
  return rows[0] ?? {
    orderCount: 0,
    grossOrderValuePoisha: 0,
    recognizedRevenuePoisha: 0,
    cancelledOrderCount: 0,
    pendingPaymentOrderCount: 0,
    refundedOrderCount: 0,
    failedPaymentAttemptCount: 0,
  };
}

export async function getStoreDashboard(storeId: string | null, now = new Date()) {
  const scopedStoreId = requireAssignedStore(storeId);
  const Product = await getProductModel();
  const date = dhakaDateString(now);
  const range = dhakaDateRange(date);
  const productFilter = { storeId: scopedStoreId, isTestData: { $ne: true } };
  const lowStockFilter = {
    ...productFilter,
    status: "active",
    $expr: {
      $lte: [{ $subtract: ["$stockQty", "$reservedQty"] }, LOW_STOCK_THRESHOLD_QTY],
    },
  };
  const [totalProducts, activeProducts, draftProducts, archivedProducts, lowStockProducts, ordersByStatus, today, todayStatusCounts] =
    await Promise.all([
      Product.countDocuments(productFilter),
      Product.countDocuments({ ...productFilter, status: "active" }),
      Product.countDocuments({ ...productFilter, status: "draft" }),
      Product.countDocuments({ ...productFilter, status: "archived" }),
      Product.countDocuments(lowStockFilter as never),
      getOrderStatusCounts(scopedStoreId),
      getFinancialSummary(scopedStoreId, range),
      getOrderStatusCounts(scopedStoreId, range),
    ]);

  return {
    storeId: String(scopedStoreId),
    businessTimezone: BUSINESS_TIMEZONE,
    products: {
      total: totalProducts,
      active: activeProducts,
      inactive: draftProducts + archivedProducts,
      draft: draftProducts,
      archived: archivedProducts,
      lowStock: lowStockProducts,
      lowStockThresholdQty: LOW_STOCK_THRESHOLD_QTY,
    },
    ordersByFulfilmentStatus: ordersByStatus,
    today: {
      date,
      timezone: BUSINESS_TIMEZONE,
      orderCount: today.orderCount,
      ordersByFulfilmentStatus: todayStatusCounts,
      grossOrderValuePoisha: today.grossOrderValuePoisha,
      recognizedRevenuePoisha: today.recognizedRevenuePoisha,
      currency: "BDT",
    },
  };
}

export interface StoreOrderDto {
  id: string;
  publicOrderNo: string;
  placedAt: Date;
  createdAt: Date;
  deliveryMethod: string;
  paymentMethod: string;
  paymentStatus: string;
  fulfilment: {
    storeId: string;
    status: OrderStatus;
    items: Array<{
      productId: string;
      name: string;
      slug: string;
      unit: string;
      image: string | null;
      pricePoisha: number;
      quantity: number;
      lineSubtotalPoisha: number;
    }>;
    grossOrderValuePoisha: number;
  };
  deliveryAddress: {
    name: string;
    phone: string;
    street: string;
    apartment: string | null;
    area: string | null;
    city: string;
    postalCode: string | null;
    notes: string | null;
  };
}

function toStoreOrderDto(doc: OrderLean, storeId: Types.ObjectId): StoreOrderDto {
  const items = (doc.items ?? []).filter((item) => String(item.storeId) === String(storeId));
  const group = (doc.fulfilmentGroups ?? []).find((item) => String(item.storeId) === String(storeId));
  if (!group || items.length === 0) throw ApiError.notFound("Order not found");
  return {
    id: String(doc._id),
    publicOrderNo: doc.publicOrderNo,
    placedAt: doc.placedAt,
    createdAt: doc.createdAt,
    deliveryMethod: doc.deliveryMethod,
    paymentMethod: doc.paymentMethod,
    paymentStatus: doc.paymentStatus,
    fulfilment: {
      storeId: String(storeId),
      status: doc.status === "cancelled" ? "cancelled" : group.status,
      items: items.map((item) => ({
        productId: String(item.productId),
        name: item.name,
        slug: item.slug,
        unit: item.unit,
        image: item.image ?? null,
        pricePoisha: item.pricePoisha,
        quantity: item.quantity,
        lineSubtotalPoisha: item.lineSubtotalPoisha,
      })),
      grossOrderValuePoisha: items.reduce((sum, item) => sum + item.lineSubtotalPoisha, 0),
    },
    deliveryAddress: {
      name: doc.address.name,
      phone: doc.address.phone,
      street: doc.address.street,
      apartment: doc.address.apartment ?? null,
      area: doc.address.area ?? null,
      city: doc.address.city,
      postalCode: doc.address.postalCode ?? null,
      notes: doc.address.notes ?? null,
    },
  };
}

function orderIdFilter(idOrPublicNo: string): Record<string, unknown> {
  return /^[a-f\d]{24}$/i.test(idOrPublicNo)
    ? { _id: new Types.ObjectId(idOrPublicNo) }
    : { publicOrderNo: idOrPublicNo };
}

export async function listStoreOrders(storeId: string | null, query: StoreOrderListQuery) {
  const scopedStoreId = requireAssignedStore(storeId);
  const Order = await getOrderModel();
  const filter: Record<string, unknown> = {
    "fulfilmentGroups.storeId": scopedStoreId,
    isTestData: { $ne: true },
  };
  if (query.status === "cancelled") {
    filter.$or = [
      { status: "cancelled" },
      { fulfilmentGroups: { $elemMatch: { storeId: scopedStoreId, status: "cancelled" } } },
    ];
  } else if (query.status) {
    filter.fulfilmentGroups = { $elemMatch: { storeId: scopedStoreId, status: query.status } };
  }
  if (query.q) filter.publicOrderNo = new RegExp(escapeRegExp(query.q), "i");
  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(query.limit).lean(),
    Order.countDocuments(filter),
  ]);
  return {
    items: (docs as unknown as OrderLean[]).map((doc) => toStoreOrderDto(doc, scopedStoreId)),
    total,
  };
}

export async function getStoreOrder(storeId: string | null, idOrPublicNo: string): Promise<StoreOrderDto> {
  const scopedStoreId = requireAssignedStore(storeId);
  const Order = await getOrderModel();
  const doc = (await Order.findOne({
    ...orderIdFilter(idOrPublicNo),
    "fulfilmentGroups.storeId": scopedStoreId,
    isTestData: { $ne: true },
  }).lean()) as OrderLean | null;
  if (!doc) throw ApiError.notFound("Order not found");
  return toStoreOrderDto(doc, scopedStoreId);
}

function rolledUpOrderStatus(statuses: OrderStatus[]): OrderStatus {
  const rank: Record<OrderStatus, number> = {
    pending_payment: 0,
    confirmed: 1,
    processing: 2,
    out_for_delivery: 3,
    delivered: 4,
    cancelled: -1,
  };
  const active = statuses.filter((status) => status !== "cancelled");
  if (active.length === 0) return "cancelled";
  return active.reduce((lowest, status) => (rank[status] < rank[lowest] ? status : lowest), active[0]!);
}

export async function transitionStoreFulfilment(
  storeId: string | null,
  idOrPublicNo: string,
  nextStatus: Extract<OrderStatus, "processing" | "out_for_delivery" | "delivered">,
): Promise<StoreOrderDto> {
  const scopedStoreId = requireAssignedStore(storeId);
  const Order = await getOrderModel();
  const conn = await connectMongoose();
  const session = await conn.startSession();
  let result: OrderLean | null = null;
  try {
    await session.withTransaction(async () => {
      const current = (await Order.findOne({
        ...orderIdFilter(idOrPublicNo),
        fulfilmentGroups: { $elemMatch: { storeId: scopedStoreId } },
        isTestData: { $ne: true },
      })
        .session(session)
        .lean()) as OrderLean | null;
      if (!current) throw ApiError.notFound("Order not found");
      if (current.status === "cancelled") throw ApiError.conflict("Cancelled orders cannot be fulfilled");
      if (current.paymentMethod === "sslcommerz" && current.paymentStatus !== "paid") {
        throw ApiError.conflict("Online payment must be verified before fulfilment");
      }

      const group = current.fulfilmentGroups.find((item) => String(item.storeId) === String(scopedStoreId));
      if (!group) throw ApiError.notFound("Order not found");
      if (group.status === nextStatus) {
        result = current;
        return;
      }
      if (!canTransitionOrder(group.status as OrderStatus, nextStatus)) {
        throw ApiError.conflict("Invalid fulfilment status transition");
      }

      const nextGroupStatuses = current.fulfilmentGroups.map((item) =>
        String(item.storeId) === String(scopedStoreId) ? nextStatus : (item.status as OrderStatus),
      );
      const nextOrderStatus = rolledUpOrderStatus(nextGroupStatuses);
      if (nextOrderStatus !== current.status && !canTransitionOrder(current.status, nextOrderStatus)) {
        throw ApiError.conflict("Order status cannot make this transition");
      }

      const updated = (await Order.findOneAndUpdate(
        {
          _id: current._id,
          isTestData: { $ne: true },
          status: current.status,
          fulfilmentGroups: { $elemMatch: { storeId: scopedStoreId, status: group.status } },
        },
        {
          $set: {
            status: nextOrderStatus,
            "fulfilmentGroups.$[storeGroup].status": nextStatus,
          },
        },
        {
          new: true,
          session,
          arrayFilters: [{ "storeGroup.storeId": scopedStoreId, "storeGroup.status": group.status }],
        },
      ).lean()) as OrderLean | null;
      if (!updated) throw ApiError.conflict("Order was updated concurrently; please retry");
      result = updated;
    });
    if (!result) throw ApiError.internal("Order transition did not complete");
    return toStoreOrderDto(result, scopedStoreId);
  } catch (err) {
    const error = err as { code?: number; errorLabels?: string[] };
    if (error?.code === 112 || error?.code === 251 || error?.errorLabels?.includes("TransientTransactionError")) {
      throw ApiError.conflict("Order is being updated concurrently; please retry");
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

async function getInventorySummary(storeId: Types.ObjectId) {
  const Product = await getProductModel();
  const rows = await Product.aggregate<{
    totalProducts: number;
    activeProducts: number;
    totalAvailableQty: number;
    lowStockProducts: number;
  }>([
    { $match: { storeId, isTestData: { $ne: true } } },
    {
      $group: {
        _id: null,
        totalProducts: { $sum: 1 },
        activeProducts: { $sum: { $cond: [{ $eq: ["$status", "active"] }, 1, 0] } },
        totalAvailableQty: { $sum: { $max: [0, { $subtract: ["$stockQty", "$reservedQty"] }] } },
        lowStockProducts: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ["$status", "active"] },
                  { $lte: [{ $subtract: ["$stockQty", "$reservedQty"] }, LOW_STOCK_THRESHOLD_QTY] },
                ],
              },
              1,
              0,
            ],
          },
        },
      },
    },
  ]);
  return rows[0] ?? { totalProducts: 0, activeProducts: 0, totalAvailableQty: 0, lowStockProducts: 0 };
}

async function getProductPerformance(
  storeId: Types.ObjectId,
  range: { from: Date; toExclusive: Date },
) {
  const Order = await getOrderModel();
  const rows = await Order.aggregate<
    Array<{
      productId: string;
      name: string;
      unitsSold: number;
      grossOrderValuePoisha: number;
      recognizedRevenuePoisha: number;
    }>[number]
  >([
    ...(await financialPipeline(storeId, range)),
    { $match: { recognizedOrder: true } },
    { $unwind: "$storeItems" },
    {
      $set: {
        productAllocatedDiscount: {
          $cond: [
            {
              $gt: [
                { $ifNull: ["$genuineSubtotalPoisha", "$totals.subtotalPoisha"] },
                0,
              ],
            },
            {
              $floor: {
                $add: [
                  {
                    $divide: [
                      { $multiply: ["$totals.discountPoisha", "$storeItems.lineSubtotalPoisha"] },
                      { $ifNull: ["$genuineSubtotalPoisha", "$totals.subtotalPoisha"] },
                    ],
                  },
                  0.5,
                ],
              },
            },
            0,
          ],
        },
      },
    },
    {
      $group: {
        _id: "$storeItems.productId",
        name: { $first: "$storeItems.name" },
        unitsSold: { $sum: "$storeItems.quantity" },
        grossOrderValuePoisha: { $sum: "$storeItems.lineSubtotalPoisha" },
        recognizedRevenuePoisha: {
          $sum: {
            $max: [0, { $subtract: ["$storeItems.lineSubtotalPoisha", "$productAllocatedDiscount"] }],
          },
        },
      },
    },
    { $sort: { unitsSold: -1, name: 1 } },
    { $limit: 50 },
    {
      $project: {
        _id: 0,
        productId: { $toString: "$_id" },
        name: 1,
        unitsSold: 1,
        grossOrderValuePoisha: 1,
        recognizedRevenuePoisha: 1,
      },
    },
  ]);
  return rows;
}

export async function getStoreReport(storeId: string | null, query: StoreReportQuery) {
  const scopedStoreId = requireAssignedStore(storeId);
  const range = reportUtcRange(query.from, query.to);
  const [summary, ordersByFulfilmentStatus, inventory, productPerformance] = await Promise.all([
    getFinancialSummary(scopedStoreId, range),
    getOrderStatusCounts(scopedStoreId, range),
    getInventorySummary(scopedStoreId),
    getProductPerformance(scopedStoreId, range),
  ]);
  return {
    storeId: String(scopedStoreId),
    period: { from: query.from, to: query.to, timezone: BUSINESS_TIMEZONE },
    orders: {
      total: summary.orderCount,
      byFulfilmentStatus: ordersByFulfilmentStatus,
      cancelled: summary.cancelledOrderCount,
      pendingPayment: summary.pendingPaymentOrderCount,
      refundedOrRefundPending: summary.refundedOrderCount,
      failedPaymentAttempts: summary.failedPaymentAttemptCount,
    },
    sales: {
      // Pre-discount merchandise value includes pending/cancelled placements.
      grossOrderValuePoisha: summary.grossOrderValuePoisha,
      // Proportionally discounted merchandise from paid, non-refunded orders;
      // delivery fees are not attributed to stores.
      recognizedRevenuePoisha: summary.recognizedRevenuePoisha,
      currency: "BDT",
    },
    productPerformance,
    inventory: {
      ...inventory,
      lowStockThresholdQty: LOW_STOCK_THRESHOLD_QTY,
    },
  };
}

export async function listStoreTransactions(storeId: string | null, query: StoreTransactionsQuery) {
  const scopedStoreId = requireAssignedStore(storeId);
  const range = reportUtcRange(query.from, query.to);
  const Payment = await getPaymentModel();
  const Order = await getOrderModel();
  const page = (query.page - 1) * query.limit;
  const rows = await Payment.aggregate<{
    items: Array<{
      id: string;
      orderId: string;
      publicOrderNo: string;
      status: string;
      storeAmountPoisha: number;
      currency: string;
      createdAt: Date;
      confirmedAt: Date | null;
    }>;
    total: Array<{ value: number }>;
  }>([
    {
      $lookup: {
        from: Order.collection.name,
        localField: "orderId",
        foreignField: "_id",
        as: "order",
      },
    },
    { $unwind: "$order" },
    {
      $match: {
        "order.fulfilmentGroups.storeId": scopedStoreId,
        "order.isTestData": { $ne: true },
        isTestData: { $ne: true },
        createdAt: { $gte: range.from, $lt: range.toExclusive },
      },
    },
    {
      $set: {
        storeItems: {
          $filter: {
            input: "$order.items",
            as: "item",
            cond: {
              $and: [
                { $eq: ["$$item.storeId", scopedStoreId] },
                { $ne: ["$$item.isTestData", true] },
              ],
            },
          },
        },
      },
    },
    {
      $set: {
        storeGrossPoisha: { $sum: "$storeItems.lineSubtotalPoisha" },
        allocatedDiscountPoisha: {
          $cond: [
            {
              $gt: [
                { $ifNull: ["$order.genuineSubtotalPoisha", "$order.totals.subtotalPoisha"] },
                0,
              ],
            },
            {
              $floor: {
                $add: [
                  {
                    $divide: [
                      {
                        $multiply: [
                          "$order.totals.discountPoisha",
                          { $sum: "$storeItems.lineSubtotalPoisha" },
                        ],
                      },
                      { $ifNull: ["$order.genuineSubtotalPoisha", "$order.totals.subtotalPoisha"] },
                    ],
                  },
                  0.5,
                ],
              },
            },
            0,
          ],
        },
      },
    },
    {
      $set: {
        storeAmountPoisha: {
          $max: [0, { $subtract: ["$storeGrossPoisha", "$allocatedDiscountPoisha"] }],
        },
      },
    },
    {
      $facet: {
        items: [
          { $sort: { createdAt: -1, _id: -1 } },
          { $skip: page },
          { $limit: query.limit },
          {
            $project: {
              _id: 0,
              id: { $toString: "$_id" },
              orderId: { $toString: "$orderId" },
              publicOrderNo: "$order.publicOrderNo",
              status: 1,
              storeAmountPoisha: 1,
              currency: 1,
              createdAt: 1,
              confirmedAt: 1,
            },
          },
        ],
        total: [{ $count: "value" }],
      },
    },
  ]);
  return {
    items: rows[0]?.items ?? [],
    total: rows[0]?.total[0]?.value ?? 0,
  };
}

