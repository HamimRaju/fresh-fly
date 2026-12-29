import { Types } from "mongoose";
import { ApiError } from "../../common/api-error.js";
import { connectMongoose } from "../../config/db.js";
import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";
import {
  generateTranId,
  SSL_COMMERZ_MIN_AMOUNT_POISHA,
  takaStringToPoisha,
  type SslCommerzClient,
  type ValidationResult,
} from "../../integrations/sslcommerz/client.js";
import { getOrderModel } from "../orders/orders.model.js";
import {
  commitReservedStockInSession,
  expireOrderIfDue,
  isTransientTransactionError,
} from "../orders/orders.service.js";
import { mapIpnStatus } from "../orders/state-machine.js";
import { getPaymentModel, type PaymentDoc } from "./payments.model.js";

/**
 * Payments service (Phase 4) — SSLCommerz ledger + lifecycle.
 *
 * Authority model (business §6, security §7):
 * - Unverified browser returns change NOTHING; a successful return can settle
 *   only after the server-to-server validation API confirms the exact charge.
 * - IPN requires `verify_sign` plus server-to-server validation; both paths
 *   bind tran_id + amount (poisha-exact) + currency before state changes.
 * - Every transition is a guarded update inside a transaction together with
 *   the order status + stock commit — duplicate/concurrent IPNs settle
 *   exactly once; replays are no-ops.
 */

export interface CustomerSnapshot {
  name: string;
  email: string;
}

function checkoutVisibilityScope() {
  // Only test orders explicitly created by demo checkout may pass this gate.
  return { $or: [{ isTestData: { $ne: true } }, { demoCheckout: true }] };
}

function paymentVisibilityScope() {
  // Seeded placeholder attempts do not have demoCheckout=true and stay inert.
  return { $or: [{ isTestData: { $ne: true } }, { demoCheckout: true }] };
}

function scopedOrderData(order: { demoCheckout?: boolean }) {
  return order.demoCheckout === true ? { demoCheckout: true } : { isTestData: { $ne: true } };
}

function scopedPaymentData(payment: { demoCheckout?: boolean }) {
  return payment.demoCheckout === true ? { demoCheckout: true } : { isTestData: { $ne: true } };
}

function serverBase(): string {
  const raw = (env.SERVER_URL ?? env.BETTER_AUTH_URL).replace(/\/+$/, "");
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw ApiError.internal("Payment callback URL is not configured correctly");
  }
  if (
    (url.protocol !== "https:" && env.NODE_ENV === "production") ||
    url.pathname !== "/" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw ApiError.internal("Payment callback URL is not configured correctly");
  }
  return url.toString().replace(/\/+$/, "");
}

export function clientOrigin(): string {
  let url: URL;
  try {
    url = new URL(env.CLIENT_URL);
  } catch {
    throw ApiError.internal("Payment result origin is not configured correctly");
  }
  if (
    (url.protocol !== "https:" && env.NODE_ENV === "production") ||
    url.pathname !== "/" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw ApiError.internal("Payment result origin is not configured correctly");
  }
  return url.origin;
}

async function loadOwnOrder(userId: string, orderId: string) {
  if (!orderId || orderId.length > 64) throw ApiError.validation("Invalid orderId");
  const Order = await getOrderModel();
  const filter: Record<string, unknown> =
    Types.ObjectId.isValid(orderId) && /^[a-f\d]{24}$/i.test(orderId)
      ? { _id: orderId }
      : { publicOrderNo: orderId };
  const order = await Order.findOne({ ...filter, userId, ...checkoutVisibilityScope() }).lean();
  if (!order) throw ApiError.notFound("Order not found");
  return order;
}

export interface InitiateResult {
  orderId: string;
  publicOrderNo: string;
  tranId: string;
  gatewayUrl: string;
  amountPoisha: number;
  reused: boolean;
}

/**
 * Start (or resume) the SSLCommerz session for an unpaid SSL order.
 * An existing `initiated` attempt with a gateway URL is resumed (same tran);
 * after a failed attempt a NEW tran/session is created for the same order.
 */
