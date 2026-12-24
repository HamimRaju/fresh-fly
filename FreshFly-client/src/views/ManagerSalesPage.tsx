"use client";

/**
 * Sales & Transactions (Step 03E) —
 *   GET /api/v1/store-manager/reports?from&to      (summary + product performance)
 *   GET /api/v1/store-manager/transactions?from&to (payment attempts, store-attributed amounts)
 * Gross vs recognized revenue are distinguished exactly as the server defines them.
 */
import { useEffect, useMemo, useState } from "react";
import {
  fetchStoreReport, fetchStoreTransactions, presetRange,
  type StoreReportDto, type StoreTransactionDto,
} from "../lib/manager-api";
import { ORDER_STATUS_LABELS, type ServerOrderStatus } from "../lib/orders-api";
import { ApiClientError } from "../lib/api-client";
import { poishaToTaka } from "../lib/catalogue";
import { formatPrice } from "../lib/shop-data";
import { FeedbackBanner, ManagerPageHeader, StatCards, type Feedback } from "../components/manager/manager-ui";
import { AdminStatusBadge } from "../components/admin/admin-ui";
import { BarRow } from "../components/admin/admin-ui";
import { ErrorState } from "../components/ui/ErrorState";
import { SectionSkeleton } from "../components/ui/Skeletons";
import { cx } from "../lib/cx";

type Preset = "7d" | "30d" | "90d";

function fmtDate(value: string | null) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function ManagerSalesPage() {
  const [preset, setPreset] = useState<Preset>("30d");
  const [report, setReport] = useState<StoreReportDto | null>(null);
  const [transactions, setTransactions] = useState<StoreTransactionDto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>(null);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      try {
        const range = presetRange(preset);
        const [rep, txns] = await Promise.all([
          fetchStoreReport(range, controller.signal),
          fetchStoreTransactions({ ...range, page: 1, limit: 100 }, controller.signal),
        ]);
        if (!cancelled) { setReport(rep); setTransactions(txns.items); setError(null); }
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        setReport(null); setTransactions([]);
        setError(err instanceof Error ? err.message : "Couldn’t load sales data.");
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [preset, retryNonce]);

  const maxUnits = useMemo(
    () => Math.max(1, ...(report?.productPerformance.map((p) => p.unitsSold) ?? [])),
    [report],
  );

  return (
    <div className="flex flex-col gap-6">
      <ManagerPageHeader
        crumbs={[{ label: "Store Manager" }, { label: "Sales & Transactions" }]}
        title="Sales & Transactions"
        description="Your store’s sales performance. Gross value includes pending placements; recognized revenue is paid, discounted merchandise only."
        actions={
          <div className="flex gap-1.5" role="group" aria-label="Date range">
            {(["7d", "30d", "90d"] as const).map((p) => (
              <button
                key={p} type="button" aria-pressed={preset === p} onClick={() => setPreset(p)}
                className={cx(
                  "rounded-md border px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-forest",
                  preset === p ? "border-brand bg-brand text-white" : "border-line bg-white text-forest hover:bg-cream",
                )}
              >
                {p === "7d" ? "7 days" : p === "30d" ? "30 days" : "90 days"}
              </button>
            ))}
          </div>
        }
      />
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {error ? (
        <ErrorState title="Couldn’t load sales data" message={error} onRetry={() => setRetryNonce((n) => n + 1)} />
      ) : !report || !transactions ? (
        <div aria-busy="true" aria-label="Loading sales" className="flex flex-col gap-4"><SectionSkeleton /><SectionSkeleton /></div>
      ) : (
        <>
          <StatCards stats={[
            { label: "Gross Order Value", value: formatPrice(poishaToTaka(report.sales.grossOrderValuePoisha)), hint: `${report.period.from} – ${report.period.to}` },
            { label: "Recognized Revenue", value: formatPrice(poishaToTaka(report.sales.recognizedRevenuePoisha)), hint: "Paid, non-refunded (excl. delivery)" },
            { label: "Orders in Period", value: String(report.orders.total), hint: `${report.orders.pendingPayment} pending payment` },
            { label: "Cancelled / Refunded", value: `${report.orders.cancelled} / ${report.orders.refundedOrRefundPending}` },
          ]} />

          <section aria-label="Orders by fulfilment status" className="rounded-lg border border-line bg-white p-5 shadow-sm">
            <h2 className="font-headline text-headline-sm text-forest">Orders by Fulfilment Status</h2>
            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
              {(Object.keys(ORDER_STATUS_LABELS) as ServerOrderStatus[]).map((s) => (
                <div key={s} className="flex items-center justify-between rounded-md border border-line bg-cream px-3 py-2.5 text-sm">
                  <AdminStatusBadge value={ORDER_STATUS_LABELS[s]} />
                  <span className="font-semibold tabular-nums text-forest">{report.orders.byFulfilmentStatus[s] ?? 0}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted">
              Failed payment attempts in period: {report.orders.failedPaymentAttempts} · Inventory: {report.inventory.totalProducts} products, {report.inventory.lowStockProducts} low stock
            </p>
          </section>

          <section aria-label="Top products" className="rounded-lg border border-line bg-white p-5 shadow-sm">
            <h2 className="font-headline text-headline-sm text-forest">Product Performance</h2>
            {report.productPerformance.length === 0 ? (
              <p className="mt-4 text-sm text-muted">No recognized sales in this period yet.</p>
            ) : (
              <div className="mt-4 flex flex-col gap-3">
                {report.productPerformance.slice(0, 10).map((p) => (
                  <BarRow
                    key={p.productId}
                    label={p.name}
                    value={`${p.unitsSold} sold`}
                    pct={(p.unitsSold / maxUnits) * 100}
                    detail={`recognized ${formatPrice(poishaToTaka(p.recognizedRevenuePoisha))} · gross ${formatPrice(poishaToTaka(p.grossOrderValuePoisha))}`}
                  />
                ))}
              </div>
            )}
          </section>

          <section aria-label="Transactions" className="overflow-x-auto rounded-lg border border-line bg-white shadow-sm">
            <h2 className="border-b border-line px-4 py-3 font-headline text-headline-sm text-forest">Transactions (store-attributed)</h2>
            {transactions.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-muted">No payment attempts for your store in this period.</p>
            ) : (
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs tracking-wider text-muted uppercase">
                    <th className="px-4 py-3 font-semibold">Order</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Store Amount</th>
                    <th className="px-4 py-3 font-semibold">Attempted</th>
                    <th className="px-4 py-3 font-semibold">Confirmed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {transactions.map((t) => (
                    <tr key={t.id} className="hover:bg-cream">
                      <td className="px-4 py-3 font-medium tabular-nums text-forest">{t.publicOrderNo}</td>
                      <td className="px-4 py-3"><AdminStatusBadge value={t.status.replace(/_/g, " ")} /></td>
                      <td className="px-4 py-3 tabular-nums text-forest">{formatPrice(poishaToTaka(t.storeAmountPoisha))}</td>
                      <td className="px-4 py-3 text-muted tabular-nums">{fmtDate(t.createdAt)}</td>
                      <td className="px-4 py-3 text-muted tabular-nums">{fmtDate(t.confirmedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}
    </div>
  );
}
