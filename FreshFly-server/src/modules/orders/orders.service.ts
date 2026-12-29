import { Types, type ClientSession } from "mongoose";
import { ApiError } from "../../common/api-error.js";
import { assertAdminActor, recordAdminAction } from "../../common/admin-security.js";
import { connectMongoose } from "../../config/db.js";
import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";
import { getCartModel } from "../cart/cart.model.js";
import { resolveLines, eligibleSubtotal, mergeGuestCart } from "../cart/cart.service.js";
import {
  getOwnAddressSnapshot,
  toAddressSnapshot,
  type AddressSnapshot,
} from "../users/addresses.service.js";
import { redeemCouponInSession, releaseCouponRedemptionInSession, normalizeCode } from "../coupons/coupons.service.js";
import { getProductModel } from "../products/products.model.js";
import { matchCoverage } from "../delivery/delivery.service.js";
import { getDeliverySettings } from "../delivery/delivery-config.service.js";
import { getCounterModel, getOrderModel, type OrderDoc } from "./orders.model.js";
import { getPaymentModel } from "../payments/payments.model.js";
import { SSL_COMMERZ_MIN_AMOUNT_POISHA } from "../../integrations/sslcommerz/client.js";
import {
  canCustomerCancel,
  canTransitionOrder,
  type DeliveryMethod,
  type OrderStatus,
  type PaymentMethod,
} from "./state-machine.js";
import type { CheckoutInput } from "./orders.validator.js";

/**
 * Orders service (Phase 4).
 *
 * Checkout runs in ONE MongoDB transaction: idempotency check → cart load →
 * server-side price/availability resolution → coupon redemption → stock
 * reserve (SSL) or reserve+commit (COD acceptance) → order snapshot → cart
 * clear. Any failure aborts everything — no partial orders, no leaked stock,
 * no consumed coupons (transaction rollback is test-covered).
 *
 * Stock lifecycle (business §2), guarded by `stockState` so every transition
 * is exactly-once:
 *   reserved --(verified SSLCommerz success)--> committed (stockQty -= qty, reservedQty -= qty)
 *   reserved --(cancel/expiry)--> released (reservedQty -= qty)
 *   COD placement commits immediately (order-acceptance flow, business §2);
 *   COD cancellation restocks (stockQty += qty) and marks released.
 */

export interface OrderItemDto {
  productId: string;
  storeId: string;
  name: string;
  slug: string;
  unit: string;
  image: string | null;
  pricePoisha: number;
  quantity: number;
  lineSubtotalPoisha: number;
}

