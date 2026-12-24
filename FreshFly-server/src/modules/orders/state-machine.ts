/**
 * Order & payment state machines — single source of truth (business logic §5/§6).
 * Pure transition tables; services enforce them with guarded updates so
 * concurrent/duplicate transitions are exactly-once.
 */

export const ORDER_STATUSES = [
  "pending_payment",
  "confirmed",
  "processing",
  "out_for_delivery",
  "delivered",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_METHODS = ["cod", "sslcommerz"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** Order-level payment status (attempt-level detail lives in the payments ledger). */
export const PAYMENT_STATUSES = ["unpaid", "paid"] as const;
export type OrderPaymentStatus = (typeof PAYMENT_STATUSES)[number];

/** Internal stock lifecycle: reserved at placement → committed (paid/COD) | released (cancel/fail-expiry). */
export const STOCK_STATES = ["reserved", "committed", "released"] as const;
export type StockState = (typeof STOCK_STATES)[number];

export const DELIVERY_METHODS = ["standard", "express"] as const;
export type DeliveryMethod = (typeof DELIVERY_METHODS)[number];

/** Allowed order-status transitions (actor rules documented in business §5). */
export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending_payment: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["out_for_delivery", "cancelled"],
  out_for_delivery: ["delivered", "cancelled"],
  delivered: [],
  cancelled: [],
};

export function canTransitionOrder(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

/**
 * Customer self-cancellation eligibility (Phase 4): unpaid SSLCommerz orders
 * still in `pending_payment`, or confirmed COD orders not yet paid/collected.
 * Paid orders go through the admin refund path (Phase 7), never customer cancel.
 */
export function canCustomerCancel(order: {
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: OrderPaymentStatus;
}): boolean {
  if (order.paymentStatus === "paid") return false;
  if (order.status === "pending_payment") return true;
  return order.status === "confirmed" && order.paymentMethod === "cod";
}

/** Payment-attempt ledger statuses (DATABASE_ARCHITECTURE `payments`). */
export const PAYMENT_ATTEMPT_STATUSES = [
  "initiated",
  "paid",
  "failed",
  "cancelled",
  "expired",
  "refund_pending",
  "refunded",
] as const;
export type PaymentAttemptStatus = (typeof PAYMENT_ATTEMPT_STATUSES)[number];

/** Forward-only attempt transitions; `paid` is terminal for initiation purposes. */
export const PAYMENT_ATTEMPT_TRANSITIONS: Record<PaymentAttemptStatus, readonly PaymentAttemptStatus[]> = {
  initiated: ["paid", "failed", "cancelled", "expired"],
  paid: ["refund_pending", "refunded"],
  failed: [],
  cancelled: [],
  expired: [],
  refund_pending: ["refunded"],
  refunded: [],
};

export function canTransitionPayment(from: PaymentAttemptStatus, to: PaymentAttemptStatus): boolean {
  return PAYMENT_ATTEMPT_TRANSITIONS[from].includes(to);
}

/** Map an SSLCommerz IPN `status` word to our attempt outcome. */
export function mapIpnStatus(ipnStatus: string): "VALID" | "FAILED" | "CANCELLED" | "EXPIRED" | "UNATTEMPTED" | "UNKNOWN" {
  switch ((ipnStatus ?? "").trim().toUpperCase()) {
    case "VALID":
      return "VALID";
    case "FAILED":
      return "FAILED";
    case "CANCELLED":
      return "CANCELLED";
    case "EXPIRED":
      return "EXPIRED";
    case "UNATTEMPTED":
      return "UNATTEMPTED";
    default:
      return "UNKNOWN";
  }
}
