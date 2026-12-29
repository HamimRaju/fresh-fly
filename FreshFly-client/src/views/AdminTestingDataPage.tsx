"use client";

import { useEffect, useState } from "react";
import {
  fetchAdminTestingData,
  type AdminTestingDataDto,
} from "../lib/admin-api";
import { ApiClientError } from "../lib/api-client";
import { AdminPageHeader, StatCards } from "../components/admin/admin-ui";
import { ErrorState } from "../components/ui/ErrorState";
import { SectionSkeleton } from "../components/ui/Skeletons";

const ORDER_LABELS: Record<string, string> = {
  pending_payment: "Pending payment",
  confirmed: "Confirmed",
  processing: "Processing",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

function StatusRows({ title, rows, labels = {} }: {
  title: string;
  rows: Record<string, number>;
  labels?: Record<string, string>;
}) {
  const entries = Object.entries(rows).sort(([a], [b]) => a.localeCompare(b));
  return (
    <section className="rounded-lg border border-line bg-white p-5 shadow-sm">
      <h2 className="font-headline text-headline-sm text-forest">{title}</h2>
      {entries.length === 0 ? (
        <p className="mt-3 text-sm text-muted">No test records in this batch.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {entries.map(([key, count]) => (
            <li key={key} className="flex items-center justify-between py-2.5 text-sm">
              <span className="text-muted">{labels[key] ?? key.replaceAll("_", " ")}</span>
              <span className="font-semibold tabular-nums text-forest">{count}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function AdminTestingDataPage() {
  const [data, setData] = useState<AdminTestingDataDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    void fetchAdminTestingData(controller.signal).then((result) => {
      if (!cancelled) {
        setData(result);
        setError(null);
      }
    }).catch((err: unknown) => {
      if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
      setError(err instanceof Error ? err.message : "Could not load internal test-data summary.");
    });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [retryNonce]);

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        crumb="Test Data"
        title="Internal Testing Data"
        description="A separate, read-only view of the reserved Fresh Fly test-data batch. These records are excluded from public pages and genuine business metrics."
      />
      {error ? (
        <ErrorState
          title="Could not load test data"
          message={error}
          onRetry={() => setRetryNonce((value) => value + 1)}
        />
      ) : !data ? (
        <div aria-busy="true" aria-label="Loading test data summary" className="flex flex-col gap-4">
          <SectionSkeleton />
          <SectionSkeleton />
        </div>
      ) : (
        <>
          <aside className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            <p className="font-semibold">Synthetic records — not genuine customer or business activity</p>
            <p className="mt-1">{data.label}</p>
            <p className="mt-2 break-all font-mono text-xs">Batch: {data.batchId}</p>
          </aside>
          <StatCards stats={[
            { label: "Test customers", value: String(data.customers) },
            { label: "Test orders", value: String(data.orders.total) },
            { label: "Test payment attempts", value: String(data.payments.total) },
            { label: "Test products", value: String(data.products.total) },
            { label: "Test coupons", value: String(data.coupons.total) },
            { label: "Test reviews", value: String(data.reviews) },
          ]} />
          <div className="grid gap-4 lg:grid-cols-2">
            <StatusRows title="Test orders by status" rows={data.orders.byStatus} labels={ORDER_LABELS} />
            <StatusRows title="Test payment attempts by status" rows={data.payments.byStatus} />
            <StatusRows title="Isolated inventory fixtures" rows={data.products.byScenario} />
            <section className="rounded-lg border border-line bg-white p-5 shadow-sm">
              <h2 className="font-headline text-headline-sm text-forest">Coupon scenarios</h2>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                {[
                  ["Active", data.coupons.active],
                  ["Expired", data.coupons.expired],
                  ["Usage limit reached", data.coupons.usageLimitReached],
                  ["Minimum order", data.coupons.minimumOrder],
                  ["Test redemptions", data.couponRedemptions],
                  ["Test addresses", data.addresses],
                ].map(([label, count]) => (
                  <div key={label} className="rounded-md bg-surface p-3">
                    <dt className="text-muted">{label}</dt>
                    <dd className="mt-1 font-semibold tabular-nums text-forest">{count}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
          <section className="rounded-lg border border-line bg-white p-5 shadow-sm">
            <h2 className="font-headline text-headline-sm text-forest">Seed execution</h2>
            {data.lastSeedExecution ? (
              <p className="mt-2 text-sm text-muted">
                Last successful apply: {new Date(data.lastSeedExecution.at).toLocaleString()} · updated records: {data.lastSeedExecution.updated}
              </p>
            ) : (
              <p className="mt-2 text-sm text-muted">No apply execution has been recorded.</p>
            )}
            <p className="mt-3 text-sm text-muted">{data.delivery.limitation}</p>
          </section>
        </>
      )}
    </div>
  );
}