export async function initiatePayment(
  userId: string,
  orderId: string,
  client: SslCommerzClient,
  customer: CustomerSnapshot,
): Promise<InitiateResult> {
  if (!client.isConfigured()) throw ApiError.internal("Payment gateway is not configured");
  const order = await loadOwnOrder(userId, orderId);
  if (order.paymentMethod !== "sslcommerz") {
    throw ApiError.conflict("Order does not use online payment");
  }
  if (order.paymentStatus === "paid") throw ApiError.conflict("Order is already paid");
  if (order.status !== "pending_payment") {
    throw ApiError.conflict("Order cannot be paid in its current state");
  }
  if (await expireOrderIfDue(String(order._id))) {
    throw ApiError.conflict("Payment window for this order has expired");
  }
  if (
    !Number.isSafeInteger(order.totals.totalPoisha) ||
    order.totals.totalPoisha < SSL_COMMERZ_MIN_AMOUNT_POISHA ||
    order.currency !== "BDT"
  ) {
    throw ApiError.validation("Order total is not eligible for SSLCommerz checkout");
  }

  const Payment = await getPaymentModel();
  const resumable = await Payment.findOne({ orderId: order._id, status: "initiated", ...scopedPaymentData(order) })
    .sort({ createdAt: -1 })
    .lean();
  if (resumable) {
    if (resumable.riskHold) {
      throw ApiError.conflict("Payment is under manual review and cannot be retried yet");
    }
    if (String(order.activePaymentAttemptId ?? "") !== String(resumable._id)) {
      throw ApiError.conflict("Payment attempt is no longer active for this order");
    }
    if (!resumable.gatewayUrl) {
      throw ApiError.conflict("Payment session creation is already in progress");
    }
    return {
      orderId: String(order._id),
      publicOrderNo: order.publicOrderNo,
      tranId: resumable.tranId,
      gatewayUrl: resumable.gatewayUrl,
      amountPoisha: resumable.amountPoisha,
      reused: true,
    };
  }

  const tranId = generateTranId();
  const paymentId = new Types.ObjectId();
  const conn = await connectMongoose();
  const dbSession = await conn.startSession();
  try {
    await dbSession.withTransaction(async () => {
      const reservedAttempt = await (await getOrderModel()).updateOne(
        {
          _id: order._id,
          userId,
          status: "pending_payment",
          paymentStatus: "unpaid",
          stockState: "reserved",
          activePaymentAttemptId: null,
          paymentExpiresAt: { $gt: new Date() },
          ...scopedOrderData(order),
        },
        { $set: { activePaymentAttemptId: paymentId } },
        { session: dbSession },
      );
      if (reservedAttempt.modifiedCount !== 1) {
        throw ApiError.conflict("Another payment attempt is active or this order is no longer payable");
      }
      await Payment.create(
        [{
          _id: paymentId,
          orderId: order._id,
          publicOrderNo: order.publicOrderNo,
          userId,
          tranId,
          amountPoisha: order.totals.totalPoisha,
          currency: "BDT",
          method: "sslcommerz",
          status: "initiated",
          demoCheckout: order.demoCheckout === true,
          isTestData: order.isTestData === true,
          seedBatchId: order.seedBatchId ?? null,
        }],
        { session: dbSession },
      );
    });
  } catch (err) {
    if (isTransientTransactionError(err) || (err as { code?: number })?.code === 11000) {
      throw ApiError.conflict("Another payment attempt is active; refresh the order and retry");
    }
    throw err;
  } finally {
    await dbSession.endSession();
  }

  const base = serverBase();
  let gatewayUrl: string;
  try {
    const session = await client.initiateSession({
      tranId,
      amountPoisha: order.totals.totalPoisha,
      currency: "BDT",
      successUrl: `${base}/api/v1/payments/success`,
      failUrl: `${base}/api/v1/payments/fail`,
      cancelUrl: `${base}/api/v1/payments/cancel`,
      ipnUrl: `${base}/api/v1/payments/ipn`,
      customer: {
        name: customer.name || order.address.name,
        email: customer.email,
        phone: order.address.phone,
        address1: order.address.street,
        city: order.address.city,
        postcode: order.address.postalCode ?? undefined,
      },
      shipping: {
        name: order.address.name,
        address1: order.address.street,
        city: order.address.city,
        postcode: order.address.postalCode ?? undefined,
      },
      productNames: (order.items ?? []).map((i) => i.name),
      itemCount: (order.items ?? []).reduce((s, i) => s + i.quantity, 0),
      valueA: String(order._id),
      valueB: order.publicOrderNo,
    });
    gatewayUrl = session.gatewayPageUrl;
  } catch (err) {
    await markInitiationFailed(String(paymentId));
    throw err;
  }
  const stored = await Payment.updateOne(
    { _id: paymentId, status: "initiated", gatewayUrl: null, ...scopedPaymentData(order) },
    { $set: { gatewayUrl } },
  );
  if (stored.modifiedCount !== 1) {
    throw ApiError.conflict("Payment session changed while it was being created");
  }
  return {
    orderId: String(order._id),
    publicOrderNo: order.publicOrderNo,
    tranId,
    gatewayUrl,
    amountPoisha: order.totals.totalPoisha,
    reused: false,
  };
}

