"use client";

/**
 * My Orders (Step 03D) — real backend orders:
 *   GET  /api/v1/orders                 (own orders, newest first)
 *   POST /api/v1/orders/:id/cancel      (only where server rules allow)
 *   POST /api/v1/orders/:id/reorder     (back into the server cart)
 *   POST /api/v1/payments/retry/:orderId (unpaid SSLCommerz orders)
 * Status/payment labels and totals come from the order DTOs; the page never
 * marks anything paid and only offers actions the server state machine allows.
 */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft, Banknote, CheckCircle2, ChevronDown, Clock, CreditCard, MapPin,
  RefreshCw, RotateCcw, Search, Truck, XCircle,
} from "lucide-react";
import { useCart } from "../lib/cart-context";
import { useSession } from "../lib/auth-client";
import { formatPrice } from "../lib/shop-data";
import { poishaToTaka } from "../lib/catalogue";
import {
  canCustomerCancelOrder, canRetryPayment, cancelOrder, DELIVERY_METHOD_LABELS,
  listOrders, ORDER_STATUS_CLASSES, ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS,
  reorderOrder, retryPayment, type OrderDto, type ServerOrderStatus,
} from "../lib/orders-api";
import { ApiClientError } from "../lib/api-client";
import { CustomerShell } from "../components/customer/CustomerSidebar";
import { CustomerToast } from "../components/customer/CustomerToast";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorState } from "../components/ui/ErrorState";
import { SectionSkeleton } from "../components/ui/Skeletons";
import { Modal } from "../components/ui/Modal";
import { Button } from "../components/ui/Button";
import { buttonClasses } from "../lib/button-classes";
import { resolveProductImage } from "../lib/product-image-resolution";
import { ProductImage } from "../components/product/ProductImage";
import { cx } from "../lib/cx";

const STATUS_TABS: Array<"All Orders" | ServerOrderStatus> = [
  "All Orders", "pending_payment", "confirmed", "processing", "out_for_delivery", "delivered", "cancelled",
];
const selectClasses =
  "h-10 w-full rounded-lg border border-line bg-white px-3 text-sm text-forest focus:outline-2 focus:outline-forest";

type SortKey = "newest" | "oldest" | "highest";

function formatDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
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

