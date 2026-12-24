"use client";

/**
 * Manage Orders (Step 03E) — GET /api/v1/store-manager/orders (assigned-store
 * scoped server-side). Fulfilment transitions happen on the detail page
 * (PATCH …/fulfilment) honoring the canonical one-step flow.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchStoreOrders, type StoreOrderDto } from "../lib/manager-api";
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, type ServerOrderStatus } from "../lib/orders-api";
import { ApiClientError } from "../lib/api-client";
import { poishaToTaka } from "../lib/catalogue";
import { formatPrice } from "../lib/shop-data";
import { FeedbackBanner, ManagerPageHeader, StatCards, type Feedback } from "../components/manager/manager-ui";
import { AdminStatusBadge } from "../components/admin/admin-ui";
import { ErrorState } from "../components/ui/ErrorState";
import { SectionSkeleton } from "../components/ui/Skeletons";
import { cx } from "../lib/cx";

const selectClasses =
  "h-10 rounded-lg border border-line bg-white px-3 text-sm text-forest focus:outline-2 focus:outline-forest";

function fmtDate(value: string) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function ManagerOrdersPage() {
  const [orders, setOrders] = useState<StoreOrderDto[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const PAGE_LIMIT = 20;

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      try {
        const { items, meta } = await fetchStoreOrders(
          { q: query.trim() || undefined, status: status || undefined, page, limit: PAGE_LIMIT },
          controller.signal,
        );
        if (!cancelled) { setOrders(items); setTotal(meta.total); setError(null); }
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        setOrders([]); setError(err instanceof Error ? err.message : "Couldn’t load store orders.");
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [query, status, page, retryNonce]);

  const pageCount = Math.max(1, Math.ceil(total / PAGE_LIMIT));
  const pending = (orders ?? []).filter((o) => o.fulfilment.status === "pending_payment" || o.fulfilment.status === "confirmed").length;

  return (
    <div className="flex flex-col gap-6">
      <ManagerPageHeader
        crumbs={[{ label: "Store Manager" }, { label: "Manage Orders" }]}
        title="Manage Orders"
        description="Orders containing your store’s items. Other stores’ items are never shown here."
      />
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <StatCards stats={[
        { label: "Orders on Page", value: String(orders?.length ?? "…"), hint: `${total} total` },
        { label: "Awaiting Fulfilment (page)", value: String(pending) },
      ]} />

      <section aria-label="Filter store orders" className="flex flex-col gap-3 rounded-md border border-line bg-white p-4 shadow-sm lg:flex-row lg:items-center">
        <input
          type="search" value={query} aria-label="Search by order number"
          onChange={(e) => { setQuery(e.target.value); setPage(1); }}
          placeholder="Search order number…"
          className="h-10 flex-1 rounded-lg border border-line bg-white px-3 text-sm text-forest placeholder:text-neutral-400 focus:outline-2 focus:outline-forest"
        />
        <select value={status} aria-label="Filter by fulfilment status" className={cx(selectClasses, "lg:w-52")}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All Statuses</option>
          {(Object.keys(ORDER_STATUS_LABELS) as ServerOrderStatus[]).map((s) => (
            <option key={s} value={s}>{ORDER_STATUS_LABELS[s]}</option>
          ))}
        </select>
      </section>

      {error ? (
        <ErrorState title="Couldn’t load orders" message={error} onRetry={() => setRetryNonce((n) => n + 1)} />
      ) : orders == null ? (
        <div aria-busy="true" aria-label="Loading orders" className="flex flex-col gap-3"><SectionSkeleton /><SectionSkeleton /></div>
      ) : orders.length === 0 ? (
        <p className="rounded-md border border-dashed border-line bg-white px-4 py-10 text-center text-muted">No store orders match these filters.</p>
      ) : (
        <>
          <section aria-label="Store orders" className="overflow-x-auto rounded-lg border border-line bg-white shadow-sm">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs tracking-wider text-muted uppercase">
                  <th className="px-4 py-3 font-semibold">Order</th>
                  <th className="px-4 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Your Items</th>
                  <th className="px-4 py-3 font-semibold">Fulfilment</th>
                  <th className="px-4 py-3 font-semibold">Payment</th>
                  <th className="px-4 py-3 text-right font-semibold">Your Gross</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-cream">
                    <td className="px-4 py-3">
                      <Link href={`/store-manager/orders/${o.id}`} className="font-medium text-brand hover:underline tabular-nums">
                        {o.publicOrderNo}
                      </Link>
                      <p className="text-xs text-muted">{fmtDate(o.placedAt)}</p>
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {o.deliveryAddress.name}
                      <span className="block text-xs">{o.deliveryAddress.area ?? o.deliveryAddress.city}</span>
                    </td>
                    <td className="px-4 py-3 text-muted tabular-nums">
                      {o.fulfilment.items.reduce((s, i) => s + i.quantity, 0)} items
                    </td>
                    <td className="px-4 py-3"><AdminStatusBadge value={ORDER_STATUS_LABELS[o.fulfilment.status]} /></td>
                    <td className="px-4 py-3 text-muted">
                      {o.paymentStatus === "paid" ? "Paid" : "Unpaid"}
                      <span className="block text-xs">{PAYMENT_METHOD_LABELS[o.paymentMethod as keyof typeof PAYMENT_METHOD_LABELS] ?? o.paymentMethod}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums text-forest">
                      {formatPrice(poishaToTaka(o.fulfilment.grossOrderValuePoisha))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <nav aria-label="Orders pagination" className="flex items-center justify-between gap-3">
            <button type="button" disabled={page <= 1} onClick={() => setPage((x) => Math.max(1, x - 1))}
              className="inline-flex h-9 items-center rounded-md border border-line bg-white px-3 text-sm font-medium hover:bg-cream disabled:opacity-50">
              Previous
            </button>
            <span className="text-sm text-muted tabular-nums">Page {page} of {pageCount}</span>
            <button type="button" disabled={page >= pageCount} onClick={() => setPage((x) => Math.min(pageCount, x + 1))}
              className="inline-flex h-9 items-center rounded-md border border-line bg-white px-3 text-sm font-medium hover:bg-cream disabled:opacity-50">
              Next
            </button>
          </nav>
        </>
      )}
    </div>
  );
}
