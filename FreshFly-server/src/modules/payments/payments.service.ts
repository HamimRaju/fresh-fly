import { Types } from "mongoose";
import { ApiError } from "../../common/api-error.js";
import { connectMongoose } from "../../config/db.js";
import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";
import {
  generateTranId,
  takaStringToPoisha,
  type SslCommerzClient,
} from "../../integrations/sslcommerz/client.js";
import { getOrderModel } from "../orders/orders.model.js";
import { commitReservedStockInSession, expireOrderIfDue } from "../orders/orders.service.js";
import { mapIpnStatus } from "../orders/state-machine.js";
import { getPaymentModel, type PaymentDoc } from "./payments.model.js";

/**
 * Payments service (Phase 4) — SSLCommerz ledger + lifecycle.
 *
 * Authority model (business §6, security §7):
 * - Browser return callbacks change NOTHING (display only).
 * - IPN is the only path that marks an order paid, and only after
 *   (1) `verify_sign` signature check, (2) server-to-server validation API
 *   call, (3) tran_id + amount (poisha-exact) + currency binding.
 * - Every transition is a guarded update inside a transaction together with
 *   the order status + stock commit — duplicate/concurrent IPNs settle
 *   exactly once; replays are no-ops.
 */

export interface CustomerSnapshot {
  name: string;
  email: string;
}

function serverBase(): string {
  return (env.SERVER_URL ?? env.BETTER_AUTH_URL).replace(/\/+$/, "");
}

