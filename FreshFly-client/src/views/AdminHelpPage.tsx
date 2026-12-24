"use client";

/**
 * Admin Help & Support (Step 03E) — real support tickets:
 *   GET  /api/v1/support/tickets(+/:id/history)
 *   POST /api/v1/support/tickets/:id/replies
 *   PATCH /api/v1/support/tickets/:id/status · /:id (admin priority/status) · /:id/assignment
 * Replies have no internal/public visibility field in the API — every reply
 * is a ticket reply, so the previous mock "internal note" mode was removed.
 */
import { useEffect, useState, type FormEvent } from "react";
import {
  assignSupportTicket, fetchAdminUsers, fetchSupportTicketHistory, fetchSupportTickets,
  replySupportTicket, setSupportTicketStatus,
  type SupportEventDto, type SupportTicketDto,
} from "../lib/admin-api";
import { ApiClientError, api } from "../lib/api-client";
import { apiEndpoints } from "../lib/api-endpoints";
import { useSession } from "../lib/auth-client";
import {
  AdminPageHeader, AdminStatusBadge, FeedbackBanner, type Feedback,
} from "../components/admin/admin-ui";
import { ErrorState } from "../components/ui/ErrorState";
import { SectionSkeleton } from "../components/ui/Skeletons";
import { Button } from "../components/ui/Button";
import { cx } from "../lib/cx";

const selectClasses =
  "h-10 rounded-lg border border-line bg-white px-3 text-sm text-forest focus:outline-2 focus:outline-forest";

const STATUSES = ["open", "pending", "resolved", "closed"] as const;
const PRIORITIES = ["low", "normal", "high", "urgent"] as const;

function fmtDateTime(value: string) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
function cap(s: string) { return s.charAt(0).toUpperCase() + s.slice(1); }

