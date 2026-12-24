"use client";

/**
 * Admin Analytics (Step 03E) — GET /api/v1/admin/reports/sales?from&to.
 * Only the sales report exists for revenue analytics; daily rows are server
 * aggregations. Totals below are sums of those server rows (display math),
 * and no previous-period deltas are invented (previous-period figures would
 * need a second report call — deliberately not fabricated here).
 */
import { useEffect, useMemo, useState } from "react";
import { fetchSalesReport, presetRange, sumSalesRows, type SalesReportDto } from "../lib/admin-api";
import { ApiClientError } from "../lib/api-client";
import { poishaToTaka } from "../lib/catalogue";
import { formatPrice } from "../lib/shop-data";
import { AdminPageHeader, BarRow, FeedbackBanner, StatCards, type Feedback } from "../components/admin/admin-ui";
import { ErrorState } from "../components/ui/ErrorState";
import { SectionSkeleton } from "../components/ui/Skeletons";
import { cx } from "../lib/cx";

type Preset = "7d" | "30d" | "90d";

export function AdminAnalyticsPage() {
  const [preset, setPreset] = useState<Preset>("30d");
  const [report, setReport] = useState<SalesReportDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>(null);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      try {
        const dto = await fetchSalesReport("sales", presetRange(preset), controller.signal);
        if (!cancelled) { setReport(dto); setError(null); }
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        setReport(null);
        setError(err instanceof Error ? err.message : "Couldn’t load analytics.");
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [preset, retryNonce]);

  const totals = useMemo(() => sumSalesRows(report?.rows ?? []), [report]);
  const maxRevenue = useMemo(
    () => Math.max(1, ...((report?.rows ?? []).map((r) => r.recognizedRevenuePoisha))),
    [report],
  );

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        crumb="Analytics"
        title="Analytics"
        description="Daily sales performance from the server report (gross order value vs recognized revenue)."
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
        <ErrorState title="Couldn’t load analytics" message={error} onRetry={() => setRetryNonce((n) => n + 1)} />
      ) : !report ? (
        <div aria-busy="true" aria-label="Loading analytics" className="flex flex-col gap-4">
          <SectionSkeleton /><SectionSkeleton />
        </div>
      ) : (
        <>
          <StatCards stats={[
            { label: "Gross Order Value", value: formatPrice(poishaToTaka(totals.grossOrderValuePoisha)), hint: `${report.from} – ${report.to}` },
            { label: "Recognized Revenue", value: formatPrice(poishaToTaka(totals.recognizedRevenuePoisha)), hint: "Paid, non-refunded" },
            { label: "Orders in Period", value: String(totals.orderCount) },
            { label: "Days with Sales", value: String(report.rows.length) },
          ]} />

          <section aria-label="Daily recognized revenue" className="rounded-lg border border-line bg-white p-5 shadow-sm">
            <h2 className="font-headline text-headline-sm text-forest">Daily Recognized Revenue</h2>
            {report.rows.length === 0 ? (
              <p className="mt-4 text-sm text-muted">No sales in this period yet.</p>
            ) : (
              <div className="mt-4 flex flex-col gap-3">
                {[...report.rows].slice(-30).map((r) => (
                  <BarRow
                    key={r._id}
                    label={r._id}
                    value={formatPrice(poishaToTaka(r.recognizedRevenuePoisha))}
                    pct={(r.recognizedRevenuePoisha / maxRevenue) * 100}
                    detail={`${r.orderCount} orders · gross ${formatPrice(poishaToTaka(r.grossOrderValuePoisha))}`}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
