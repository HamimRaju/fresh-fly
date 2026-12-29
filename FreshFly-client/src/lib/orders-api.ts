/**
 * Checkout & orders API types/contracts (Step 03D).
 *
 * Mirrors the server exactly (orders.validator/service, state-machine,
 * payments.routes, address-schema):
 * - Checkout is STRICT and server-priced: exactly one of `addressId`
 *   (saved, owner-checked in the placement transaction) or inline `address`;
 *   `deliveryMethod` standard|express; `paymentMethod` cod|sslcommerz;
 *   optional `couponCode`; required `idempotencyKey` (8–128). Client
 *   prices/totals/status are REJECTED — builders here never emit them.
 * - Order DTO totals are server poisha; `deliveryFeePoisha` is null when no
 *   fee is configured (total then excludes delivery). There is NO public
 *   fee-quote endpoint: fees are only known from the placed order, so the
 *   client never invents them.
 * - Customer cancel mirrors server `canCustomerCancel`: unpaid
 *   `pending_payment`, or confirmed COD not yet paid. Paid orders cannot be
 *   customer-cancelled (admin refund path).
 * - Payment initiation is server-derived (amount/tran from the order):
 *   `POST /payments/initiate { orderId }` or `POST /payments/retry/:orderId`
 *   returns `{ gatewayUrl, tranId, orderId, publicOrderNo, amountPoisha }`.
 *   The frontend never marks anything paid — only a server-verified gateway
 *   notification can settle the order.
 */

import { api } from "./api-client";
import { apiEndpoints } from "./api-endpoints";
import type { AddressDto } from "./profile-api";

export type ServerOrderStatus =
  | "pending_payment" | "confirmed" | "processing" | "out_for_delivery" | "delivered" | "cancelled";
export type ServerPaymentMethod = "cod" | "sslcommerz";
export type ServerDeliveryMethod = "standard" | "express";

/** Mirrors server `AddressSnapshot` (addresses.service.ts) — inline checkout address shape. */
export interface AddressSnapshotDto {
  name: string;
  phone: string;
  street: string;
  apartment: string | null;
  area: string | null;
  city: string;
  postalCode: string | null;
  notes: string | null;
}

/** Mirrors server `OrderItemDto`. */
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
  isTestData: boolean;
}

/** Mirrors server `OrderDto`. Dates arrive as ISO strings. */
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
  genuineSubtotalPoisha: number;
  genuineTotalPoisha: number;
  currency: string;
  address: AddressSnapshotDto;
  deliveryMethod: ServerDeliveryMethod;
  paymentMethod: ServerPaymentMethod;
  status: ServerOrderStatus;
  paymentStatus: string;
  couponCode: string | null;
  fulfilmentGroups: Array<{ storeId: string; status: string; productIds: string[] }>;
  paymentExpiresAt: string | null;
  demoCheckout: boolean;
  isTestData: boolean;
  placedAt: string;
  createdAt: string;
  updatedAt: string;
}

/** Mirrors server payment-initiation result (payments.routes initiateHandler). */
export interface PaymentInitiationDto {
  gatewayUrl: string;
  tranId: string;
  orderId: string;
  publicOrderNo: string;
  amountPoisha: number;
}

export interface PaymentAttemptDto {
  id: string;
  tranId: string;
  amountPoisha: number;
  currency: string;
  method: "sslcommerz";
  status: "initiated" | "paid" | "failed" | "cancelled" | "expired" | "refund_pending" | "refunded";
  gatewayStatus: string | null;
  gatewayValidationStatus: string | null;
  failureReason: string | null;
  riskHold: boolean;
  initiatedAt: string;
  verifiedAt: string | null;
  confirmedAt: string | null;
}

export interface PaymentStatusDto {
  orderId: string;
  publicOrderNo: string;
  orderStatus: ServerOrderStatus;
  paymentStatus: string;
  amountPoisha: number;
  currency: string;
  latestAttempt: PaymentAttemptDto | null;
}

export interface PaymentInfoDto extends Omit<PaymentStatusDto, "latestAttempt"> {
  attempts: PaymentAttemptDto[];
}

/** Mirrors server reorder result (orders.service reorderOwn). */
export interface ReorderResultDto {
  sourceOrderNo: string;
  cart: import("./cart-api").CartDto;
  conflicts: Array<{ productId: string; requestedQuantity: number; appliedQuantity: number; reason: string }>;
}

export const ORDER_STATUS_LABELS: Record<ServerOrderStatus, string> = {
  pending_payment: "Pending Payment",
  confirmed: "Confirmed",
  processing: "Processing",
  out_for_delivery: "Out for Delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const ORDER_STATUS_CLASSES: Record<ServerOrderStatus, string> = {
  pending_payment: "bg-amber-100 text-amber-800",
  confirmed: "bg-blue-100 text-blue-800",
  processing: "bg-amber-100 text-amber-800",
  out_for_delivery: "bg-violet-100 text-violet-800",
  delivered: "bg-green-100 text-green-800",
  cancelled: "bg-red-100 text-red-800",
};

export const PAYMENT_METHOD_LABELS: Record<ServerPaymentMethod, string> = {
  cod: "Cash on Delivery",
  sslcommerz: "SSLCommerz",
};

