"use client";

/**
 * Admin Orders (Step 03E) — GET /admin/orders(+/:id), PATCH status.
 * Transitions follow the canonical state machine; the server additionally
 * refuses fulfilment for unpaid SSLCommerz orders and cross-store roll-up
 * conflicts — those errors surface verbatim. No refund actions exist here
 * because no admin refund endpoint is exposed.
 */
import { useEffect, useState } from "react";
import {
  fetchAdminOrder, fetchAdminOrders, setAdminOrderStatus, ORDER_TRANSITIONS,
  type AdminOrderDetailDto, type AdminOrderDto,
} from "../lib/admin-api";
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, type ServerOrderStatus } from "../lib/orders-api";
import { ApiClientError } from "../lib/api-client";
import { poishaToTaka } from "../lib/catalogue";
import { resolveProductImage } from "../lib/product-image-resolution";
import { ProductImage } from "../components/product/ProductImage";
import { formatPrice } from "../lib/shop-data";
import {
  AdminPageHeader, AdminStatusBadge, ConfirmDialog, DetailRow, Drawer, DrawerSection,
  FeedbackBanner, Pagination, type Feedback,
} from "../components/admin/admin-ui";
import { ErrorState } from "../components/ui/ErrorState";
import { SectionSkeleton } from "../components/ui/Skeletons";
import { Button } from "../components/ui/Button";
import { cx } from "../lib/cx";

const selectClasses =
  "h-10 rounded-lg border border-line bg-white px-3 text-sm text-forest focus:outline-2 focus:outline-forest";

function fmtDate(value: string) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
function money(poisha: number) { return formatPrice(poishaToTaka(poisha)); }
function paymentLabel(o: AdminOrderDto) { return o.paymentStatus === "paid" ? "Paid" : "Unpaid"; }

