"use client";

/** Admin Overview (Step 03E) — GET /api/v1/admin/dashboard. All figures are server counts. */
import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchAdminDashboard, type AdminDashboardDto } from "../lib/admin-api";
import { ApiClientError } from "../lib/api-client";
import { poishaToTaka } from "../lib/catalogue";
import { formatPrice } from "../lib/shop-data";
import { AdminPageHeader, FeedbackBanner, StatCards, type Feedback } from "../components/admin/admin-ui";
import { ErrorState } from "../components/ui/ErrorState";
import { SectionSkeleton } from "../components/ui/Skeletons";

export function AdminOverviewPage() {
  const [data, setData] = useState<AdminDashboardDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>(null);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      try {
        const dto = await fetchAdminDashboard(controller.signal);
        if (!cancelled) { setData(dto); setError(null); }
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        setError(err instanceof Error ? err.message : "Couldn’t load the dashboard.");
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [retryNonce]);

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        crumb="Overview"
        title="Marketplace Overview"
        description="Live platform counts and recognized revenue from the server."
      />
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {error ? (
        <ErrorState title="Couldn’t load the dashboard" message={error} onRetry={() => setRetryNonce((n) => n + 1)} />
      ) : !data ? (
        <div aria-busy="true" aria-label="Loading dashboard" className="flex flex-col gap-4">
          <SectionSkeleton /><SectionSkeleton />
        </div>
      ) : (
        <>
          <StatCards stats={[
            { label: "Recognized Revenue", value: formatPrice(poishaToTaka(data.revenuePoisha)), hint: "Paid, non-refunded orders" },
            { label: "Total Orders", value: String(data.orders.total), hint: `${data.orders.pendingPayment} awaiting payment` },
            { label: "Total Users", value: String(data.users.total), hint: `${data.users.suspended} suspended` },
            { label: "Stores", value: String(data.stores.total), hint: `${data.stores.pending} awaiting review` },
            { label: "Products", value: String(data.products.total), hint: `${data.products.draft} drafts` },
            { label: "Categories", value: String(data.categories.total) },
            { label: "Active Coupons", value: String(data.activeCoupons) },
            { label: "Payments on Risk Hold", value: String(data.pendingTasks.paymentsOnRiskHold) },
          ]} />

          <section aria-label="Pending tasks" className="rounded-lg border border-line bg-white p-5 shadow-sm">
            <h2 className="font-headline text-headline-sm text-forest">Pending Tasks</h2>
            <ul className="mt-4 flex flex-col divide-y divide-line text-sm">
              {[
                { label: "Stores awaiting review", count: data.pendingTasks.storesAwaitingReview, href: "/admin/stores" },
                { label: "Products awaiting moderation (drafts)", count: data.pendingTasks.productsAwaitingModeration, href: "/admin/products" },
                { label: "Orders awaiting payment", count: data.pendingTasks.ordersAwaitingPayment, href: "/admin/orders" },
                { label: "Payments on risk hold", count: data.pendingTasks.paymentsOnRiskHold, href: "/admin/transactions" },
              ].map((task) => (
                <li key={task.label} className="flex items-center justify-between py-3">
                  <span className="text-muted">{task.label}</span>
                  <span className="flex items-center gap-3">
                    <span className="font-semibold text-forest tabular-nums">{task.count}</span>
                    <Link href={task.href} className="font-medium text-brand hover:underline">Review</Link>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