export const DELIVERY_METHOD_LABELS: Record<ServerDeliveryMethod, string> = {
  standard: "Standard Delivery",
  express: "Express Delivery",
};

/** UI-only mirror of server `canCustomerCancel` (server re-enforces). */
export function canCustomerCancelOrder(order: Pick<OrderDto, "status" | "paymentMethod" | "paymentStatus">): boolean {
  if (order.paymentStatus === "paid") return false;
  if (order.status === "pending_payment") return true;
  return order.status === "confirmed" && order.paymentMethod === "cod";
}

/** True when an online payment can still be (re)initiated for this order. */
export function canRetryPayment(order: Pick<OrderDto, "status" | "paymentMethod" | "paymentStatus">): boolean {
  return order.paymentMethod === "sslcommerz" && order.paymentStatus !== "paid" && order.status === "pending_payment";
}

/** Random idempotency key per checkout attempt-session (8–128 chars). */
export function newIdempotencyKey(): string {
  const uuid = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 18)}`;
  return `checkout-${uuid}`.slice(0, 128);
}

export interface CheckoutAddressSelection {
  addressId?: string;
  address?: Omit<AddressSnapshotDto, "apartment" | "area" | "postalCode" | "notes"> & {
    apartment?: string; area?: string; postalCode?: string; notes?: string;
  };
}

/**
 * Build a strict-schema-safe checkout payload: exactly one of
 * address/addressId, no totals/prices/status fields, blank optionals omitted.
 * Throws TypeError if both/neither address forms are supplied (programmer error).
 */
export function buildCheckoutPayload(input: {
  selection: CheckoutAddressSelection;
  deliveryMethod: ServerDeliveryMethod;
  paymentMethod: ServerPaymentMethod;
  couponCode?: string | null;
  demoItems?: Array<{ productId: string; quantity: number }>;
  idempotencyKey: string;
}) {
  const { selection } = input;
  const hasId = Boolean(selection.addressId?.trim());
  const hasInline = Boolean(selection.address);
  if (hasId === hasInline) {
    throw new TypeError("Checkout requires exactly one of addressId or inline address.");
  }
  const payload: Record<string, unknown> = {
    deliveryMethod: input.deliveryMethod,
    paymentMethod: input.paymentMethod,
    idempotencyKey: input.idempotencyKey,
  };
  if (hasId) {
    payload.addressId = selection.addressId!.trim();
  } else {
    const a = selection.address!;
    const inline: Record<string, string> = {
      name: a.name.trim(),
      phone: a.phone.trim(),
      street: a.street.trim(),
      city: a.city.trim(),
    };
    if (a.apartment?.trim()) inline.apartment = a.apartment.trim();
    if (a.area?.trim()) inline.area = a.area.trim();
    if (a.postalCode?.trim()) inline.postalCode = a.postalCode.trim();
    if (a.notes?.trim()) inline.notes = a.notes.trim();
    payload.address = inline;
  }
  const coupon = input.couponCode?.trim();
  if (coupon) payload.couponCode = coupon;
  if (input.demoItems?.length) {
    payload.demoItems = input.demoItems.map(({ productId, quantity }) => ({ productId, quantity }));
  }
  return payload;
}

/* ------------------------------- fetchers ------------------------------- */

export function createOrder(
  payload: ReturnType<typeof buildCheckoutPayload>,
  signal?: AbortSignal,
): Promise<OrderDto> {
  return api.post<OrderDto>(apiEndpoints.orders.root, payload, { signal });
}

export function listOrders(
  query: { status?: ServerOrderStatus; page?: number; limit?: number } = {},
  signal?: AbortSignal,
) {
  return api.list<OrderDto>(apiEndpoints.orders.root, { query, signal });
}

export function fetchOrder(idOrPublicNo: string, signal?: AbortSignal): Promise<OrderDto> {
  return api.get<OrderDto>(apiEndpoints.orders.detail(idOrPublicNo), { signal });
}

export function cancelOrder(idOrPublicNo: string, signal?: AbortSignal): Promise<OrderDto> {
  return api.post<OrderDto>(apiEndpoints.orders.cancel(idOrPublicNo), undefined, { signal });
}

export function reorderOrder(idOrPublicNo: string, signal?: AbortSignal): Promise<ReorderResultDto> {
  return api.post<ReorderResultDto>(apiEndpoints.orders.reorder(idOrPublicNo), undefined, { signal });
}

export function initiatePayment(orderId: string, signal?: AbortSignal): Promise<PaymentInitiationDto> {
  return api.post<PaymentInitiationDto>(apiEndpoints.payments.initiate, { orderId }, { signal });
}

export function retryPayment(orderId: string, signal?: AbortSignal): Promise<PaymentInitiationDto> {
  return api.post<PaymentInitiationDto>(apiEndpoints.payments.retry(orderId), undefined, { signal });
}

export function fetchPaymentStatus(orderId: string, signal?: AbortSignal): Promise<PaymentStatusDto> {
  return api.get<PaymentStatusDto>(apiEndpoints.payments.status(orderId), { signal });
}

export function fetchPaymentInfo(orderId: string, signal?: AbortSignal): Promise<PaymentInfoDto> {
  return api.get<PaymentInfoDto>(apiEndpoints.payments.order(orderId), { signal });
}

/** Re-export for pages that render a selected saved address at checkout. */
export type { AddressDto };