/**
 * Legacy browser return (read-only). Kept for previously configured provider
 * dashboards; current sessions use distinct success/fail/cancel destinations.
 */
export async function resolveReturnOrder(payload: Record<string, string>): Promise<{ publicOrderNo: string | null }> {
  const tranId = (payload.tran_id ?? "").trim();
  if (!tranId) return { publicOrderNo: null };
  const Payment = await getPaymentModel();
  const payment = await Payment.findOne({ tranId, ...paymentVisibilityScope() }).select("publicOrderNo").lean();
  return { publicOrderNo: payment?.publicOrderNo ?? null };
}

export type NotificationOutcome =
  | "paid"
  | "duplicate_paid"
  | "risk_hold"
  | "attempt_failed"
  | "attempt_cancelled"
  | "attempt_expired"
  | "duplicate_terminal"
  | "order_expired"
  | "ignored";

export interface IpnProcessingResult {
  outcome: NotificationOutcome;
  tranId: string;
}

export interface PaymentAttemptDto {
  id: string;
  tranId: string;
  amountPoisha: number;
  currency: string;
  method: "sslcommerz";
  status: string;
  gatewayStatus: string | null;
  gatewayValidationStatus: string | null;
  failureReason: string | null;
  riskHold: boolean;
  initiatedAt: Date;
  verifiedAt: Date | null;
  confirmedAt: Date | null;
}

function toPaymentAttemptDto(payment: PaymentDoc & { _id: unknown }): PaymentAttemptDto {
  return {
    id: String(payment._id),
    tranId: payment.tranId,
    amountPoisha: payment.amountPoisha,
    currency: payment.currency,
    method: "sslcommerz",
    status: payment.status,
    gatewayStatus: payment.gatewayStatus ?? null,
    gatewayValidationStatus: payment.gatewayValidationStatus ?? null,
    failureReason: payment.failureReason ?? null,
    riskHold: payment.riskHold === true,
    initiatedAt: payment.initiatedAt,
    verifiedAt: payment.verifiedAt ?? null,
    confirmedAt: payment.confirmedAt ?? null,
  };
}

/** Payment data is scoped through the owning order; gateway/card data is omitted. */
export async function getOwnPaymentInfo(userId: string, orderId: string) {
  const order = await loadOwnOrder(userId, orderId);
  const Payment = await getPaymentModel();
  const attempts = await Payment.find({ orderId: order._id, userId, ...checkoutVisibilityScope() }).sort({ createdAt: -1 }).lean();
  return {
    orderId: String(order._id),
    publicOrderNo: order.publicOrderNo,
    orderStatus: order.status,
    paymentStatus: order.paymentStatus,
    amountPoisha: order.totals.totalPoisha,
    currency: order.currency,
    attempts: attempts.map((attempt) => toPaymentAttemptDto(attempt as PaymentDoc & { _id: unknown })),
  };
}

export async function getOwnPaymentStatus(userId: string, orderId: string) {
  const info = await getOwnPaymentInfo(userId, orderId);
  return {
    orderId: info.orderId,
    publicOrderNo: info.publicOrderNo,
    orderStatus: info.orderStatus,
    paymentStatus: info.paymentStatus,
    amountPoisha: info.amountPoisha,
    currency: info.currency,
    latestAttempt: info.attempts[0] ?? null,
  };
}