export function CustomerOrdersPage() {
  const { data: session, isPending: sessionPending } = useSession();
  const signedIn = Boolean(session?.user);
  const { retryCart } = useCart();

  const [allOrders, setAllOrders] = useState<OrderDto[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [tab, setTab] = useState<(typeof STATUS_TABS)[number]>("All Orders");
  const [query, setQuery] = useState("");
  const [dateRange, setDateRange] = useState("All Dates");
  const [payment, setPayment] = useState("All Payments");
  const [sort, setSort] = useState<SortKey>("newest");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<OrderDto | null>(null);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      try {
        const { items } = await listOrders({ page: 1, limit: 100 }, controller.signal);
        if (cancelled) return;
        setAllOrders(items);
        setLoadError(null);
        if (items[0]) setExpanded(items[0].id);
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        setAllOrders([]);
        setLoadError(err instanceof Error ? err.message : "Couldn’t load your orders.");
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [signedIn, retryNonce]);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of allOrders ?? []) map.set(o.status, (map.get(o.status) ?? 0) + 1);
    return map;
  }, [allOrders]);

  const orders = useMemo(() => {
    const latest = allOrders?.length ? Math.max(...allOrders.map((o) => +new Date(o.placedAt))) : 0;
    const list = (allOrders ?? []).filter((o) => {
      if (tab !== "All Orders" && o.status !== tab) return false;
      const q = query.trim().toLowerCase();
      if (q && !`${o.publicOrderNo} ${o.items.map((i) => i.name).join(" ")}`.toLowerCase().includes(q)) return false;
      const placed = +new Date(o.placedAt);
      const ageDays = (latest - placed) / 86_400_000;
      if (dateRange === "Last 7 Days" && ageDays > 7) return false;
      if (dateRange === "Last 30 Days" && ageDays > 30) return false;
      if (dateRange === "Year 2026" && !o.placedAt.startsWith("2026")) return false;
      if (payment === "Cash on Delivery" && o.paymentMethod !== "cod") return false;
      if (payment === "SSLCommerz" && o.paymentMethod !== "sslcommerz") return false;
      if (payment === "Paid" && o.paymentStatus !== "paid") return false;
      if (payment === "Unpaid" && o.paymentStatus === "paid") return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sort === "oldest") return +new Date(a.placedAt) - +new Date(b.placedAt);
      if (sort === "highest") return b.totals.totalPoisha - a.totals.totalPoisha;
      return +new Date(b.placedAt) - +new Date(a.placedAt);
    });
  }, [allOrders, tab, query, dateRange, payment, sort]);

  async function buyAgain(order: OrderDto) {
    setBusyId(order.id);
    try {
      const result = await reorderOrder(order.id);
      retryCart();
      const added = result.cart.itemCount;
      setToast(
        result.conflicts.length > 0
          ? `Added available items from ${result.sourceOrderNo} to your cart (${result.conflicts.length} couldn’t be added in full).`
          : added > 0
            ? `Added ${added} item${added === 1 ? "" : "s"} from ${result.sourceOrderNo} to your cart.`
            : "Those items are no longer available.",
      );
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Couldn’t add those items to your cart.");
    } finally {
      setBusyId(null);
    }
  }

  async function retryPay(order: OrderDto) {
    setBusyId(order.id);
    try {
      const initiation = await retryPayment(order.id);
      window.location.assign(initiation.gatewayUrl);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Couldn’t start payment. Please retry.");
      setBusyId(null);
    }
  }

  async function confirmCancel() {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await cancelOrder(cancelTarget.id);
      setRetryNonce((n) => n + 1);
      setToast(`Order ${cancelTarget.publicOrderNo} cancelled.`);
      setCancelTarget(null);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "This order can no longer be cancelled.");
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  }

  return (
    <CustomerShell>
      <div className="flex flex-col gap-6">
        <section className="flex flex-col justify-between gap-3 border-b border-line pb-5 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-headline text-headline-lg-mobile text-forest md:text-headline-lg">My Orders</h1>
            <p className="mt-1 text-muted">
              {allOrders == null ? "Loading your orders…" : `${allOrders.length} order${allOrders.length === 1 ? "" : "s"} — keep track of your grocery orders and payment status.`}
            </p>
          </div>
          <Link href="/shop" className={buttonClasses("outline")}>
            <ArrowLeft className="size-4" aria-hidden="true" /> Continue Shopping
          </Link>
        </section>

        {toast && <CustomerToast message={toast} onDismiss={() => setToast(null)} />}

        {sessionPending || (signedIn && allOrders == null && !loadError) ? (
          <div aria-busy="true" aria-label="Loading orders" className="flex flex-col gap-3">
            <SectionSkeleton />
            <SectionSkeleton />
            <SectionSkeleton />
          </div>
        ) : !signedIn ? (
          <EmptyState
            title="Sign in to see your orders"
            description="Your order history and payment status are tied to your FreshFly account."
            action={<Link href="/login?callbackUrl=/orders" className={buttonClasses("primary")}>Sign In</Link>}
          />
        ) : loadError ? (
          <ErrorState title="Couldn’t load your orders" message={loadError} onRetry={() => setRetryNonce((n) => n + 1)} />
        ) : (
          <>
            <section aria-label="Filter orders by status" className="flex gap-2 overflow-x-auto border-b border-line pb-3 no-scrollbar">
              {STATUS_TABS.map((s) => {
                const active = tab === s;
                const count = s === "All Orders" ? (allOrders?.length ?? 0) : (counts.get(s) ?? 0);
                const label = s === "All Orders" ? s : ORDER_STATUS_LABELS[s];
                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTab(s)}
                    className={cx(
                      "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-forest",
                      active ? "bg-forest text-white" : "border border-line bg-white text-forest hover:bg-cream",
                    )}
                  >
                    {label}
                    <span className={cx("rounded-full px-1.5 text-xs tabular-nums", active ? "bg-white/20" : "bg-cream text-muted")}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </section>

            <section aria-label="Search and filter orders" className="grid grid-cols-1 items-center gap-3 md:grid-cols-12">
              <div className="relative md:col-span-5">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by order number or item…"
                  aria-label="Search orders"
                  className="h-10 w-full rounded-lg border border-line bg-white pr-3 pl-9 text-sm text-forest placeholder:text-neutral-400 focus:outline-2 focus:outline-forest"
                />
              </div>
              <select value={dateRange} onChange={(e) => setDateRange(e.target.value)} aria-label="Filter by date range" className={cx(selectClasses, "md:col-span-3")}>
                {["All Dates", "Last 30 Days", "Last 7 Days", "Year 2026"].map((o) => <option key={o}>{o}</option>)}
              </select>
              <select value={payment} onChange={(e) => setPayment(e.target.value)} aria-label="Filter by payment status" className={cx(selectClasses, "md:col-span-2")}>
                {["All Payments", "Paid", "Unpaid", "Cash on Delivery", "SSLCommerz"].map((o) => <option key={o}>{o}</option>)}
              </select>
              <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort orders" className={cx(selectClasses, "md:col-span-2")}>
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="highest">Highest Total</option>
              </select>
            </section>

            {orders.length === 0 ? (
              <EmptyState
                icon={<Search className="size-10" />}
                title={(allOrders?.length ?? 0) === 0 ? "No orders yet" : "No orders match your filters"}
                description={(allOrders?.length ?? 0) === 0 ? "When you place an order, it will appear here with live status and payment details." : "Try a different status, date range, or search term."}
                action={
                  (allOrders?.length ?? 0) === 0 ? (
                    <Link href="/shop" className={buttonClasses("primary")}>Start Shopping</Link>
                  ) : (
                    <Button
                      variant="outline"
                      onClick={() => { setTab("All Orders"); setQuery(""); setDateRange("All Dates"); setPayment("All Payments"); }}
                    >
                      Clear Filters
                    </Button>
                  )
                }
              />
            ) : (
              <section aria-label="Your orders" className="flex flex-col gap-3">
                <div className="hidden grid-cols-12 gap-4 border-b border-line px-4 py-2 text-xs font-semibold tracking-wider text-muted uppercase lg:grid">
                  <span className="col-span-3">Order &amp; Date</span>
                  <span className="col-span-3">Items</span>
                  <span className="col-span-2">Order Status</span>
                  <span className="col-span-2">Payment</span>
                  <span className="col-span-2 text-right">Total &amp; Actions</span>
                </div>

                {orders.map((order) => (
                  <OrderRow
                    key={order.id}
                    order={order}
                    expanded={expanded === order.id}
                    busy={busyId === order.id}
                    onToggle={() => setExpanded(expanded === order.id ? null : order.id)}
                    onBuyAgain={() => { void buyAgain(order); }}
                    onRetry={() => { void retryPay(order); }}
                    onCancel={() => setCancelTarget(order)}
                  />
                ))}
              </section>
            )}
          </>
        )}
      </div>

      <Modal
        open={cancelTarget !== null}
        onClose={() => setCancelTarget(null)}
        title="Cancel this order?"
        description="Are you sure you want to cancel this grocery order? Reserved stock will be released."
        footer={
          <>
            <Button variant="outline" onClick={() => setCancelTarget(null)} disabled={cancelling}>Keep Order</Button>
            <Button variant="danger" onClick={() => { void confirmCancel(); }} disabled={cancelling} aria-busy={cancelling}>
              {cancelling ? "Cancelling…" : "Confirm Cancellation"}
            </Button>
          </>
        }
      >
        {cancelTarget && (
          <p className="text-sm text-muted">
            Order number: <span className="font-semibold text-forest">{cancelTarget.publicOrderNo}</span>
          </p>
        )}
      </Modal>
    </CustomerShell>
  );
}

function statusIcon(status: ServerOrderStatus) {
  switch (status) {
    case "delivered": return <CheckCircle2 className="size-5 text-brand" aria-hidden="true" />;
    case "out_for_delivery": return <Truck className="size-5 text-violet-700" aria-hidden="true" />;
    case "cancelled": return <XCircle className="size-5 text-error" aria-hidden="true" />;
    case "processing":
    case "pending_payment": return <Clock className="size-5 text-amber-600" aria-hidden="true" />;
    default: return <CheckCircle2 className="size-5 text-blue-600" aria-hidden="true" />;
  }
}

function OrderRow({
  order,
  expanded,
  busy,
  onToggle,
  onBuyAgain,
  onRetry,
  onCancel,
}: {
  order: OrderDto;
  expanded: boolean;
  busy: boolean;
  onToggle: () => void;
  onBuyAgain: () => void;
  onRetry: () => void;
  onCancel: () => void;
}) {
  const detailHref = `/orders/${encodeURIComponent(order.publicOrderNo)}`;
  const itemCount = order.items.reduce((s, i) => s + i.quantity, 0);
  const summary = order.items.slice(0, 2).map((i) => i.name).join(", ") + (order.items.length > 2 ? ` +${order.items.length - 2} more` : "");
  const cancellable = canCustomerCancelOrder(order);
  const showBuyAgain = order.status === "delivered" || order.status === "cancelled";

  return (
    <article className="overflow-hidden rounded-md border border-line bg-white shadow-sm">
      <div className="grid grid-cols-1 items-start gap-4 p-4 lg:grid-cols-12 lg:items-center">
        <div className="flex items-start justify-between gap-2 lg:col-span-3 lg:justify-start">
          <div className="flex items-center gap-2">
            {statusIcon(order.status)}
            <div>
              <p className="font-semibold text-forest tabular-nums">{order.publicOrderNo}</p>
              <p className="text-sm text-muted">{formatDate(order.placedAt)}</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 lg:col-span-3">
          <span className="flex shrink-0 -space-x-2" aria-hidden="true">
            {order.items.slice(0, 3).map((l) => (
              <ProductImage
                key={l.productId}
                src={resolveProductImage({ id: l.productId, images: [l.image] })}
                alt={l.name}
                className="size-9 rounded-full border-2 border-white object-cover"
              />
            ))}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-forest">{summary}</p>
            <p className="text-sm text-muted tabular-nums">{itemCount} items</p>
          </div>
        </div>

        <div className="flex items-center gap-2 lg:col-span-2">
          <StatusBadge status={order.status} />
        </div>

        <div className="flex flex-col items-start gap-1 lg:col-span-2">
          <PaymentBadge order={order} />
          <p className="inline-flex items-center gap-1 text-sm text-muted">
            {order.paymentMethod === "cod"
              ? <Banknote className="size-4" aria-hidden="true" />
              : <CreditCard className="size-4" aria-hidden="true" />}
            {PAYMENT_METHOD_LABELS[order.paymentMethod]}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 lg:col-span-2 lg:flex-col lg:items-end">
          <p className="text-base font-bold text-forest tabular-nums">{formatPrice(poishaToTaka(order.totals.totalPoisha))}</p>
          <div className="flex flex-wrap items-center gap-1.5">
            {showBuyAgain && (
              <button type="button" onClick={onBuyAgain} disabled={busy} className="inline-flex items-center gap-1 rounded-md border border-line px-2.5 py-1.5 text-xs font-semibold text-forest transition-colors hover:bg-cream disabled:opacity-60">
                <RotateCcw className="size-3.5" aria-hidden="true" /> {busy ? "Adding…" : "Buy Again"}
              </button>
            )}
            {order.status === "out_for_delivery" && (
              <Link href={detailHref} className="inline-flex items-center gap-1 rounded-md bg-forest px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-brand focus-visible:outline-2 focus-visible:outline-forest">
                <MapPin className="size-3.5" aria-hidden="true" /> Track Order
              </Link>
            )}
            {canRetryPayment(order) && (
              <button type="button" onClick={onRetry} disabled={busy} className="inline-flex items-center gap-1 rounded-md bg-forest px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-brand disabled:opacity-60">
                <RefreshCw className="size-3.5" aria-hidden="true" /> {busy ? "Starting…" : "Retry Payment"}
              </button>
            )}
            {cancellable && (
              <button type="button" onClick={onCancel} className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-error transition-colors hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-error">
                Cancel Order
              </button>
            )}
            <Link href={detailHref} className="inline-flex items-center gap-1 rounded-md border border-line px-2.5 py-1.5 text-xs font-semibold text-brand transition-colors hover:bg-cream focus-visible:outline-2 focus-visible:outline-forest">
              View Details
            </Link>
            <button
              type="button"
              aria-expanded={expanded}
              onClick={onToggle}
              aria-label={`${expanded ? "Hide" : "Show"} items for ${order.publicOrderNo}`}
              className="inline-flex size-7 items-center justify-center rounded-md border border-line text-muted transition-colors hover:text-forest focus-visible:outline-2 focus-visible:outline-forest"
            >
              <ChevronDown className={cx("size-4 transition-transform", expanded && "rotate-180")} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {expanded && (
        <div className="grid grid-cols-1 gap-5 border-t border-line bg-cream px-4 py-4 md:grid-cols-2">
          <div>
            <h3 className="mb-2 text-sm font-semibold text-forest">Items Ordered</h3>
            <ul className="flex flex-col gap-1.5 text-sm">
              {order.items.map((l) => (
                <li key={l.productId} className="flex items-baseline justify-between gap-3">
                  <span className="text-muted">
                    {l.name} ({l.unit}) × {l.quantity}
                  </span>
                  <span className="font-medium text-forest tabular-nums">{formatPrice(poishaToTaka(l.lineSubtotalPoisha))}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="mb-2 text-sm font-semibold text-forest">Delivery &amp; Payment</h3>
            <p className="text-sm text-muted">
              {[order.address.street, order.address.area, order.address.city].filter(Boolean).join(", ")}
            </p>
            <p className="mt-1 text-sm text-muted">
              {order.paymentStatus === "paid" ? "Paid via" : order.paymentMethod === "cod" ? "Due on delivery via" : "Unpaid via"} —{" "}
              {PAYMENT_METHOD_LABELS[order.paymentMethod]} · {DELIVERY_METHOD_LABELS[order.deliveryMethod]}
            </p>
            <dl className="mt-3 flex flex-col gap-1 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd className="tabular-nums text-forest">{formatPrice(poishaToTaka(order.totals.subtotalPoisha))}</dd></div>
              <div className="flex justify-between">
                <dt className="text-muted">Delivery Fee</dt>
                <dd className="tabular-nums text-forest">{order.totals.deliveryFeePoisha == null ? "—" : formatPrice(poishaToTaka(order.totals.deliveryFeePoisha))}</dd>
              </div>
              {order.totals.discountPoisha > 0 && (
                <div className="flex justify-between"><dt className="text-muted">Coupon ({order.couponCode})</dt><dd className="tabular-nums text-brand">-{formatPrice(poishaToTaka(order.totals.discountPoisha))}</dd></div>
              )}
              <div className="flex justify-between border-t border-line pt-1.5 font-semibold">
                <dt className="text-forest">{order.paymentStatus === "paid" ? "Total Paid" : order.paymentMethod === "cod" ? "Due on Delivery" : "Total"}</dt>
                <dd className="tabular-nums text-forest">{formatPrice(poishaToTaka(order.totals.totalPoisha))}</dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </article>
  );
}
