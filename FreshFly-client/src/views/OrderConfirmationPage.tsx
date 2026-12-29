"use client";

/**
 * Order confirmation (Step 03D) — displays ONLY server-fetched order state:
 *   GET  /api/v1/orders/:idOrPublicNo
 *   POST /api/v1/payments/retry/:orderId   (unpaid SSLCommerz orders only)
 * The browser return from the gateway lands here via the server's
 * /payments/return redirect (?orderId=<publicOrderNo>); that redirect is
 * never treated as proof of payment. Paid/COD-confirmed states come from
 * the order DTO (IPN-verified server-side for online payments).
 */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight, Banknote, CheckCircle2, CircleAlert, Clock3, CreditCard, Loader2, MapPin, RefreshCw, Truck,
} from "lucide-react";
import { CheckoutStepper } from "../components/customer/CheckoutStepper";
import { Container } from "../components/ui/Container";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorState } from "../components/ui/ErrorState";
import { buttonClasses } from "../lib/button-classes";
import { formatPrice } from "../lib/shop-data";
import { poishaToTaka, PRODUCT_IMAGE_FALLBACK } from "../lib/catalogue";
import {
  canRetryPayment, DELIVERY_METHOD_LABELS, fetchOrder, fetchPaymentStatus,
  ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, retryPayment, type OrderDto, type PaymentStatusDto,
} from "../lib/orders-api";
import { ApiClientError } from "../lib/api-client";
import { cx } from "../lib/cx";