function notificationMatchesPayment(
  payload: Record<string, string>,
  payment: PaymentDoc & { _id: unknown },
): boolean {
  const amountPoisha = takaStringToPoisha(payload.amount ?? "");
  const currency = (payload.currency ?? payload.currency_type ?? "").trim().toUpperCase();
  return (
    payload.tran_id?.trim() === payment.tranId &&
    amountPoisha === payment.amountPoisha &&
    currency === payment.currency
  );
}

function validationMatchesPayment(
  validation: ValidationResult,
  payment: PaymentDoc & { _id: unknown },
  valId: string,
): boolean {
  const status = validation.status.trim().toUpperCase();
  return (
    (status === "VALID" || status === "VALIDATED") &&
    validation.tranId === payment.tranId &&
    validation.valId === valId &&
    takaStringToPoisha(validation.amount ?? "") === payment.amountPoisha &&
    validation.currency?.trim().toUpperCase() === payment.currency
  );
}

async function findPaymentByTranId(tranId: string) {
  const Payment = await getPaymentModel();
  return (await Payment.findOne({ tranId, ...paymentVisibilityScope() }).lean()) as (PaymentDoc & { _id: unknown }) | null;
}

async function markInitiationFailed(paymentId: string): Promise<void> {
  const Payment = await getPaymentModel();
  const Order = await getOrderModel();
  const conn = await connectMongoose();
  const session = await conn.startSession();
  try {
    await session.withTransaction(async () => {
      const failed = await Payment.updateOne(
        { _id: paymentId, status: "initiated", ...paymentVisibilityScope() },
        {
          $set: {
            status: "failed",
            gatewayStatus: "INITIATION_FAILED",
            gatewayValidationStatus: "not_submitted",
            failureReason: "Gateway session could not be created",
            lastNotificationType: "fail",
            lastCallbackAt: new Date(),
          },
        },
        { session },
      );
      if (failed.modifiedCount === 1) {
        await Order.updateOne(
          { activePaymentAttemptId: paymentId, ...checkoutVisibilityScope() },
          { $set: { activePaymentAttemptId: null } },
          { session },
        );
      }
    });
  } finally {
    await session.endSession();
  }
}

/**
 * Validate and settle a successful notification. Both signed IPN and browser
 * success returns use the same transaction; only the validation API can prove
 * the charge, and the order/stock/payment writes commit atomically.
 */