async function loadOwnOrder(userId: string, orderId: string) {
  if (!orderId || orderId.length > 64) throw ApiError.validation("Invalid orderId");
  const Order = await getOrderModel();
  const filter: Record<string, unknown> =
    Types.ObjectId.isValid(orderId) && /^[a-f\d]{24}$/i.test(orderId)
      ? { _id: orderId }
      : { publicOrderNo: orderId };
  const order = await Order.findOne({ ...filter, userId }).lean();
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

  const Payment = await getPaymentModel();
  const resumable = await Payment.findOne({ orderId: order._id, status: "initiated" })
    .sort({ createdAt: -1 })
    .lean();
  if (resumable?.gatewayUrl) {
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
  const payment = await Payment.create({
    orderId: order._id,
    publicOrderNo: order.publicOrderNo,
    userId,
    tranId,
    amountPoisha: order.totals.totalPoisha,
    currency: "BDT",
    status: "initiated",
  });

  const base = serverBase();
  let gatewayUrl: string;
  try {
    const session = await client.initiateSession({
      tranId,
      amountPoisha: order.totals.totalPoisha,
      currency: "BDT",
      successUrl: `${base}/api/v1/payments/return`,
      failUrl: `${base}/api/v1/payments/return`,
      cancelUrl: `${base}/api/v1/payments/return`,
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
    await Payment.updateOne({ _id: payment._id }, { $set: { status: "failed", gatewayStatus: "initiate_failed" } });
    throw err;
  }
  await Payment.updateOne({ _id: payment._id }, { $set: { gatewayUrl } });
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
 * Browser return (success/fail/cancel): READ-ONLY. Resolves the order for the
 * confirmation redirect; payment state is decided exclusively by IPN.
 */
export async function resolveReturnOrder(payload: Record<string, string>): Promise<{ publicOrderNo: string | null }> {
  const tranId = payload.tran_id;
  if (!tranId) return { publicOrderNo: null };
  const Payment = await getPaymentModel();
  const payment = await Payment.findOne({ tranId }).select("publicOrderNo").lean();
  return { publicOrderNo: payment?.publicOrderNo ?? null };
}

export interface IpnProcessingResult {
  outcome: "paid" | "duplicate_paid" | "risk_hold" | "attempt_failed" | "attempt_cancelled" | "attempt_expired" | "order_expired";
  tranId: string;
}

/**
 * Authoritative IPN processing. `payload` is the raw form field map
 * (values are strings). Never logs payloads — safe audit fields only.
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

  const Payment = await getPaymentModel();
  const payment = (await Payment.findOne({ tranId }).lean()) as (PaymentDoc & { _id: unknown }) | null;
  if (!payment) {
    logger.error("sslcommerz ipn for unknown tran_id", { tranId });
    throw ApiError.validation("Unknown transaction");
  }
  const mapped = mapIpnStatus(payload.status ?? "");

  if (payment.status === "paid") {
    const ipnPoisha = takaStringToPoisha(payload.amount ?? "");
    if (ipnPoisha !== null && ipnPoisha !== payment.amountPoisha) {
      logger.error("sslcommerz duplicate ipn amount mismatch (ignored)", { tranId });
    }
    return { outcome: "duplicate_paid", tranId };
  }

  if (mapped === "VALID") {
    const valId = (payload.val_id ?? "").trim();
    if (!valId) throw ApiError.validation("Missing val_id");
    const validation = await client.validateTransaction(valId);
    const validatedOk = validation.status === "VALID" || validation.status === "VALIDATED";
    const gatewayPoisha = validation.amount ? takaStringToPoisha(validation.amount) : null;
    const currencyOk = !validation.currency || validation.currency.toUpperCase() === "BDT";
    if (
      !validatedOk ||
      validation.tranId !== tranId ||
      gatewayPoisha !== payment.amountPoisha ||
      !currencyOk
    ) {
      logger.error("sslcommerz validation mismatch; no state change", {
        tranId,
        gatewayStatus: validation.status,
        currencyOk,
        amountMatches: gatewayPoisha === payment.amountPoisha,
      });
      throw ApiError.validation("Payment validation failed");
    }

    if (validation.riskLevel === "1" || (payload.risk_level ?? "") === "1") {
      await Payment.updateOne(
        { _id: payment._id, status: "initiated" },
        { $set: { riskHold: true, valId, bankTranId: validation.bankTranId, cardBrand: validation.cardBrand, gatewayStatus: payload.status } },
      );
      logger.warn("sslcommerz ipn risk hold; manual verification required", { tranId });
      return { outcome: "risk_hold", tranId };
    }

    const Order = await getOrderModel();
    const conn = await connectMongoose();
    const session = await conn.startSession();
    try {
      let outcome: IpnProcessingResult["outcome"] = "paid";
      await session.withTransaction(async () => {
        const paidNow = await Payment.updateOne(
          { _id: payment._id, status: "initiated" },
          {
            $set: {
              status: "paid",
              confirmedAt: new Date(),
              valId,
              bankTranId: validation.bankTranId,
              cardBrand: validation.cardBrand,
              gatewayStatus: payload.status,
              riskHold: false,
            },
          },
          { session },
        );
        if (paidNow.modifiedCount !== 1) {
          outcome = "duplicate_paid";
          return;
        }
        const order = await Order.findById(payment.orderId).session(session).lean();
        if (!order || order.status !== "pending_payment" || order.paymentStatus !== "unpaid" || order.stockState !== "reserved") {
          // Paid at gateway but order already settled/cancelled: abort the
          // ledger transition too; ops must reconcile/refund manually.
          logger.error("sslcommerz ipn paid but order not awaiting payment", { tranId });
          throw ApiError.conflict("Order is not awaiting payment");
        }
        await commitReservedStockInSession(
          session,
          (order.items ?? []).map((i) => ({ productId: String(i.productId), quantity: i.quantity })),
        );
        const orderUpdated = await Order.updateOne(
          { _id: order._id, status: "pending_payment", stockState: "reserved" },
          {
            $set: {
              status: "confirmed",
              paymentStatus: "paid",
              stockState: "committed",
              "fulfilmentGroups.$[].status": "confirmed",
            },
          },
          { session },
        );
        if (orderUpdated.modifiedCount !== 1) {
          throw ApiError.conflict("Order transition lost a race");
        }
      });
      return { outcome, tranId };
    } finally {
      await session.endSession();
    }
  }

  // FAILED / CANCELLED / EXPIRED / UNATTEMPTED — attempt-level only; the order
  // stays retryable (new tran on next initiate) with its reservation intact,
  // except EXPIRED past the window, which lazily cancels the order.
  const attemptStatus = mapped === "CANCELLED" ? "cancelled" : mapped === "EXPIRED" ? "expired" : "failed";
  await Payment.updateOne(
    { _id: payment._id, status: "initiated" },
    { $set: { status: attemptStatus, gatewayStatus: payload.status ?? null, valId: payload.val_id ?? null } },
  );
  if (mapped === "EXPIRED" && (await expireOrderIfDue(String(payment.orderId)))) {
    return { outcome: "order_expired", tranId };
  }
  return {
    outcome: attemptStatus === "cancelled" ? "attempt_cancelled" : attemptStatus === "expired" ? "attempt_expired" : "attempt_failed",
    tranId,
  };
}