function formatDateTime(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("en-GB", {
    day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

function formatAddress(order: OrderDto): string {
  const a = order.address;
  return [a.street, a.apartment, a.area, a.city, a.postalCode].filter(Boolean).join(", ");
}

export function OrderConfirmationPage() {
  const searchParams = useSearchParams();
  const orderRef = searchParams.get("orderId") ?? "";
  const paymentReturn = searchParams.get("paymentReturn") === "1";
  const [order, setOrder] = useState<OrderDto | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatusDto | null>(null);
  const [paymentStatusError, setPaymentStatusError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [payBusy, setPayBusy] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [pollCount, setPollCount] = useState(0);

  const load = useCallback(async (signal?: AbortSignal) => {
    if (!orderRef) { setLoading(false); return; }
    try {
      const dto = await fetchOrder(orderRef, signal);
      setOrder(dto);
      setError(null);
      if (dto.paymentMethod === "sslcommerz") {
        try {
          setPaymentStatus(await fetchPaymentStatus(dto.id, signal));
          setPaymentStatusError(null);
        } catch (paymentError) {
          if (paymentError instanceof ApiClientError && paymentError.code === "ABORTED") return;
          setPaymentStatus(null);
          setPaymentStatusError(paymentError instanceof Error ? paymentError.message : "Couldn’t refresh payment status.");
        }
      } else {
        setPaymentStatus(null);
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "ABORTED") return;
      setError(err instanceof Error ? err.message : "Couldn’t load your order.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderRef, retryNonce]);

  useEffect(() => {
    const controller = new AbortController();
    // oxlint-disable-next-line react/set-state-in-effect -- load fetches from the API (external system)
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  useEffect(() => {
    const latestStatus = paymentStatus?.latestAttempt?.status;
    if (
      !paymentReturn ||
      !order ||
      order.paymentMethod !== "sslcommerz" ||
      order.paymentStatus === "paid" ||
      ["failed", "cancelled", "expired"].includes(latestStatus ?? "") ||
      pollCount >= 10
    ) return;
    const timer = window.setTimeout(() => {
      setPollCount((count) => count + 1);
      setRetryNonce((nonce) => nonce + 1);
    }, 1_500);
    return () => window.clearTimeout(timer);
  }, [paymentReturn, order, paymentStatus?.latestAttempt?.status, pollCount]);

  async function onPayNow() {
    if (!order) return;
    setPayBusy(true);
    setPayError(null);
    try {
      const initiation = await retryPayment(order.id);
      window.location.assign(initiation.gatewayUrl);
    } catch (err) {
      setPayError(err instanceof Error ? err.message : "Couldn’t start payment. Please retry.");
      setPayBusy(false);
    }
  }

  if (loading) {
    return (
      <Container className="py-12">
        <p className="flex items-center gap-2 text-muted" role="status">
          <Loader2 className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          Loading your order…
        </p>
      </Container>
    );
  }

  if (!orderRef) {
    return (
      <Container className="py-12">
        <EmptyState
          title="No order to show"
          description="This page follows a placed order. Browse your orders to track deliveries and payments."
          action={<Link href="/orders" className={buttonClasses("primary")}>View My Orders</Link>}
        />
      </Container>
    );
  }

  if (error || !order) {
    return (
      <Container className="py-8 md:py-12">
        <ErrorState
          title="Couldn’t load your order"
          message={error ?? "No order data was returned."}
          onRetry={() => setRetryNonce((n) => n + 1)}
        />
      </Container>
    );
  }

  const isCod = order.paymentMethod === "cod";
  const paid = order.paymentStatus === "paid";
  const cancelled = order.status === "cancelled";
  const latestAttemptStatus = paymentStatus?.latestAttempt?.status;
  const confirmed = order.status === "confirmed" || order.status === "processing"
    || order.status === "out_for_delivery" || order.status === "delivered";
  const itemCount = order.items.reduce((s, i) => s + i.quantity, 0);

  const header = cancelled ? {
    icon: <CircleAlert className="size-10 text-error" aria-hidden="true" />,
    pill: "bg-red-100 text-red-800", pillText: "Cancelled",
    title: "Order cancelled",
    text: "This order was cancelled. Any reserved stock and coupon use were released by the server.",
  } : paid ? {
    icon: <CheckCircle2 className="size-10 text-brand" aria-hidden="true" />,
    pill: "bg-green-100 text-green-800", pillText: "Paid",
    title: "Payment verified — thank you!",
    text: "Your payment was confirmed by the payment gateway on the server. Your groceries are being prepared.",
  } : isCod && confirmed ? {
    icon: <Banknote className="size-10 text-brand" aria-hidden="true" />,
    pill: "bg-amber-100 text-amber-800", pillText: "Confirmed — pay on delivery",
    title: "Order confirmed!",
    text: "Please pay by cash when your groceries arrive. Keep the order number handy for our rider.",
  } : paymentStatus?.latestAttempt?.riskHold ? {
    icon: <Clock3 className="size-10 text-warning" aria-hidden="true" />,
    pill: "bg-amber-100 text-amber-800", pillText: "Payment under review",
    title: "Payment is being reviewed",
    text: "Fresh Fly is reviewing this payment before confirming the order. Please don’t retry or make another payment for this order yet.",
  } : latestAttemptStatus === "failed" ? {
    icon: <CircleAlert className="size-10 text-error" aria-hidden="true" />,
    pill: "bg-red-100 text-red-800", pillText: "Payment failed",
    title: "Payment wasn’t completed",
    text: "Your order is still unpaid. You can safely retry using SSLCommerz below.",
  } : latestAttemptStatus === "cancelled" ? {
    icon: <CircleAlert className="size-10 text-warning" aria-hidden="true" />,
    pill: "bg-amber-100 text-amber-800", pillText: "Payment cancelled",
    title: "Payment was cancelled",
    text: "Your order remains unpaid and reserved. Retry payment below if you still want to complete this order.",
  } : order.status === "pending_payment" ? {
    icon: <Clock3 className="size-10 text-warning" aria-hidden="true" />,
    pill: "bg-amber-100 text-amber-800", pillText: "Payment pending",
    title: "Order placed — payment pending",
    text: "Your order is reserved, but online payment hasn’t been confirmed yet. Complete payment below, or it may expire after the payment window.",
  } : {
    icon: <CheckCircle2 className="size-10 text-brand" aria-hidden="true" />,
    pill: "bg-blue-100 text-blue-800", pillText: ORDER_STATUS_LABELS[order.status],
    title: "Order received",
    text: "We’ve received your order and will update its status as it moves through fulfilment.",
  };

  const detail = (label: string, value: string) => (
    <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-semibold text-forest tabular-nums">{value}</dd>
    </div>
  );

  return (
    <Container className="py-8 md:py-12">
      <div className="mx-auto flex max-w-3xl flex-col gap-8">
        <div className="flex flex-col items-center gap-4 text-center">
          <CheckoutStepper current={paid || (isCod && confirmed) ? 3 : 2} />
          <span className={cx("inline-flex rounded-full px-3 py-1 text-xs font-bold", header.pill)}>{header.pillText}</span>
          <div className="flex flex-col items-center gap-3">
            {header.icon}
            <h1 className="font-headline text-headline-lg-mobile text-forest md:text-headline-lg">{header.title}</h1>
            <p className="max-w-md text-muted">{header.text}</p>
          </div>
        </div>

        {order.demoCheckout && (
          <p role="status" className="rounded-lg border border-line bg-cream px-4 py-3 text-sm text-forest">
            Sandbox sample checkout: sample items are test data only. They do not reserve genuine inventory or count toward genuine business metrics.
          </p>
        )}

        {cancelled && (
          <ol aria-label="Order progress" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <li className="flex items-center gap-3 rounded-lg border border-line bg-white p-4 shadow-sm">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-softlime text-brand">
                <CheckCircle2 className="size-5" aria-hidden="true" />
              </span>
              <span className="text-sm font-semibold text-forest">Order created</span>
            </li>
            <li className="flex items-center gap-3 rounded-lg border border-line bg-white p-4 shadow-sm">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-error">
                <CircleAlert className="size-5" aria-hidden="true" />
              </span>
              <span className="text-sm font-semibold text-forest">Cancelled</span>
            </li>
          </ol>
        )}

        {!cancelled && (paid || isCod) && (
          <ol aria-label="Order progress" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <li className="flex items-center gap-3 rounded-lg border border-line bg-white p-4 shadow-sm">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-softlime text-brand">
                <CheckCircle2 className="size-5" aria-hidden="true" />
              </span>
              <span className="text-sm font-semibold text-forest">Order created</span>
            </li>
            <li className="flex items-center gap-3 rounded-lg border border-line bg-white p-4 shadow-sm">
              <span className={cx("flex size-10 shrink-0 items-center justify-center rounded-full",
                paid || confirmed ? "bg-softlime text-brand" : "bg-cream text-muted")}>
                {isCod ? <Banknote className="size-5" aria-hidden="true" /> : <CreditCard className="size-5" aria-hidden="true" />}
              </span>
              <span className="text-sm font-semibold text-forest">
                {isCod ? "Payment due on delivery" : "Payment verified by server"}
              </span>
            </li>
          </ol>
        )}

        <section aria-label="Order details" className="rounded-lg border border-line bg-white p-5 shadow-sm sm:p-6">
          <dl className="divide-y divide-line">
            {detail("Order number", order.publicOrderNo)}
            {detail("Order status", ORDER_STATUS_LABELS[order.status])}
            {detail("Placed", formatDateTime(order.placedAt))}
            {detail("Payment method", PAYMENT_METHOD_LABELS[order.paymentMethod])}
            {detail(
              "Payment status",
              paid ? "Paid" : latestAttemptStatus === "initiated" ? "Awaiting gateway confirmation" : "Unpaid",
            )}
            {detail("Delivery method", DELIVERY_METHOD_LABELS[order.deliveryMethod])}
            <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
              <dt className="text-muted">Subtotal</dt>
              <dd className="text-right font-semibold text-forest tabular-nums">{formatPrice(poishaToTaka(order.totals.subtotalPoisha))}</dd>
            </div>
            {order.totals.discountPoisha > 0 && (
              <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
                <dt className="text-muted">Coupon Discount{order.couponCode ? ` (${order.couponCode})` : ""}</dt>
                <dd className="text-right font-semibold text-brand tabular-nums">−{formatPrice(poishaToTaka(order.totals.discountPoisha))}</dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
              <dt className="text-muted">Delivery Fee</dt>
              <dd className="text-right font-semibold text-forest tabular-nums">
                {order.totals.deliveryFeePoisha == null ? "—" : formatPrice(poishaToTaka(order.totals.deliveryFeePoisha))}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
              <dt className="text-muted">{order.paymentMethod === "sslcommerz" && !paid ? "Final amount due" : "Total"}</dt>
              <dd className="text-right font-semibold text-forest tabular-nums">{formatPrice(poishaToTaka(order.totals.totalPoisha))}</dd>
            </div>
            {order.paymentExpiresAt && !paid && !cancelled && (
              detail("Pay within", formatDateTime(order.paymentExpiresAt))
            )}
          </dl>

          {canRetryPayment(order) && !paymentStatus?.latestAttempt?.riskHold && (
            <div className="mt-4 flex flex-col gap-3">
              <p className="text-sm text-muted">
                Final payable amount confirmed by Fresh Fly:{" "}
                <strong className="text-forest">{formatPrice(poishaToTaka(order.totals.totalPoisha))} BDT</strong>
              </p>
              <button
                type="button" onClick={() => { void onPayNow(); }} disabled={payBusy} aria-busy={payBusy}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-forest px-6 text-base font-semibold text-white shadow-md transition-colors hover:bg-brand disabled:opacity-60"
              >
                {payBusy
                  ? <><Loader2 className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> Starting payment…</>
                  : <><RefreshCw className="size-5" aria-hidden="true" /> Pay {formatPrice(poishaToTaka(order.totals.totalPoisha))} with SSLCommerz</>}
              </button>
              {payError && (
                <p role="alert" className="text-sm font-medium text-error">{payError}</p>
              )}
              <p className="text-xs text-muted">
                You’ll continue to the SSLCommerz hosted payment page. This order is marked paid only
                after the gateway confirms payment to our server.
              </p>
            </div>
          )}
          {order.paymentMethod === "sslcommerz" && !paid && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted" role="status" aria-live="polite">
                {paymentStatusError
                  ? paymentStatusError
                  : paymentReturn && latestAttemptStatus === "initiated"
                    ? "Checking verified payment status with the server…"
                    : latestAttemptStatus === "initiated"
                      ? "Waiting for the server to confirm this payment."
                      : "Payment status is read from Fresh Fly’s server."}
              </p>
              <button
                type="button"
                onClick={() => { setPollCount(0); setRetryNonce((nonce) => nonce + 1); }}
                className="text-sm font-semibold text-brand underline underline-offset-2 hover:text-forest"
              >
                Check status again
              </button>
            </div>
          )}
        </section>

        {!cancelled && (
          <section aria-label="Delivery and items" className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-line bg-white p-5 shadow-sm">
              <h2 className="inline-flex items-center gap-2 font-headline text-headline-sm text-forest">
                <MapPin className="size-5 text-brand" aria-hidden="true" /> Delivery address
              </h2>
              <p className="mt-1 text-sm font-medium text-forest">{order.address.name} · {order.address.phone}</p>
              <p className="mt-2 text-sm text-muted">{formatAddress(order)}</p>
              {order.address.notes && <p className="mt-1 text-sm text-muted">{order.address.notes}</p>}
            </div>
            <div className="rounded-lg border border-line bg-white p-5 shadow-sm">
              <h2 className="inline-flex items-center gap-2 font-headline text-headline-sm text-forest">
                <Truck className="size-5 text-brand" aria-hidden="true" /> Items ({itemCount})
              </h2>
              <ul className="mt-3 flex flex-col gap-2.5">
                {order.items.map((item) => (
                  <li key={item.productId} className="flex items-center gap-3 text-sm">
                    <img src={item.image ?? PRODUCT_IMAGE_FALLBACK} alt="" loading="lazy"
                      className="size-10 shrink-0 rounded-md bg-cream object-cover" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-forest">{item.name}</span>
                      {item.isTestData && <span className="block text-xs font-semibold text-brand">Sample item</span>}
                      <span className="block text-xs text-muted tabular-nums">
                        {item.unit} × {item.quantity} · {formatPrice(poishaToTaka(item.pricePoisha))}
                      </span>
                    </span>
                    <span className="font-semibold text-forest tabular-nums">
                      {formatPrice(poishaToTaka(item.lineSubtotalPoisha))}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        <div className="flex flex-col gap-3 sm:flex-row">
          <Link href={`/orders/${encodeURIComponent(order.publicOrderNo)}`} className={buttonClasses("primary", "lg", "flex-1")}>
            Track in My Orders <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <Link href="/shop" className={buttonClasses("outline", "lg", "flex-1")}>Continue Shopping</Link>
        </div>

      </div>
    </Container>
  );
}
