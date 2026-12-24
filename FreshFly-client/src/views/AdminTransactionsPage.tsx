"use client";

/**
 * Admin Transactions (Step 03E) — GET /api/v1/admin/payments (attempt ledger).
 * There is no admin refund-initiation endpoint (refunds settle through the
 * gateway/IPN flow), so the previous mock "Initiate Refund" action was
 * removed rather than simulated.
 */
import { useEffect, useState } from "react";
import { fetchAdminPayments, type AdminPaymentDto } from "../lib/admin-api";
import { ApiClientError } from "../lib/api-client";
import { poishaToTaka } from "../lib/catalogue";
import { formatPrice } from "../lib/shop-data";
import {
  AdminPageHeader, AdminStatusBadge, FeedbackBanner, Pagination, type Feedback,
} from "../components/admin/admin-ui";
import { ErrorState } from "../components/ui/ErrorState";
import { SectionSkeleton } from "../components/ui/Skeletons";
import { cx } from "../lib/cx";

const selectClasses =
  "h-10 rounded-lg border border-line bg-white px-3 text-sm text-forest focus:outline-2 focus:outline-forest";

const ATTEMPT_STATUSES = ["initiated", "paid", "failed", "cancelled", "expired", "refund_pending", "refunded"] as const;

function fmtDate(value: string | null) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function AdminTransactionsPage() {
  const [payments, setPayments] = useState<AdminPaymentDto[] | null>(null);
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
        const { items, meta } = await fetchAdminPayments(
          { q: query.trim() || undefined, status: status || undefined, page, limit: PAGE_LIMIT },
          controller.signal,
        );
        if (!cancelled) { setPayments(items); setTotal(meta.total); setError(null); }
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        setPayments([]); setError(err instanceof Error ? err.message : "Couldn’t load transactions.");
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [query, status, page, retryNonce]);

  const pageCount = Math.max(1, Math.ceil(total / PAGE_LIMIT));
  const paidTotal = (payments ?? []).filter((p) => p.status === "paid").reduce((s, p) => s + p.amountPoisha, 0);

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        crumb="Transactions & Payments"
        title="Transactions & Payments"
        description="Gateway payment attempts from the server ledger. Refunds are settled through the gateway flow, not initiated here."
      />
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <section aria-label="Filter transactions" className="flex flex-col gap-3 rounded-md border border-line bg-white p-4 shadow-sm lg:flex-row lg:items-center">
        <input
          type="search" value={query} aria-label="Search by order number or transaction id"
          onChange={(e) => { setQuery(e.target.value); setPage(1); }}
          placeholder="Search order no. or tran ID…"
          className="h-10 flex-1 rounded-lg border border-line bg-white px-3 text-sm text-forest placeholder:text-neutral-400 focus:outline-2 focus:outline-forest"
        />
        <select value={status} aria-label="Filter by attempt status" className={cx(selectClasses, "lg:w-44")}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All Statuses</option>
          {ATTEMPT_STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}
        </select>
        <span className="text-sm text-muted tabular-nums">
          {total} attempts{payments ? ` · paid on page ${formatPrice(poishaToTaka(paidTotal))}` : ""}
        </span>
      </section>

      {error ? (
        <ErrorState title="Couldn’t load transactions" message={error} onRetry={() => setRetryNonce((n) => n + 1)} />
      ) : payments == null ? (
        <div aria-busy="true" aria-label="Loading transactions" className="flex flex-col gap-3"><SectionSkeleton /><SectionSkeleton /></div>
      ) : payments.length === 0 ? (
        <p className="rounded-md border border-dashed border-line bg-white px-4 py-10 text-center text-muted">No payment attempts match these filters.</p>
      ) : (
        <>
          <section aria-label="Payment attempts" className="overflow-x-auto rounded-lg border border-line bg-white shadow-sm">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs tracking-wider text-muted uppercase">
                  <th className="px-4 py-3 font-semibold">Order</th>
                  <th className="px-4 py-3 font-semibold">Transaction ID</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Amount</th>
                  <th className="px-4 py-3 font-semibold">Confirmed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-cream">
                    <td className="px-4 py-3">
                      <p className="font-medium text-forest tabular-nums">{p.publicOrderNo}</p>
                      <p className="text-xs text-muted">{fmtDate(p.createdAt)}</p>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-muted">{p.tranId}</td>
                    <td className="px-4 py-3">
                      <AdminStatusBadge value={p.status.replace(/_/g, " ")} />
                      {p.riskHold && <span className="ml-1 text-xs font-medium text-error">risk hold</span>}
                      {p.gatewayStatus && <p className="mt-0.5 text-xs text-muted">gateway {p.gatewayStatus}</p>}
                    </td>
                    <td className="px-4 py-3 font-medium tabular-nums text-forest">{formatPrice(poishaToTaka(p.amountPoisha))}</td>
                    <td className="px-4 py-3 text-muted tabular-nums">{fmtDate(p.confirmedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <Pagination page={page} pageCount={pageCount} onPage={setPage} label="Transactions pagination" />
        </>
      )}
    </div>
  );
}
