"use client";

/** Store Manager Overview (Step 03E) — GET /store-manager/dashboard + own store. */
import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchOwnStore, fetchStoreDashboard, type StoreDashboardDto, type StoreDto } from "../lib/manager-api";
import { ApiClientError } from "../lib/api-client";
import { poishaToTaka } from "../lib/catalogue";
import { formatPrice } from "../lib/shop-data";
import { ORDER_STATUS_LABELS, type ServerOrderStatus } from "../lib/orders-api";
import { FeedbackBanner, ManagerPageHeader, StatCards, type Feedback } from "../components/manager/manager-ui";
import { AdminStatusBadge } from "../components/admin/admin-ui";
import { ErrorState } from "../components/ui/ErrorState";
import { SectionSkeleton } from "../components/ui/Skeletons";

export function ManagerOverviewPage() {
  const [data, setData] = useState<StoreDashboardDto | null>(null);
  const [store, setStore] = useState<StoreDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>(null);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      try {
        const [dash, own] = await Promise.all([
          fetchStoreDashboard(controller.signal),
          fetchOwnStore(controller.signal).catch(() => null),
        ]);
        if (!cancelled) { setData(dash); setStore(own); setError(null); }
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        setError(err instanceof Error ? err.message : "Couldn’t load your dashboard.");
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [retryNonce]);

  return (
    <div className="flex flex-col gap-6">
      <ManagerPageHeader
        crumbs={[{ label: "Store Manager" }, { label: "Store Overview" }]}
        title={store ? store.name : "Store Overview"}
        description="Live counts for your assigned store only — scoped server-side to your store."
        actions={<Link href="/store-manager/products" className="inline-flex h-10 items-center rounded-md bg-brand px-4 text-sm font-semibold text-white hover:bg-forest">Manage Products</Link>}
      />
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {error ? (
        <ErrorState title="Couldn’t load your dashboard" message={error} onRetry={() => setRetryNonce((n) => n + 1)} />
      ) : !data ? (
        <div aria-busy="true" aria-label="Loading dashboard" className="flex flex-col gap-4"><SectionSkeleton /><SectionSkeleton /></div>
      ) : (
        <>
          <StatCards stats={[
            { label: "Today’s Orders", value: String(data.today.orderCount), hint: data.today.date },
            { label: "Today’s Recognized Revenue", value: formatPrice(poishaToTaka(data.today.recognizedRevenuePoisha)) },
            { label: "Today’s Gross Order Value", value: formatPrice(poishaToTaka(data.today.grossOrderValuePoisha)) },
            { label: "Active Products", value: String(data.products.active), hint: `${data.products.total} total` },
            { label: "Low Stock (≤ threshold)", value: String(data.products.lowStock), hint: `Threshold ${data.products.lowStockThresholdQty} units` },
            { label: "Draft / Archived", value: `${data.products.draft} / ${data.products.archived}` },
          ]} />

          {data.products.lowStock > 0 && (
            <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {data.products.lowStock} active product{data.products.lowStock === 1 ? " is" : "s are"} low on stock.{" "}
              <Link href="/store-manager/products" className="font-semibold underline">Review inventory</Link>
            </p>
          )}

          <section aria-label="Orders by fulfilment status" className="rounded-lg border border-line bg-white p-5 shadow-sm">
            <h2 className="font-headline text-headline-sm text-forest">Orders by Fulfilment Status</h2>
            <ul className="mt-4 flex flex-col divide-y divide-line text-sm">
              {(Object.keys(ORDER_STATUS_LABELS) as ServerOrderStatus[]).map((s) => (
                <li key={s} className="flex items-center justify-between py-2.5">
                  <AdminStatusBadge value={ORDER_STATUS_LABELS[s]} />
                  <span className="font-medium tabular-nums text-forest">{data.ordersByFulfilmentStatus[s] ?? 0}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted">
              All-time fulfilment counts for your store ({data.businessTimezone}). Store: {store ? `${store.name} (/${store.slug})` : data.storeId}
              {store ? ` · ${store.isOpen ? "Open" : "Closed"} · ${store.status}` : ""}
            </p>
          </section>
        </>
      )}
    </div>
  );
}
