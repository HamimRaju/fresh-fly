"use client";

/**
 * Order Details (Step 03D) — real backend order:
 *   GET  /api/v1/orders/:idOrPublicNo
 *   POST /api/v1/orders/:id/cancel        (server-rule gated in UI, enforced server-side)
 *   POST /api/v1/orders/:id/reorder       (back into the server cart)
 *   POST /api/v1/payments/retry/:orderId  (unpaid SSLCommerz orders)
 * Progress steps are derived from the server status only (the DTO carries
 * no milestone timestamps, so none are invented). Invoice remains browser
 * print — there is no invoice endpoint.
 */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft, Check, CreditCard, Download, FileText, LifeBuoy, MapPin,
  Phone, RefreshCw, RotateCcw,
} from "lucide-react";
import { formatPrice } from "../lib/shop-data";
import { poishaToTaka } from "../lib/catalogue";
import { resolveProductImage } from "../lib/product-image-resolution";
import { ProductImage } from "../components/product/ProductImage";
import {
  canCustomerCancelOrder, canRetryPayment, cancelOrder, DELIVERY_METHOD_LABELS,
  fetchOrder, ORDER_STATUS_CLASSES, ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS,
  reorderOrder, retryPayment, type OrderDto, type ServerOrderStatus,
} from "../lib/orders-api";
import { ApiClientError } from "../lib/api-client";
import { useCart } from "../lib/cart-context";
import { CustomerShell } from "../components/customer/CustomerSidebar";
import { CustomerToast } from "../components/customer/CustomerToast";
import { ErrorState } from "../components/ui/ErrorState";
import { SectionSkeleton } from "../components/ui/Skeletons";
import { Modal } from "../components/ui/Modal";
import { Button } from "../components/ui/Button";
import { cx } from "../lib/cx";

const PROGRESS_STEPS = ["Order placed", "Confirmed", "Processing", "Out for delivery", "Delivered"] as const;
/** Status -> index of the current progress step (pending_payment counts as placed). */
const STATUS_STEP: Record<ServerOrderStatus, number> = {
  pending_payment: 0,
  confirmed: 1,
  processing: 2,
  out_for_delivery: 3,
  delivered: 4,
  cancelled: -1,
};