export function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrderDto[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [detail, setDetail] = useState<AdminOrderDetailDto | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [confirmTransition, setConfirmTransition] = useState<{ order: AdminOrderDto; next: ServerOrderStatus } | null>(null);
  const PAGE_LIMIT = 20;

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      try {
        const { items, meta } = await fetchAdminOrders(
          {
            q: query.trim() || undefined,
            status: status || undefined,
            paymentStatus: paymentStatus || undefined,
            paymentMethod: paymentMethod || undefined,
            page, limit: PAGE_LIMIT,
          },
          controller.signal,
        );
        if (!cancelled) { setOrders(items); setTotal(meta.total); setError(null); }
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        setOrders([]); setError(err instanceof Error ? err.message : "Couldn’t load orders.");
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [query, status, paymentStatus, paymentMethod, page, retryNonce]);

  async function openDetail(id: string) {
    setDetailLoading(true);
    try {
      setDetail(await fetchAdminOrder(id));
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Couldn’t load this order." });
    } finally {
      setDetailLoading(false);
    }
  }

  async function applyTransition() {
    if (!confirmTransition) return;
    const { order, next } = confirmTransition;
    setConfirmTransition(null);
    try {
      const updated = await setAdminOrderStatus(order.id, next);
      setOrders((prev) => (prev ?? []).map((o) => (o.id === updated.id ? { ...o, ...updated } : o)));
      if (detail?.id === updated.id) {
        setDetail((prev) => (prev ? { ...prev, ...updated } : prev));
      }
      setFeedback({ kind: "success", text: `${updated.publicOrderNo} is now ${ORDER_STATUS_LABELS[updated.status]}.` });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Couldn’t update this order." });
    }
  }

  const pageCount = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        crumb="Orders"
        title="Orders"
        description="All marketplace orders. Status moves one canonical step at a time and is enforced server-side."
      />
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <section aria-label="Filter orders" className="flex flex-col gap-3 rounded-md border border-line bg-white p-4 shadow-sm lg:flex-row lg:items-center">
        <input
          type="search" value={query} aria-label="Search by order number"
          onChange={(e) => { setQuery(e.target.value); setPage(1); }}
          placeholder="Search order number…"
          className="h-10 flex-1 rounded-lg border border-line bg-white px-3 text-sm text-forest placeholder:text-neutral-400 focus:outline-2 focus:outline-forest"
        />
        <select value={status} aria-label="Filter by order status" className={cx(selectClasses, "lg:w-48")}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All Statuses</option>
          {(Object.keys(ORDER_STATUS_LABELS) as ServerOrderStatus[]).map((s) => (
            <option key={s} value={s}>{ORDER_STATUS_LABELS[s]}</option>
          ))}
        </select>
        <select value={paymentStatus} aria-label="Filter by payment status" className={cx(selectClasses, "lg:w-40")}
          onChange={(e) => { setPaymentStatus(e.target.value); setPage(1); }}>
          <option value="">All Payments</option>
          <option value="unpaid">Unpaid</option>
          <option value="paid">Paid</option>
        </select>
        <select value={paymentMethod} aria-label="Filter by payment method" className={cx(selectClasses, "lg:w-44")}
          onChange={(e) => { setPaymentMethod(e.target.value); setPage(1); }}>
          <option value="">All Methods</option>
          <option value="cod">Cash on Delivery</option>
          <option value="sslcommerz">SSLCommerz</option>
        </select>
      </section>

      {error ? (
        <ErrorState title="Couldn’t load orders" message={error} onRetry={() => setRetryNonce((n) => n + 1)} />
      ) : orders == null ? (
        <div aria-busy="true" aria-label="Loading orders" className="flex flex-col gap-3"><SectionSkeleton /><SectionSkeleton /></div>
      ) : orders.length === 0 ? (
        <p className="rounded-md border border-dashed border-line bg-white px-4 py-10 text-center text-muted">No orders match these filters.</p>
      ) : (
        <>
          <section aria-label="Orders" className="overflow-x-auto rounded-lg border border-line bg-white shadow-sm">
            <table className="w-full min-w-[840px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs tracking-wider text-muted uppercase">
                  <th className="px-4 py-3 font-semibold">Order</th>
                  <th className="px-4 py-3 font-semibold">Items</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Payment</th>
                  <th className="px-4 py-3 font-semibold">Total</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-cream">
                    <td className="px-4 py-3">
                      <p className="font-medium text-forest tabular-nums">{o.publicOrderNo}</p>
                      <p className="text-xs text-muted">{fmtDate(o.placedAt)}</p>
                    </td>
                    <td className="px-4 py-3 text-muted tabular-nums">{o.itemCount} items</td>
                    <td className="px-4 py-3"><AdminStatusBadge value={ORDER_STATUS_LABELS[o.status]} /></td>
                    <td className="px-4 py-3">
                      <AdminStatusBadge value={paymentLabel(o)} />
                      <p className="mt-0.5 text-xs text-muted">{PAYMENT_METHOD_LABELS[o.paymentMethod]}</p>
                    </td>
                    <td className="px-4 py-3 font-medium text-forest tabular-nums">{money(o.totals.totalPoisha)}</td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="outline" size="sm" onClick={() => { void openDetail(o.id); }}>View</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <Pagination page={page} pageCount={pageCount} onPage={setPage} label="Orders pagination" />
        </>
      )}

      <Drawer open={detail !== null || detailLoading} title={detail ? detail.publicOrderNo : "Order details"} onClose={() => setDetail(null)}>
        {detailLoading || !detail ? (
          <SectionSkeleton />
        ) : (
          <>
            <DrawerSection title="Summary">
              <DetailRow label="Customer ID">{detail.userId}</DetailRow>
              <DetailRow label="Placed">{fmtDate(detail.placedAt)}</DetailRow>
              <DetailRow label="Status">{ORDER_STATUS_LABELS[detail.status]}</DetailRow>
              <DetailRow label="Payment">{paymentLabel(detail)} · {PAYMENT_METHOD_LABELS[detail.paymentMethod]}</DetailRow>
              <DetailRow label="Delivery">{detail.deliveryMethod}</DetailRow>
              <DetailRow label="Subtotal">{money(detail.totals.subtotalPoisha)}</DetailRow>
              {detail.totals.discountPoisha > 0 && (
                <DetailRow label={`Coupon (${detail.couponCode ?? ""})`}>−{money(detail.totals.discountPoisha)}</DetailRow>
              )}
              <DetailRow label="Delivery Fee">
                {detail.totals.deliveryFeePoisha == null ? "—" : money(detail.totals.deliveryFeePoisha)}
              </DetailRow>
              <DetailRow label="Total">{money(detail.totals.totalPoisha)}</DetailRow>
            </DrawerSection>

            <DrawerSection title="Move status">
              {ORDER_TRANSITIONS[detail.status].length === 0 ? (
                <p className="text-sm text-muted">No further transitions from {ORDER_STATUS_LABELS[detail.status]}.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {ORDER_TRANSITIONS[detail.status].map((next) => (
                    <Button
                      key={next} variant={next === "cancelled" ? "danger" : "outline"} size="sm"
                      onClick={() => setConfirmTransition({ order: detail, next })}
                    >
                      → {ORDER_STATUS_LABELS[next]}
                    </Button>
                  ))}
                </div>
              )}
              <p className="mt-2 text-xs text-muted">
                Unpaid SSLCommerz orders cannot enter fulfilment; multi-store orders in progress are handled by their assigned stores.
              </p>
            </DrawerSection>

            <DrawerSection title="Items">
              <ul className="flex flex-col gap-2.5 text-sm">
                {detail.items.map((item) => (
                  <li key={item.productId} className="flex items-center gap-3">
                    <ProductImage src={resolveProductImage({ id: item.productId, images: [item.image] })} alt={item.name} className="size-10 shrink-0 rounded-md bg-cream object-cover" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-forest">{item.name}</span>
                      <span className="block text-xs text-muted tabular-nums">{item.unit} × {item.quantity} · {money(item.pricePoisha)}</span>
                    </span>
                    <span className="font-medium tabular-nums text-forest">{money(item.lineSubtotalPoisha)}</span>
                  </li>
                ))}
              </ul>
            </DrawerSection>

            <DrawerSection title="Delivery Address">
              <p className="text-sm text-muted">
                {detail.address.name} · {detail.address.phone}
                <br />
                {[detail.address.street, detail.address.apartment, detail.address.area, detail.address.city, detail.address.postalCode].filter(Boolean).join(", ")}
              </p>
            </DrawerSection>

            <DrawerSection title="Payment Attempts">
              {detail.payments.length === 0 ? (
                <p className="text-sm text-muted">No payment attempts recorded.</p>
              ) : (
                <ul className="flex flex-col gap-2 text-sm">
                  {detail.payments.map((p) => (
                    <li key={p.id} className="rounded-md border border-line bg-cream px-3 py-2">
                      <p className="font-medium text-forest tabular-nums">{p.tranId} · {money(p.amountPoisha)}</p>
                      <p className="text-xs text-muted">
                        {p.status}{p.riskHold ? " · risk hold" : ""}{p.gatewayStatus ? ` · gateway ${p.gatewayStatus}` : ""} · {fmtDate(p.createdAt)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </DrawerSection>
          </>
        )}
      </Drawer>

      <ConfirmDialog
        open={confirmTransition !== null}
        title={confirmTransition ? `Move ${confirmTransition.order.publicOrderNo} to ${ORDER_STATUS_LABELS[confirmTransition.next]}?` : "Confirm"}
        description="The server validates the transition, payment state, and store-group alignment."
        confirmLabel="Apply Status"
        destructive={confirmTransition?.next === "cancelled"}
        onCancel={() => setConfirmTransition(null)}
        onConfirm={() => { void applyTransition(); }}
      />
    </div>
  );
}