export interface OrderDto {
  id: string;
  publicOrderNo: string;
  items: OrderItemDto[];
  totals: {
    subtotalPoisha: number;
    discountPoisha: number;
    deliveryFeePoisha: number | null;
    totalPoisha: number;
  };
  currency: string;
  address: AddressSnapshot;
  deliveryMethod: DeliveryMethod;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  paymentStatus: string;
  couponCode: string | null;
  fulfilmentGroups: Array<{ storeId: string; status: string; productIds: string[] }>;
  paymentExpiresAt: Date | null;
  placedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

type OrderLean = OrderDoc & { _id: unknown };

export function toOrderDto(doc: OrderLean): OrderDto {
  return {
    id: String(doc._id),
    publicOrderNo: doc.publicOrderNo,
    items: (doc.items ?? []).map((i) => ({
      productId: String(i.productId),
      storeId: String(i.storeId),
      name: i.name,
      slug: i.slug,
      unit: i.unit,
      image: i.image ?? null,
      pricePoisha: i.pricePoisha,
      quantity: i.quantity,
      lineSubtotalPoisha: i.lineSubtotalPoisha,
    })),
    totals: {
      subtotalPoisha: doc.totals.subtotalPoisha,
      discountPoisha: doc.totals.discountPoisha,
      deliveryFeePoisha: doc.totals.deliveryFeePoisha ?? null,
      totalPoisha: doc.totals.totalPoisha,
    },
    currency: doc.currency ?? "BDT",
    address: toAddressSnapshot(doc.address as unknown as AddressSnapshot),
    deliveryMethod: doc.deliveryMethod,
    paymentMethod: doc.paymentMethod,
    status: doc.status,
    paymentStatus: doc.paymentStatus,
    couponCode: doc.couponCode ?? null,
    fulfilmentGroups: (doc.fulfilmentGroups ?? []).map((g) => ({
      storeId: String(g.storeId),
      status: g.status,
      productIds: (g.productIds ?? []).map(String),
    })),
    paymentExpiresAt: doc.paymentExpiresAt ?? null,
    placedAt: doc.placedAt,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

/** Atomic conditional stock move — fails (0 modified) instead of overselling. */
async function moveStock(
  session: ClientSession,
  productId: string,
  quantity: number,
  mode: "reserve" | "commitCod" | "commitReserved" | "releaseReserved" | "restock",
): Promise<boolean> {
  const Product = await getProductModel();
  const qty = Math.floor(quantity);
  let filter: Record<string, unknown>;
  let update: Record<string, unknown>;
  switch (mode) {
    case "reserve":
      filter = { _id: productId, status: "active", $expr: { $gte: [{ $subtract: ["$stockQty", "$reservedQty"] }, qty] } };
      update = { $inc: { reservedQty: qty } };
      break;
    case "commitCod":
      filter = { _id: productId, status: "active", $expr: { $gte: [{ $subtract: ["$stockQty", "$reservedQty"] }, qty] } };
      update = { $inc: { stockQty: -qty } };
      break;
    case "commitReserved":
      filter = { _id: productId, $expr: { $gte: ["$reservedQty", qty] } };
      update = { $inc: { stockQty: -qty, reservedQty: -qty } };
      break;
    case "releaseReserved":
      filter = { _id: productId, $expr: { $gte: ["$reservedQty", qty] } };
      update = { $inc: { reservedQty: -qty } };
      break;
    case "restock":
      filter = { _id: productId };
      update = { $inc: { stockQty: qty } };
      break;
  }
  const res = await Product.updateOne(filter, update, { session });
  return res.modifiedCount === 1;
}

/** Commit reserved stock after verified online payment; runs in caller's transaction. */
export async function commitReservedStockInSession(
  session: ClientSession,
  items: Array<{ productId: string; quantity: number }>,
): Promise<void> {
  for (const item of items) {
    const ok = await moveStock(session, item.productId, item.quantity, "commitReserved");
    if (!ok) throw ApiError.conflict("Stock reservation no longer valid");
  }
}

/**
 * Release/restock an order's stock inside `session` and flip its `stockState`.
 * Caller must hold the order row lock via its own guarded status transition.
 */
async function releaseOrderStockInSession(
  session: ClientSession,
  order: OrderLean,
): Promise<void> {
  const items = (order.items ?? []).map((i) => ({ productId: String(i.productId), quantity: i.quantity }));
  if (order.stockState === "reserved") {
    for (const item of items) {
      const ok = await moveStock(session, item.productId, item.quantity, "releaseReserved");
      if (!ok) throw ApiError.conflict("Stock reservation no longer valid");
    }
  } else if (order.stockState === "committed") {
    for (const item of items) {
      await moveStock(session, item.productId, item.quantity, "restock");
    }
  }
}

async function nextPublicOrderNo(session: ClientSession): Promise<string> {
  const Counter = await getCounterModel();
  const doc = await Counter.findOneAndUpdate(
    { name: "order" },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after", session },
  ).lean();
  return `#FF-${String(doc!.seq).padStart(6, "0")}`;
}

export interface CreateOrderResult {
  order: OrderDto;
  duplicate: boolean;
}

export async function createOrder(userId: string, input: CheckoutInput): Promise<CreateOrderResult> {
  const connection = await connectMongoose();
  const users = connection.db!.collection("user");
  const testUser = /^[a-f\d]{24}$/i.test(userId)
    ? (await users.findOne(
        { _id: new Types.ObjectId(userId), isTestData: true },
        { projection: { _id: 1 } },
      )) ??
      (await users.findOne(
        { _id: userId, isTestData: true } as never,
        { projection: { _id: 1 } },
      ))
    : await users.findOne({ _id: userId, isTestData: true } as never, { projection: { _id: 1 } });
  if (testUser) throw ApiError.forbidden("Internal test customer accounts cannot place public orders");
  const Order = await getOrderModel();
  const existing = await Order.findOne({ userId, idempotencyKey: input.idempotencyKey, isTestData: { $ne: true } }).lean();
  if (existing) return { order: toOrderDto(existing as OrderLean), duplicate: true };



  const conn = await connectMongoose();
  const session = await conn.startSession();
  try {
    let created: OrderLean | null = null;
    let duplicate = false;
    await session.withTransaction(async () => {
      // Idempotency re-check inside the transaction (concurrent duplicate submit).
       const dup = await Order.findOne({ userId, idempotencyKey: input.idempotencyKey, isTestData: { $ne: true } }).session(session).lean();
      if (dup) {
        created = dup as OrderLean;
        duplicate = true;
        return;
      }

      const Cart = await getCartModel();
      const cart = await Cart.findOne({ userId }).session(session).lean();
      if (!cart || (cart.items ?? []).length === 0) {
        throw ApiError.validation("Cart is empty");
      }
      // Address resolved inside the transaction: ownership is checked and the
      // snapshot taken atomically with the rest of the placement.
      const address = input.address ?? (await getOwnAddressSnapshot(userId, input.addressId!, session));
      const deliverySettings = await getDeliverySettings();
      if (deliverySettings.coverageAreas.length > 0) {
        const probe = [address.area, address.city].filter(Boolean).join(" ");
        if (!matchCoverage(probe, deliverySettings.coverageAreas).covered) {
          throw ApiError.validation("Delivery is not available for this address");
        }
      }

      const { lines, couponDoc } = await resolveLines(cart as never, session);
      const unpurchasable = lines.filter((l) => !l.purchasable);
      if (unpurchasable.length > 0) {
        throw ApiError.conflict("Cart contains unavailable items", {
          items: unpurchasable.map((l) => ({ productId: l.productId, reason: l.unavailableReason ?? "unavailable" })),
        });
      }
      const subtotalPoisha = lines.reduce((s, l) => s + Math.floor(l.pricePoisha) * Math.floor(l.quantity), 0);
      if (subtotalPoisha <= 0) throw ApiError.validation("Cart is empty");

      const couponCode = input.couponCode ? normalizeCode(input.couponCode) : cart.couponCode ? normalizeCode(cart.couponCode) : null;
      const eligible = eligibleSubtotal(lines, couponDoc as never);
      const orderId = new Types.ObjectId();

      let discountPoisha = 0;
      let redemptionId: string | null = null;
      if (couponCode) {
        const redeemed = await redeemCouponInSession(
          { code: couponCode, userId, orderId: String(orderId), subtotalPoisha, eligibleSubtotalPoisha: eligible },
          session,
        );
        discountPoisha = redeemed.discountPoisha;
        redemptionId = redeemed.redemptionId;
      }

      const deliveryFeePoisha =
        input.deliveryMethod === "standard"
          ? deliverySettings.standardFeePoisha
          : deliverySettings.expressFeePoisha;
      const totalPoisha = subtotalPoisha - discountPoisha + (deliveryFeePoisha ?? 0);
      const isSsl = input.paymentMethod === "sslcommerz";
      if (
        !Number.isSafeInteger(totalPoisha) ||
        totalPoisha < 0 ||
        (isSsl && totalPoisha < SSL_COMMERZ_MIN_AMOUNT_POISHA)
      ) {
        throw ApiError.validation(
          isSsl
            ? "SSLCommerz orders must meet the gateway minimum payable amount"
            : "Order total is invalid",
        );
      }

      // Reserve (SSL) or reserve+commit (COD acceptance) — atomic per line.
      for (const line of lines) {
        const ok = await moveStock(session, line.productId, line.quantity, isSsl ? "reserve" : "commitCod");
        if (!ok) throw ApiError.conflict("Insufficient stock", { productId: line.productId, availableQty: line.availableQty });
      }

      const byStore = new Map<string, string[]>();
      for (const line of lines) {
        const arr = byStore.get(line.storeId) ?? [];
        arr.push(line.productId);
        byStore.set(line.storeId, arr);
      }
      const initialStatus: OrderStatus = isSsl ? "pending_payment" : "confirmed";
      const publicOrderNo = await nextPublicOrderNo(session);

      const [doc] = await Order.create(
        [
          {
            _id: orderId,
            publicOrderNo,
            userId,
            idempotencyKey: input.idempotencyKey,
            items: lines.map((l) => ({
              productId: l.productId,
              storeId: l.storeId,
              name: l.name,
              slug: l.slug,
              unit: l.unit,
              image: l.image,
              pricePoisha: Math.floor(l.pricePoisha),
              quantity: Math.floor(l.quantity),
              lineSubtotalPoisha: Math.floor(l.pricePoisha) * Math.floor(l.quantity),
            })),
            totals: { subtotalPoisha, discountPoisha, deliveryFeePoisha, totalPoisha },
            currency: "BDT",
            address,
            billingAddress: address,
            deliveryMethod: input.deliveryMethod,
            paymentMethod: input.paymentMethod,
            status: initialStatus,
            paymentStatus: "unpaid",
            stockState: isSsl ? "reserved" : "committed",
            couponCode,
            couponRedemptionId: redemptionId,
            fulfilmentGroups: [...byStore.entries()].map(([storeId, productIds]) => ({
              storeId,
              status: initialStatus,
              productIds,
            })),
            paymentExpiresAt: isSsl
              ? new Date(Date.now() + env.ORDER_PAYMENT_EXPIRY_MINUTES * 60_000)
              : null,
          },
        ],
        { session },
      );
      created = doc!.toObject() as OrderLean;

      await Cart.updateOne({ userId }, { $set: { items: [], couponCode: null } }, { session });
    });
    return { order: toOrderDto(created!), duplicate };
  } catch (err) {
    // Transient transaction contention under concurrent checkout: the whole
    // transaction aborted (nothing written) — surface as a retryable conflict.
    if (isTransientTransactionError(err)) {
      throw ApiError.conflict("Stock is being claimed by another checkout; please retry");
    }
    // Unique-index race on (userId, idempotencyKey): a concurrent duplicate
    // committed first — return that order instead of erroring.
    const code = (err as { code?: number })?.code;
    if (code === 11000) {
      const existing = await Order.findOne({ userId, idempotencyKey: input.idempotencyKey, isTestData: { $ne: true } }).lean();
      if (existing) return { order: toOrderDto(existing as OrderLean), duplicate: true };
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

/** Load an order by internal id or public number, scoped to its owner (404 otherwise). */
export async function getOwnOrder(userId: string, idOrPublicNo: string): Promise<OrderDto> {
  const Order = await getOrderModel();
  const filter: Record<string, unknown> = Types.ObjectId.isValid(idOrPublicNo) && /^[a-f\d]{24}$/i.test(idOrPublicNo)
    ? { _id: idOrPublicNo }
    : { publicOrderNo: idOrPublicNo };
  const doc = await Order.findOne({ ...filter, userId, isTestData: { $ne: true } }).lean();
  if (!doc) throw ApiError.notFound("Order not found");
  return toOrderDto(doc as OrderLean);
}

export async function listOwnOrders(
  userId: string,
  opts: { status?: OrderStatus; page: number; limit: number },
): Promise<{ items: OrderDto[]; total: number }> {
  const Order = await getOrderModel();
  const filter: Record<string, unknown> = { userId, isTestData: { $ne: true } };
  if (opts.status) filter.status = opts.status;
  const skip = (opts.page - 1) * opts.limit;
  const [docs, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(opts.limit).lean(),
    Order.countDocuments(filter),
  ]);
  return { items: docs.map((d) => toOrderDto(d as OrderLean)), total };
}

/**
 * Cancel an unpaid order owned by the customer: release stock + coupon,
 * guarded status transition (concurrent cancel/IPN races settle exactly once).
 */
export async function cancelOwnOrder(userId: string, idOrPublicNo: string): Promise<OrderDto> {
  assertValidOrderIdOrPublic(idOrPublicNo);
  const Order = await getOrderModel();
  const conn = await connectMongoose();
  const session = await conn.startSession();
  try {
    let result: OrderLean | null = null;
    await session.withTransaction(async () => {
      const filter: Record<string, unknown> = idFilter(idOrPublicNo);
      const order = await Order.findOne({ ...filter, userId, isTestData: { $ne: true } }).session(session).lean();
      if (!order) throw ApiError.notFound("Order not found");
      const lean = order as OrderLean;
      if (!canTransitionOrder(lean.status, "cancelled") || !canCustomerCancel(lean)) {
        throw ApiError.conflict("Order can no longer be cancelled");
      }
      await releaseOrderStockInSession(session, lean);
      if (lean.couponRedemptionId) {
        await releaseCouponRedemptionInSession(String(lean._id), session);
      }
      if (lean.activePaymentAttemptId) {
        await (await getPaymentModel()).updateOne(
          { _id: lean.activePaymentAttemptId, status: "initiated" },
          {
            $set: {
              status: "cancelled",
              gatewayStatus: "ORDER_CANCELLED",
              failureReason: "Order cancelled by customer",
              lastNotificationType: "order_cancelled",
              lastCallbackAt: new Date(),
            },
          },
          { session },
        );
      }
      const updated = await Order.findOneAndUpdate(
        { _id: lean._id, status: lean.status, isTestData: { $ne: true } },
        { $set: { status: "cancelled", stockState: "released", activePaymentAttemptId: null } },
        { returnDocument: "after", session },
      ).lean();
      if (!updated) throw ApiError.conflict("Order can no longer be cancelled");
      result = updated as OrderLean;
    });
    return toOrderDto(result!);
  } catch (err) {
    if (isTransientTransactionError(err)) {
      throw ApiError.conflict("Order is being modified concurrently; please retry");
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

/**
 * Admin status oversight is deliberately constrained:
 * - paymentStatus/ledger are never editable here;
 * - SSLCommerz settlement requires server-side provider verification;
 * - paid orders cannot be cancelled without a verified refund flow;
 * - cancellation currently supports unpaid COD only;
 * - fulfilment advances one canonical state at a time and only when all
 *   store groups are aligned, avoiding cross-store roll-up inconsistencies.
 */
export async function adminTransitionOrder(
  actorId: string,
  idOrPublicNo: string,
  nextStatus: OrderStatus,
): Promise<OrderDto> {
  await assertAdminActor(actorId);
  assertValidOrderIdOrPublic(idOrPublicNo);
  const Order = await getOrderModel();
  const conn = await connectMongoose();
  const session = await conn.startSession();
  try {
    let result: OrderLean | null = null;
    await session.withTransaction(async () => {
      const current = (await Order.findOne({ ...idFilter(idOrPublicNo), isTestData: { $ne: true } }).session(session).lean()) as OrderLean | null;
      if (!current) throw ApiError.notFound("Order not found");
      if (current.status === nextStatus) {
        result = current;
        return;
      }
      if (!canTransitionOrder(current.status, nextStatus)) {
        throw ApiError.conflict(`Order status cannot move from ${current.status} to ${nextStatus}`);
      }

      const groupStatuses = (current.fulfilmentGroups ?? []).map((group) => group.status);
      if (groupStatuses.length === 0 || groupStatuses.some((status) => status !== current.status)) {
        throw ApiError.conflict("Order has store-specific fulfilment in progress; use the assigned store workflows");
      }

      if (nextStatus === "cancelled") {
        if (
          current.paymentMethod !== "cod" ||
          current.paymentStatus === "paid" ||
          current.status !== "confirmed"
        ) {
          throw ApiError.conflict("Only unpaid, unfulfilled COD orders can be cancelled from admin oversight");
        }
        await releaseOrderStockInSession(session, current);
        if (current.couponRedemptionId) {
          await releaseCouponRedemptionInSession(String(current._id), session);
        }
      } else {
        if (current.paymentMethod === "sslcommerz" && current.paymentStatus !== "paid") {
          throw ApiError.conflict("Online payment must be verified by SSLCommerz before fulfilment");
        }
        if (!groupStatuses.every((status) => canTransitionOrder(status as OrderStatus, nextStatus))) {
          throw ApiError.conflict("Store fulfilment groups cannot make this transition");
        }
      }

      const updated = (await Order.findOneAndUpdate(
        {
          _id: current._id,
          isTestData: { $ne: true },
          status: current.status,
          fulfilmentGroups: {
            $not: { $elemMatch: { status: { $ne: current.status } } },
          },
        },
        {
          $set: {
            status: nextStatus,
            ...(nextStatus === "cancelled" ? { stockState: "released" } : {}),
            "fulfilmentGroups.$[].status": nextStatus,
          },
        },
        { returnDocument: "after", session },
      ).lean()) as OrderLean | null;
      if (!updated) throw ApiError.conflict("Order changed concurrently; please retry");
      await recordAdminAction(
        actorId,
        {
          action: "order.status_changed",
          targetType: "order",
          targetId: String(current._id),
          details: { statusFrom: current.status, statusTo: nextStatus },
        },
        session,
      );
      result = updated;
    });
    if (!result) throw ApiError.internal("Order update did not complete");
    return toOrderDto(result);
  } catch (err) {
    if (isTransientTransactionError(err)) {
      throw ApiError.conflict("Order is being modified concurrently; please retry");
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

/** MongoDB transient transaction errors (write conflicts under contention). */
export function isTransientTransactionError(err: unknown): boolean {
  const e = err as { code?: number; errorLabels?: string[]; name?: string };
  if (Array.isArray(e?.errorLabels) && e.errorLabels.includes("TransientTransactionError")) return true;
  return e?.code === 112 || e?.code === 251;
}

function idFilter(idOrPublicNo: string): Record<string, unknown> {
  return Types.ObjectId.isValid(idOrPublicNo) && /^[a-f\d]{24}$/i.test(idOrPublicNo)
    ? { _id: idOrPublicNo }
    : { publicOrderNo: idOrPublicNo };
}

function assertValidOrderIdOrPublic(idOrPublicNo: string): void {
  if (!idOrPublicNo || idOrPublicNo.length > 64) throw ApiError.validation("Invalid order id");
}

/**
 * Lazy payment-expiry (no cron on Vercel): an unpaid SSL order past its window
 * is cancelled with stock/coupon release. Called from payment initiation.
 * Returns true when the order was expired by this call.
 */
export async function expireOrderIfDue(orderId: string): Promise<boolean> {
  const Order = await getOrderModel();
  const conn = await connectMongoose();
  const session = await conn.startSession();
  try {
    let expired = false;
    await session.withTransaction(async () => {
      const order = await Order.findOne({ _id: orderId, isTestData: { $ne: true } }).session(session).lean();
      if (!order) return;
      const lean = order as OrderLean;
      if (
        lean.paymentMethod !== "sslcommerz" ||
        lean.status !== "pending_payment" ||
        lean.paymentStatus !== "unpaid" ||
        !lean.paymentExpiresAt ||
        lean.paymentExpiresAt.getTime() > Date.now()
      ) {
        return;
      }
      await releaseOrderStockInSession(session, lean);
      if (lean.couponRedemptionId) {
        await releaseCouponRedemptionInSession(String(lean._id), session);
      }
      if (lean.activePaymentAttemptId) {
        await (await getPaymentModel()).updateOne(
          { _id: lean.activePaymentAttemptId, status: "initiated" },
          {
            $set: {
              status: "expired",
              gatewayStatus: "ORDER_EXPIRED",
              failureReason: "Order payment window expired",
              lastNotificationType: "order_expired",
              lastCallbackAt: new Date(),
            },
          },
          { session },
        );
      }
      const updated = await Order.updateOne(
        { _id: lean._id, status: "pending_payment" },
        { $set: { status: "cancelled", stockState: "released", activePaymentAttemptId: null } },
        { session },
      );
      expired = updated.modifiedCount === 1;
      if (expired) logger.info("order payment window expired; cancelled", { orderId: String(lean._id) });
    });
    return expired;
  } finally {
    await session.endSession();
  }
}

const ACTIVE_ORDER_STATUSES: OrderStatus[] = ["pending_payment", "confirmed", "processing", "out_for_delivery"];

/** Customer order counters for the account overview (own orders only). */
export async function countOwnOrders(userId: string): Promise<{ total: number; active: number }> {
  const Order = await getOrderModel();
  const [total, active] = await Promise.all([
    Order.countDocuments({ userId, isTestData: { $ne: true } }),
    Order.countDocuments({ userId, status: { $in: ACTIVE_ORDER_STATUSES }, isTestData: { $ne: true } }),
  ]);
  return { total, active };
}

/**
 * Reorder: copy a past order's lines into the CART at CURRENT prices and stock.
 * Nothing is placed and no historical price is reused — the cart re-resolves
 * every line, and the shared cap/conflict rules (`mergeGuestCart`) report
 * unavailable or capped lines instead of silently dropping them. Any order
 * status is reorderable (ownership is the only gate).
 */
export async function reorderOwn(
  userId: string,
  idOrPublicNo: string,
): Promise<{ sourceOrderNo: string; cart: Awaited<ReturnType<typeof mergeGuestCart>>["cart"]; conflicts: Awaited<ReturnType<typeof mergeGuestCart>>["conflicts"] }> {
  const order = await getOwnOrder(userId, idOrPublicNo);
  const { cart, conflicts } = await mergeGuestCart(
    userId,
    order.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
  );
  return { sourceOrderNo: order.publicOrderNo, cart, conflicts };
}

export { idFilter };