function formatDateTime(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("en-GB", {
    day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

function StatusBadge({ status }: { status: ServerOrderStatus }) {
  return (
    <span className={cx("inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", ORDER_STATUS_CLASSES[status])}>
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}

function PaymentBadge({ order }: { order: OrderDto }) {
  const paid = order.paymentStatus === "paid";
  return (
    <span className={cx(
      "inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
      paid ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800",
    )}>
      {paid ? "Paid" : "Unpaid"}
    </span>
  );
}

export function OrderDetailsPage({ orderRef }: { orderRef: string }) {
  const { retryCart } = useCart();
  const [order, setOrder] = useState<OrderDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notFoundError, setNotFoundError] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const dto = await fetchOrder(orderRef, signal);
      setOrder(dto);
      setLoadError(null);
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "ABORTED") return;
      if (err instanceof ApiClientError && err.code === "NOT_FOUND") {
        setNotFoundError(true);
        return;
      }
      setLoadError(err instanceof Error ? err.message : "Couldn’t load this order.");
    } finally {
      setLoading(false);
    }
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- retryNonce intentionally re-creates load to trigger a refetch
  }, [orderRef, retryNonce]);

  useEffect(() => {
    const controller = new AbortController();
    // oxlint-disable-next-line react/set-state-in-effect -- load fetches from the API (external system)
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  if (notFoundError) notFound();

  async function buyAgain() {
    if (!order) return;
    setBusy(true);
    try {
      const result = await reorderOrder(order.id);
      retryCart();
      setToast(
        result.conflicts.length > 0
          ? `Added available items to your cart (${result.conflicts.length} couldn’t be added in full).`
          : result.cart.itemCount > 0
            ? `Added ${result.cart.itemCount} item${result.cart.itemCount === 1 ? "" : "s"} to your cart.`
            : "Those items are no longer available.",
      );
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Couldn’t add those items to your cart.");
    } finally {
      setBusy(false);
    }
  }

  async function retryPay() {
    if (!order) return;
    setBusy(true);
    try {
      const initiation = await retryPayment(order.id);
      window.location.assign(initiation.gatewayUrl);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Couldn’t start payment. Please retry.");
      setBusy(false);
    }
  }

  async function confirmCancel() {
    if (!order) return;
    setCancelling(true);
    try {
      const updated = await cancelOrder(order.id);
      setOrder(updated);
      setCancelOpen(false);
      setToast(`Order ${updated.publicOrderNo} cancelled.`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "This order can no longer be cancelled.");
      setCancelOpen(false);
    } finally {
      setCancelling(false);
    }
  }

  return (
    <CustomerShell>
      <div className="flex flex-col gap-6">
        {toast && <CustomerToast message={toast} onDismiss={() => setToast(null)} />}

        <div>
          <Link
            href="/orders"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:text-forest focus-visible:outline-2 focus-visible:outline-forest"
          >
            <ArrowLeft className="size-4" aria-hidden="true" /> Back to My Orders
          </Link>
        </div>

        {loading ? (
          <div aria-busy="true" aria-label="Loading order" className="flex flex-col gap-6">
            <SectionSkeleton />
            <SectionSkeleton />
          </div>
        ) : loadError || !order ? (
          <ErrorState
            title="Couldn’t load this order"
            message={loadError ?? "No order data was returned."}
            onRetry={() => setRetryNonce((n) => n + 1)}
          />
        ) : (
          <>
            <section className="flex flex-col justify-between gap-4 border-b border-line pb-5 lg:flex-row lg:items-end">
              <div className="flex flex-col gap-2">
                <h1 className="font-headline text-headline-lg-mobile text-forest md:text-headline-lg">
                  Order Details <span className="tabular-nums">{order.publicOrderNo}</span>
                </h1>
                <p className="text-sm text-muted">Placed on {formatDateTime(order.placedAt)}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={order.status} />
                  <PaymentBadge order={order} />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {(order.status === "delivered" || order.status === "cancelled") && (
                  <Button variant="outline" onClick={() => { void buyAgain(); }} disabled={busy}>
                    <RotateCcw className="size-4" aria-hidden="true" /> {busy ? "Adding…" : "Buy Again"}
                  </Button>
                )}
                {canRetryPayment(order) && (
                  <Button variant="outline" onClick={() => { void retryPay(); }} disabled={busy}>
                    <RefreshCw className="size-4" aria-hidden="true" /> {busy ? "Starting…" : "Retry Payment"}
                  </Button>
                )}
                {canCustomerCancelOrder(order) && (
                  <Button variant="danger" onClick={() => setCancelOpen(true)}>
                    Cancel Order
                  </Button>
                )}
                <Button variant="outline" onClick={() => window.print()}>
                  <Download className="size-4" aria-hidden="true" /> Download Invoice
                </Button>
                <Link
                  href="/contact"
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-900 transition-colors hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
                >
                  <LifeBuoy className="size-4" aria-hidden="true" /> Contact Support
                </Link>
              </div>
            </section>

            {/* Order progress (derived from server status; no invented milestone times) */}
            <section aria-label="Order progress" className="rounded-md border border-line bg-white p-5 shadow-sm md:p-6">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-headline text-headline-sm text-forest">Order Progress</h2>
                  <p className="mt-0.5 text-sm text-muted">Confirmed milestones from order placement to doorstep delivery.</p>
                </div>
                {order.status !== "cancelled" && (
                  <span className="rounded-full bg-cream px-2.5 py-0.5 text-xs font-semibold text-forest tabular-nums">
                    {STATUS_STEP[order.status] + 1} of {PROGRESS_STEPS.length} completed
                  </span>
                )}
              </div>

              {order.status === "cancelled" ? (
                <p role="status" className="mt-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                  This order was cancelled. Reserved stock and any coupon use were released by the server.
                </p>
              ) : (
                <ol className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 md:relative md:grid-cols-5 md:gap-3">
                  <span aria-hidden="true" className="absolute top-4 right-0 left-0 hidden h-0.5 bg-line md:block" />
                  {PROGRESS_STEPS.map((label, i) => {
                    const current = STATUS_STEP[order.status];
                    const state = i < current ? "completed" : i === current ? "current" : "upcoming";
                    return (
                      <li key={label} className="relative flex items-start gap-3 md:flex-col md:items-center md:text-center">
                        <span
                          className={cx(
                            "z-10 flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums",
                            state === "completed" && "bg-forest text-white",
                            state === "current" && "bg-amber-100 text-amber-800 ring-2 ring-amber-500/50",
                            state === "upcoming" && "border border-line bg-white text-muted",
                          )}
                          aria-hidden="true"
                        >
                          {state === "completed" ? <Check className="size-4" /> : String(i + 1).padStart(2, "0")}
                        </span>
                        <span>
                          <span className={cx("block text-sm font-semibold", state === "upcoming" ? "text-muted" : "text-forest")}>
                            {label}
                          </span>
                          {i === 0 && <span className="block text-xs text-muted">{formatDateTime(order.placedAt)}</span>}
                          <span className={cx(
                            "mt-0.5 block text-xs font-medium",
                            state === "completed" ? "text-brand" : state === "current" ? "text-amber-700" : "text-muted",
                          )}>
                            {state === "completed" ? "Completed" : state === "current" ? "In progress" : "Pending"}
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}

              {order.status === "pending_payment" && (
                <p className="mt-5 flex items-start gap-2 rounded-md bg-cream px-3 py-2.5 text-sm text-muted">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
                  Payment is still pending for this order
                  {order.paymentExpiresAt ? ` — complete payment by ${formatDateTime(order.paymentExpiresAt)}` : ""}.
                  Use Retry Payment above to continue to the gateway.
                </p>
              )}
            </section>

            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
              <div className="flex flex-col gap-6">
                {/* Items */}
                <section aria-label="Items in this order" className="rounded-md border border-line bg-white p-5 shadow-sm md:p-6">
                  <div className="flex items-baseline justify-between gap-3 border-b border-line pb-3">
                    <h2 className="font-headline text-headline-sm text-forest">Items in This Order</h2>
                    <span className="text-sm text-muted tabular-nums">
                      {order.items.reduce((s, i) => s + i.quantity, 0)} items
                    </span>
                  </div>
                  <ul className="divide-y divide-line">
                    {order.items.map((l) => (
                      <li key={l.productId} className="flex items-center gap-4 py-3.5">
                        <ProductImage src={resolveProductImage({ id: l.productId, images: [l.image] })} alt={l.name} className="size-14 shrink-0 rounded-md object-cover" />
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-forest">{l.name}</p>
                          <p className="text-sm text-muted">{l.unit}</p>
                          <p className="text-sm text-muted tabular-nums">
                            Qty: {l.quantity} × {formatPrice(poishaToTaka(l.pricePoisha))}
                          </p>
                        </div>
                        <p className="font-semibold text-forest tabular-nums">{formatPrice(poishaToTaka(l.lineSubtotalPoisha))}</p>
                      </li>
                    ))}
                  </ul>
                  <p className="flex items-center justify-between border-t border-line pt-3 text-sm text-muted">
                    <span>Total items in order</span>
                    <span className="tabular-nums">{order.items.reduce((s, i) => s + i.quantity, 0)} items</span>
                  </p>
                </section>

                {/* Payment & delivery facts */}
                <section aria-label="Payment and delivery facts" className="rounded-md border border-line bg-white p-5 shadow-sm md:p-6">
                  <h2 className="font-headline text-headline-sm text-forest">Payment &amp; Delivery</h2>
                  <dl className="mt-4 flex flex-col gap-2 text-sm">
                    <div className="flex justify-between gap-3"><dt className="text-muted">Payment Method</dt><dd className="text-right text-forest">{PAYMENT_METHOD_LABELS[order.paymentMethod]}</dd></div>
                    <div className="flex justify-between gap-3"><dt className="text-muted">Payment Status</dt><dd className="text-right text-forest">{order.paymentStatus === "paid" ? "Paid" : "Unpaid"}</dd></div>
                    <div className="flex justify-between gap-3"><dt className="text-muted">Delivery Method</dt><dd className="text-right text-forest">{DELIVERY_METHOD_LABELS[order.deliveryMethod]}</dd></div>
                    {order.couponCode && (
                      <div className="flex justify-between gap-3"><dt className="text-muted">Coupon</dt><dd className="text-right text-forest tabular-nums">{order.couponCode}</dd></div>
                    )}
                    {order.paymentExpiresAt && order.paymentStatus !== "paid" && (
                      <div className="flex justify-between gap-3"><dt className="text-muted">Pay within</dt><dd className="text-right text-forest tabular-nums">{formatDateTime(order.paymentExpiresAt)}</dd></div>
                    )}
                  </dl>
                  <p className="mt-3 text-xs text-muted">
                    {order.paymentMethod === "sslcommerz"
                      ? "Online payment is confirmed only when the gateway notifies our server — this page always reflects that server state."
                      : "Pay by cash when your order arrives."}
                  </p>
                </section>
              </div>

              <div className="flex flex-col gap-6">
                {/* Delivery information */}
                <section aria-label="Delivery information" className="rounded-md border border-line bg-white p-5 shadow-sm">
                  <h2 className="flex items-center gap-2 font-headline text-headline-sm text-forest">
                    <MapPin className="size-5 text-brand" aria-hidden="true" /> Delivery Information
                  </h2>
                  <dl className="mt-4 flex flex-col gap-3 text-sm">
                    <div>
                      <dt className="text-muted">Recipient</dt>
                      <dd className="font-medium text-forest">{order.address.name}</dd>
                      <dd className="inline-flex items-center gap-1 text-muted">
                        <Phone className="size-3.5" aria-hidden="true" /> {order.address.phone}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted">Delivery Address</dt>
                      <dd className="text-forest">
                        {[order.address.street, order.address.apartment, order.address.area, order.address.city, order.address.postalCode]
                          .filter(Boolean)
                          .join(", ")}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted">Delivery Method</dt>
                      <dd className="text-forest">{DELIVERY_METHOD_LABELS[order.deliveryMethod]}</dd>
                    </div>
                    {order.address.notes && (
                      <div>
                        <dt className="text-muted">Instructions</dt>
                        <dd className="text-forest">{order.address.notes}</dd>
                      </div>
                    )}
                  </dl>
                </section>

                {/* Payment summary */}
                <section aria-label="Payment summary" className="rounded-md border border-line bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-headline text-headline-sm text-forest">Payment Summary</h2>
                    <PaymentBadge order={order} />
                  </div>
                  <dl className="mt-4 flex flex-col gap-2 text-sm">
                    <div className="flex justify-between"><dt className="text-muted">Subtotal ({order.items.reduce((s, i) => s + i.quantity, 0)} items)</dt><dd className="tabular-nums text-forest">{formatPrice(poishaToTaka(order.totals.subtotalPoisha))}</dd></div>
                    <div className="flex justify-between">
                      <dt className="text-muted">Delivery Fee</dt>
                      <dd className="tabular-nums text-forest">{order.totals.deliveryFeePoisha == null ? "—" : formatPrice(poishaToTaka(order.totals.deliveryFeePoisha))}</dd>
                    </div>
                    {order.totals.discountPoisha > 0 && (
                      <div className="flex justify-between"><dt className="text-muted">Coupon ({order.couponCode})</dt><dd className="tabular-nums text-brand">-{formatPrice(poishaToTaka(order.totals.discountPoisha))}</dd></div>
                    )}
                    <div className="flex justify-between border-t border-line pt-2 font-semibold">
                      <dt className="text-forest">Total Amount</dt><dd className="tabular-nums text-forest">{formatPrice(poishaToTaka(order.totals.totalPoisha))}</dd>
                    </div>
                    <div className="flex justify-between"><dt className="text-muted">Amount paid</dt><dd className="tabular-nums text-forest">{formatPrice(order.paymentStatus === "paid" ? poishaToTaka(order.totals.totalPoisha) : 0)}</dd></div>
                    <div className="flex justify-between"><dt className="text-muted">Outstanding amount</dt><dd className="tabular-nums text-forest">{formatPrice(order.paymentStatus === "paid" ? 0 : poishaToTaka(order.totals.totalPoisha))}</dd></div>
                  </dl>

                  <h3 className="mt-5 flex items-center gap-2 border-t border-line pt-4 text-sm font-semibold text-forest">
                    <CreditCard className="size-4 text-brand" aria-hidden="true" /> Payment Details
                  </h3>
                  <dl className="mt-2 flex flex-col gap-2 text-sm">
                    <div className="flex justify-between gap-3"><dt className="text-muted">Payment Method</dt><dd className="text-right text-forest">{PAYMENT_METHOD_LABELS[order.paymentMethod]}</dd></div>
                    <div className="flex justify-between gap-3"><dt className="text-muted">Payment Status</dt><dd className="text-right text-forest">{order.paymentStatus === "paid" ? "Paid" : "Unpaid"}</dd></div>
                  </dl>
                  {order.paymentMethod === "sslcommerz" && order.paymentStatus !== "paid" && (
                    <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
                      Online payment is confirmed only when the gateway notifies our server. Use Retry Payment if you haven’t completed it.
                    </p>
                  )}
                </section>

                {/* Invoice & support */}
                <section aria-label="Invoice and support" className="rounded-md border border-line bg-white p-5 shadow-sm">
                  <h2 className="font-headline text-headline-sm text-forest">Invoice &amp; Support</h2>
                  <p className="mt-1 text-sm text-muted">View your itemized receipt or reach our Dhaka customer care team.</p>
                  <div className="mt-4 flex flex-col gap-2">
                    <Button variant="outline" fullWidth onClick={() => window.print()}>
                      <FileText className="size-4" aria-hidden="true" /> Preview &amp; Download Invoice
                    </Button>
                    <Link
                      href="/contact"
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-900 transition-colors hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
                    >
                      <LifeBuoy className="size-4" aria-hidden="true" /> Contact Support
                    </Link>
                  </div>
                </section>
              </div>
            </div>
          </>
        )}
      </div>

      {order && (
        <Modal
          open={cancelOpen}
          onClose={() => setCancelOpen(false)}
          title="Cancel this order?"
          description="Are you sure you want to cancel this grocery order? Reserved stock will be released."
          footer={
            <>
              <Button variant="outline" onClick={() => setCancelOpen(false)} disabled={cancelling}>Keep Order</Button>
              <Button variant="danger" onClick={() => { void confirmCancel(); }} disabled={cancelling} aria-busy={cancelling}>
                {cancelling ? "Cancelling…" : "Confirm Cancellation"}
              </Button>
            </>
          }
        >
          <p className="text-sm text-muted">
            Order number: <span className="font-semibold text-forest">{order.publicOrderNo}</span>
          </p>
        </Modal>
      )}
    </CustomerShell>
  );
}