async function settleValidatedPayment(
  payment: PaymentDoc & { _id: unknown },
  validation: ValidationResult,
  notificationType: "success" | "ipn",
): Promise<NotificationOutcome> {
  if (payment.isTestData === true && payment.demoCheckout !== true) return "ignored";
  const Payment = await getPaymentModel();
  const Order = await getOrderModel();
  if (payment.status === "paid") return "duplicate_paid";
  if (payment.status !== "initiated") {
    logger.error("verified late SSLCommerz success requires reconciliation", {
      tranId: payment.tranId,
      localStatus: payment.status,
    });
    return "duplicate_terminal";
  }

  if (validation.riskLevel === "1") {
    await Payment.updateOne(
      { _id: payment._id, status: "initiated", ...scopedPaymentData(payment) },
      {
        $set: {
          riskHold: true,
          valId: validation.valId,
          gatewayResponseRef: validation.valId,
          bankTranId: validation.bankTranId,
          cardBrand: validation.cardBrand,
          gatewayStatus: "VALID",
          gatewayValidationStatus: validation.status,
          verifiedAt: new Date(),
          lastNotificationType: notificationType,
          lastCallbackAt: new Date(),
        },
        $inc: { callbackCount: 1 },
      },
    );
    logger.warn("sslcommerz payment held for risk review", { tranId: payment.tranId });
    return "risk_hold";
  }

  const conn = await connectMongoose();
  const session = await conn.startSession();
  try {
    let outcome: NotificationOutcome = "paid";
    await session.withTransaction(async () => {
      const paidNow = await Payment.updateOne(
        { _id: payment._id, status: "initiated", ...scopedPaymentData(payment) },
        {
          $set: {
            status: "paid",
            confirmedAt: new Date(),
            verifiedAt: new Date(),
            valId: validation.valId,
            gatewayResponseRef: validation.valId,
            bankTranId: validation.bankTranId,
            cardBrand: validation.cardBrand,
            gatewayStatus: validation.status,
            gatewayValidationStatus: validation.status,
            riskHold: false,
            failureReason: null,
            lastNotificationType: notificationType,
            lastCallbackAt: new Date(),
          },
          $inc: { callbackCount: 1 },
        },
        { session },
      );
      if (paidNow.modifiedCount !== 1) {
        const currentAttempt = await Payment.findById(payment._id).session(session).lean();
        outcome = currentAttempt?.status === "paid" ? "duplicate_paid" : "duplicate_terminal";
        return;
      }

      const order = await Order.findOne({
        _id: payment.orderId,
        ...scopedOrderData(payment),
      }).session(session).lean();
      if (
        !order ||
        order.status !== "pending_payment" ||
        order.paymentStatus !== "unpaid" ||
        order.stockState !== "reserved" ||
        String(order.activePaymentAttemptId ?? "") !== String(payment._id)
      ) {
        logger.error("sslcommerz verified payment requires reconciliation", { tranId: payment.tranId });
        throw ApiError.conflict("Order is not awaiting this payment attempt");
      }

      await commitReservedStockInSession(
        session,
        (order.items ?? []).map((item) => ({
          productId: String(item.productId),
          quantity: item.quantity,
          isTestData: item.isTestData === true,
        })),
      );
      const updated = await Order.updateOne(
        {
          _id: order._id,
          ...scopedOrderData(payment),
          status: "pending_payment",
          paymentStatus: "unpaid",
          stockState: "reserved",
          activePaymentAttemptId: payment._id,
        } as never,
        {
          $set: {
            status: "confirmed",
            paymentStatus: "paid",
            stockState: "committed",
            activePaymentAttemptId: null,
            "fulfilmentGroups.$[].status": "confirmed",
          },
        } as never,
        { session },
      );
      if (updated.modifiedCount !== 1) throw ApiError.conflict("Order transition lost a race");
    });
    return outcome;
  } catch (err) {
    if (isTransientTransactionError(err)) {
      throw ApiError.conflict("Payment confirmation is being processed; the status will refresh shortly");
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

async function markTerminalAttempt(
  payment: PaymentDoc & { _id: unknown },
  status: "failed" | "cancelled" | "expired",
  gatewayStatus: string,
  notificationType: "fail" | "cancel" | "ipn",
): Promise<NotificationOutcome> {
  const Payment = await getPaymentModel();
  const Order = await getOrderModel();
  const conn = await connectMongoose();
  const session = await conn.startSession();
  try {
    let outcome: NotificationOutcome = status === "cancelled"
      ? "attempt_cancelled"
      : status === "expired"
        ? "attempt_expired"
        : "attempt_failed";
    await session.withTransaction(async () => {
      const changed = await Payment.updateOne(
        { _id: payment._id, status: "initiated", ...scopedPaymentData(payment) },
        {
          $set: {
            status,
            gatewayStatus: gatewayStatus.slice(0, 40),
            gatewayValidationStatus: "not_valid",
            valId: null,
            gatewayResponseRef: null,
            failureReason: status === "cancelled" ? "Customer cancelled at gateway" : `Gateway status: ${gatewayStatus.slice(0, 40)}`,
            lastNotificationType: notificationType,
            lastCallbackAt: new Date(),
          },
          $inc: { callbackCount: 1 },
        },
        { session },
      );
      if (changed.modifiedCount !== 1) {
        outcome = "duplicate_terminal";
        return;
      }
      await Order.updateOne(
        { _id: payment.orderId, activePaymentAttemptId: payment._id, ...scopedOrderData(payment) } as never,
        { $set: { activePaymentAttemptId: null } },
        { session },
      );
    });
    return outcome;
  } finally {
    await session.endSession();
  }
}

/**
 * Provider browser callbacks have no customer session. A successful return is
 * settled only after server validation. Failure/cancel returns can affect
 * ledger state only when they carry a valid provider signature; otherwise
 * they are display-only and IPN remains authoritative.
 */
export async function processBrowserCallback(
  kind: "success" | "fail" | "cancel",
  payload: Record<string, string>,
  client: SslCommerzClient,
): Promise<{ publicOrderNo: string | null; outcome?: NotificationOutcome }> {
  const tranId = (payload.tran_id ?? "").trim();
  if (!tranId) return { publicOrderNo: null };
  const payment = await findPaymentByTranId(tranId);
  if (!payment) return { publicOrderNo: null };

  if (kind === "success") {
    const valId = (payload.val_id ?? "").trim();
    if (
      mapIpnStatus(payload.status ?? "") !== "VALID" ||
      !valId ||
      !notificationMatchesPayment(payload, payment) ||
      !client.isConfigured()
    ) {
      return { publicOrderNo: payment.publicOrderNo };
    }
    const validation = await client.validateTransaction(valId);
    if (!validationMatchesPayment(validation, payment, valId)) {
      logger.error("sslcommerz success return validation mismatch", { tranId });
      return { publicOrderNo: payment.publicOrderNo };
    }
    const outcome = await settleValidatedPayment(payment, validation, "success");
    return { publicOrderNo: payment.publicOrderNo, outcome };
  }

  const expectedStatus = kind === "cancel" ? "CANCELLED" : "FAILED";
  if (
    client.isConfigured() &&
    client.verifyIpnSignature(payload) &&
    notificationMatchesPayment(payload, payment) &&
    mapIpnStatus(payload.status ?? "") === expectedStatus
  ) {
    const status = kind === "cancel" ? "cancelled" : "failed";
    const outcome = await markTerminalAttempt(payment, status, expectedStatus, kind);
    return { publicOrderNo: payment.publicOrderNo, outcome };
  }
  return { publicOrderNo: payment.publicOrderNo };
}

/**
 * Authoritative IPN processing. Never logs payloads or stores raw gateway
 * responses; signature, transaction binding and the validation API are all
 * checked before any paid state is written.
 */
export async function processIpn(
  payload: Record<string, string>,
  client: SslCommerzClient,
): Promise<IpnProcessingResult> {
  const tranId = (payload.tran_id ?? "").trim();
  if (!tranId) throw ApiError.validation("Missing tran_id");
  if (!client.isConfigured()) throw ApiError.internal("Payment gateway is not configured");
  if (!client.verifyIpnSignature(payload)) {
    logger.error("sslcommerz ipn signature verification failed", { tranId });
    throw ApiError.validation("Invalid IPN signature");
  }

  const payment = await findPaymentByTranId(tranId);
  if (!payment) {
    logger.error("sslcommerz ipn for unknown transaction", { tranId });
    throw ApiError.validation("Unknown transaction");
  }
  if (!notificationMatchesPayment(payload, payment)) {
    logger.error("sslcommerz notification does not match the payment attempt", { tranId });
    throw ApiError.validation("Payment notification does not match the order");
  }

  const mapped = mapIpnStatus(payload.status ?? "");
  if (mapped === "VALID") {
    if (payment.status === "paid") return { outcome: "duplicate_paid", tranId };
    const valId = (payload.val_id ?? "").trim();
    if (!valId) throw ApiError.validation("Missing val_id");
    const validation = await client.validateTransaction(valId);
    if (!validationMatchesPayment(validation, payment, valId)) {
      logger.error("sslcommerz transaction validation failed", { tranId, gatewayStatus: validation.status });
      throw ApiError.validation("Payment validation failed");
    }
    return { outcome: await settleValidatedPayment(payment, validation, "ipn"), tranId };
  }

  if (mapped === "FAILED" || mapped === "CANCELLED" || mapped === "EXPIRED") {
    const status = mapped === "CANCELLED" ? "cancelled" : mapped === "EXPIRED" ? "expired" : "failed";
    const outcome = await markTerminalAttempt(payment, status, mapped, "ipn");
    if (mapped === "EXPIRED" && (await expireOrderIfDue(String(payment.orderId)))) {
      return { outcome: "order_expired", tranId };
    }
    return { outcome, tranId };
  }

  return { outcome: "ignored", tranId };
}