export function AdminHelpPage() {
  const { data: session } = useSession();
  const selfId = session?.user?.id;
  const [tickets, setTickets] = useState<SupportTicketDto[] | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [selected, setSelected] = useState<SupportTicketDto | null>(null);
  const [events, setEvents] = useState<SupportEventDto[] | null>(null);
  const [replyText, setReplyText] = useState("");
  const [busy, setBusy] = useState(false);
  const [assignees, setAssignees] = useState<Array<{ id: string; name: string; storeId: string | null }>>([]);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      try {
        const { items } = await fetchSupportTickets(
          { status: statusFilter || undefined, page: 1, limit: 100 }, controller.signal,
        );
        if (!cancelled) { setTickets(items); setError(null); }
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        setTickets([]); setError(err instanceof Error ? err.message : "Couldn’t load tickets.");
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [statusFilter, retryNonce]);

  useEffect(() => {
    const controller = new AbortController();
    fetchAdminUsers({ role: "store_manager", page: 1, limit: 100 }, controller.signal)
      .then(({ items }) => setAssignees(items.map((u) => ({ id: u.id, name: u.name, storeId: u.storeId }))))
      .catch(() => setAssignees([]));
    return () => controller.abort();
  }, []);

  async function openTicket(ticket: SupportTicketDto) {
    setSelected(ticket);
    setEvents(null);
    try {
      const { items } = await fetchSupportTicketHistory(ticket.id);
      setEvents([...items].reverse());
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Couldn’t load this ticket’s history." });
      setEvents([]);
    }
  }

  function refreshSelected(updated: SupportTicketDto) {
    setSelected(updated);
    setTickets((prev) => (prev ?? []).map((t) => (t.id === updated.id ? updated : t)));
    void openTicket(updated);
  }

  async function onReply(e: FormEvent) {
    e.preventDefault();
    if (!selected || !replyText.trim()) return;
    setBusy(true);
    try {
      const updated = await replySupportTicket(selected.id, replyText.trim());
      setReplyText("");
      refreshSelected(updated);
      setFeedback({ kind: "success", text: "Reply sent." });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Couldn’t send that reply." });
    } finally {
      setBusy(false);
    }
  }

  async function patchTicket(run: () => Promise<SupportTicketDto>, success: string) {
    setBusy(true);
    try {
      refreshSelected(await run());
      setFeedback({ kind: "success", text: success });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Couldn’t update this ticket." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader crumb="Help & Support" title="Help & Support" description="Support tickets across the marketplace. Replies here are ticket replies visible in the thread." />
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <section aria-label="Filter tickets" className="flex items-center gap-3">
        <select value={statusFilter} aria-label="Filter by status" className={selectClasses}
          onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All Statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{cap(s)}</option>)}
        </select>
        <span className="text-sm text-muted tabular-nums">{tickets?.length ?? 0} tickets</span>
      </section>

      {error ? (
        <ErrorState title="Couldn’t load tickets" message={error} onRetry={() => setRetryNonce((n) => n + 1)} />
      ) : tickets == null ? (
        <div aria-busy="true" aria-label="Loading tickets" className="flex flex-col gap-3"><SectionSkeleton /><SectionSkeleton /></div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
          <section aria-label="Tickets" className="flex flex-col divide-y divide-line overflow-hidden rounded-lg border border-line bg-white shadow-sm lg:col-span-5">
            {tickets.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-muted">No tickets match this status.</p>
            ) : tickets.map((t) => (
              <button
                key={t.id} type="button" onClick={() => { void openTicket(t); }}
                aria-current={selected?.id === t.id ? "true" : undefined}
                className={cx(
                  "flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors hover:bg-cream focus-visible:outline-2 focus-visible:outline-forest",
                  selected?.id === t.id && "bg-softlime/40",
                )}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="font-medium text-forest tabular-nums">{t.reference}</span>
                  <AdminStatusBadge value={cap(t.status)} />
                </span>
                <span className="truncate text-sm text-ink">{t.subject}</span>
                <span className="text-xs text-muted">
                  {cap(t.category)} · {cap(t.priority)} priority · {fmtDateTime(t.lastActivityAt)}
                  {t.orderRef ? ` · ${t.orderRef}` : ""}
                </span>
              </button>
            ))}
          </section>

          <section aria-label="Ticket detail" className="rounded-lg border border-line bg-white p-5 shadow-sm lg:col-span-7">
            {!selected ? (
              <p className="py-10 text-center text-sm text-muted">Select a ticket to view its history and reply.</p>
            ) : (
              <div className="flex flex-col gap-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-headline text-headline-sm text-forest">{selected.subject}</h2>
                    <AdminStatusBadge value={selected.reference} />
                    <AdminStatusBadge value={cap(selected.priority)} />
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    {cap(selected.category)} · updated {fmtDateTime(selected.lastActivityAt)}
                    {selected.orderRef ? ` · order ${selected.orderRef}` : ""}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block">
                    <span className="mb-1 block text-sm font-medium text-ink">Status</span>
                    <select className={cx(selectClasses, "w-full")} value={selected.status} disabled={busy}
                      onChange={(e) => { void patchTicket(() => setSupportTicketStatus(selected.id, e.target.value), "Ticket status updated."); }}>
                      {STATUSES.map((s) => <option key={s} value={s}>{cap(s)}</option>)}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-sm font-medium text-ink">Priority</span>
                    <select className={cx(selectClasses, "w-full")} value={selected.priority} disabled={busy}
                      onChange={(e) => {
                        void patchTicket(
                          () => api.patch<SupportTicketDto>(apiEndpoints.support.ticket(selected.id), { priority: e.target.value }),
                          "Ticket priority updated.",
                        );
                      }}>
                      {PRIORITIES.map((p) => <option key={p} value={p}>{cap(p)}</option>)}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-sm font-medium text-ink">Assignee</span>
                    <select className={cx(selectClasses, "w-full")} value={selected.assigneeId ?? ""} disabled={busy}
                      onChange={(e) => { void patchTicket(() => assignSupportTicket(selected.id, e.target.value || null), "Ticket assignment updated."); }}>
                      <option value="">Unassigned</option>
                       {assignees.filter((a) => Boolean(selected.storeId) && a.storeId === selected.storeId).map((a) => (
                         <option key={a.id} value={a.id}>{a.name}{a.id === selfId ? " (you)" : ""}</option>
                       ))}
                    </select>
                  </label>
                </div>

                <div>
                  <h3 className="border-b border-line pb-2 text-sm font-semibold text-forest">Thread</h3>
                  {events == null ? (
                    <SectionSkeleton />
                  ) : events.length === 0 ? (
                    <p className="py-4 text-sm text-muted">No history recorded yet.</p>
                  ) : (
                    <ol className="mt-3 flex flex-col gap-3">
                      {events.map((ev) => (
                        <li key={ev.id} className="rounded-md border border-line bg-cream px-3 py-2.5 text-sm">
                          <p className="text-xs text-muted">
                            <span className="font-medium text-forest">{ev.actor === "you" ? "You" : cap(ev.actor)}</span>
                            {" · "}{ev.type.replace(/_/g, " ")} · {fmtDateTime(ev.createdAt)}
                          </p>
                          {ev.message && <p className="mt-1 text-ink">{ev.message}</p>}
                          {(ev.from || ev.to) && (
                            <p className="mt-0.5 text-xs text-muted">{ev.from ?? "—"} → {ev.to ?? "—"}</p>
                          )}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>

                <form onSubmit={onReply} className="flex flex-col gap-2 border-t border-line pt-4">
                  <label htmlFor="admin-ticket-reply" className="text-sm font-medium text-ink">Reply to customer</label>
                  <textarea
                    id="admin-ticket-reply" rows={3} value={replyText}
                    onChange={(e) => setReplyText(e.target.value)} maxLength={4000}
                    placeholder="Write a reply…"
                    className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink focus:outline-2 focus:outline-forest"
                  />
                  <div className="flex justify-end">
                    <Button type="submit" variant="primary" disabled={busy || !replyText.trim()} aria-busy={busy}>
                      {busy ? "Sending…" : "Send Reply"}
                    </Button>
                  </div>
                </form>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
