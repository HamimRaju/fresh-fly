"use client";

/**
 * Manager Help & Support (Step 03E) — store-scoped tickets:
 *   GET  /api/v1/support/tickets(+/:id/history)   (server scopes to assigned store)
 *   POST /api/v1/support/tickets/:id/replies
 *   PATCH /api/v1/support/tickets/:id/status
 *   POST /api/v1/support/tickets/:id/claim        (manager-only)
 * Ticket CREATION is customer-only on the server, so there is deliberately
 * no new-ticket form for managers — the previous mock submission form was
 * removed instead of simulating a write the API would reject.
 */
import { useEffect, useState, type FormEvent } from "react";
import {
  claimSupportTicket, fetchSupportTicketHistory, fetchSupportTickets,
  replySupportTicket, setSupportTicketStatus,
  type SupportEventDto, type SupportTicketDto,
} from "../lib/admin-api";
import { ApiClientError } from "../lib/api-client";
import { useSession } from "../lib/auth-client";
import { FeedbackBanner, ManagerPageHeader, type Feedback } from "../components/manager/manager-ui";
import { AdminStatusBadge } from "../components/admin/admin-ui";
import { ErrorState } from "../components/ui/ErrorState";
import { SectionSkeleton } from "../components/ui/Skeletons";
import { Button } from "../components/ui/Button";
import { cx } from "../lib/cx";

const selectClasses =
  "h-10 rounded-lg border border-line bg-white px-3 text-sm text-forest focus:outline-2 focus:outline-forest";
const STATUSES = ["open", "pending", "resolved", "closed"] as const;
const MANAGER_STATUS_TRANSITIONS: Record<string, readonly string[]> = {
  open: ["pending", "resolved"],
  pending: ["open", "resolved"],
  resolved: ["open"],
  closed: ["open"],
};

function fmtDateTime(value: string) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
function cap(s: string) { return s.charAt(0).toUpperCase() + s.slice(1); }

export function ManagerHelpPage() {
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

  async function act(run: () => Promise<SupportTicketDto>, success: string) {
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

  async function onReply(e: FormEvent) {
    e.preventDefault();
    if (!selected || !replyText.trim()) return;
    setBusy(true);
    try {
      refreshSelected(await replySupportTicket(selected.id, replyText.trim()));
      setReplyText("");
      setFeedback({ kind: "success", text: "Reply sent." });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Couldn’t send that reply." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <ManagerPageHeader
        crumbs={[{ label: "Store Manager" }, { label: "Help & Support" }]}
        title="Help & Support"
        description="Tickets routed to your store. Ticket creation is a customer action — reply, claim, or update status here."
      />
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <section aria-label="Filter tickets" className="flex items-center gap-3">
        <select value={statusFilter} aria-label="Filter by status" className={selectClasses}
          onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All Statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{cap(s)}</option>)}
        </select>
        <span className="text-sm text-muted tabular-nums">{tickets?.length ?? 0} tickets for your store</span>
      </section>

      {error ? (
        <ErrorState title="Couldn’t load tickets" message={error} onRetry={() => setRetryNonce((n) => n + 1)} />
      ) : tickets == null ? (
        <div aria-busy="true" aria-label="Loading tickets" className="flex flex-col gap-3"><SectionSkeleton /><SectionSkeleton /></div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
          <section aria-label="Store tickets" className="flex flex-col divide-y divide-line overflow-hidden rounded-lg border border-line bg-white shadow-sm lg:col-span-5">
            {tickets.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-muted">No tickets for your store match this status.</p>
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
                  {cap(t.category)} · {cap(t.priority)} · {fmtDateTime(t.lastActivityAt)}
                  {t.assigneeId === selfId ? " · assigned to you" : t.assigneeId ? " · assigned" : " · unassigned"}
                </span>
              </button>
            ))}
          </section>

          <section aria-label="Ticket detail" className="rounded-lg border border-line bg-white p-5 shadow-sm lg:col-span-7">
            {!selected ? (
              <p className="py-10 text-center text-sm text-muted">Select a ticket to view its thread and reply.</p>
            ) : (
              <div className="flex flex-col gap-5">
                <div>
                  <h2 className="font-headline text-headline-sm text-forest">{selected.subject}</h2>
                  <p className="mt-1 text-sm text-muted">
                    {cap(selected.category)} · updated {fmtDateTime(selected.lastActivityAt)}
                    {selected.orderRef ? ` · order ${selected.orderRef}` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-end gap-3">
                  <label className="block">
                    <span className="mb-1 block text-sm font-medium text-ink">Status</span>
                    <select className={selectClasses} value={selected.status} disabled={busy}
                      onChange={(e) => { void act(() => setSupportTicketStatus(selected.id, e.target.value), "Ticket status updated."); }}>
                      {[...new Set([selected.status, ...(MANAGER_STATUS_TRANSITIONS[selected.status] ?? [])])]
                        .filter((s): s is (typeof STATUSES)[number] => STATUSES.includes(s as (typeof STATUSES)[number]))
                        .map((s) => <option key={s} value={s}>{cap(s)}</option>)}
                    </select>
                  </label>
                  {selected.assigneeId !== selfId && !selected.assigneeId && selected.status !== "closed" && (
                    <Button variant="outline" disabled={busy}
                      onClick={() => { void act(() => claimSupportTicket(selected.id), "Ticket claimed by you."); }}>
                      Claim Ticket
                    </Button>
                  )}
                  {selected.assigneeId && selected.assigneeId !== selfId && (
                    <span className="text-sm text-muted">Assigned to another manager</span>
                  )}
                  {selected.assigneeId === selfId && (
                    <span className="rounded-full bg-softlime px-2.5 py-1 text-xs font-semibold text-forest">Assigned to you</span>
                  )}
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
                          {(ev.from || ev.to) && <p className="mt-0.5 text-xs text-muted">{ev.from ?? "—"} → {ev.to ?? "—"}</p>}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>

                {selected.status !== "closed" ? (
                  <form onSubmit={onReply} className="flex flex-col gap-2 border-t border-line pt-4">
                    <label htmlFor="manager-ticket-reply" className="text-sm font-medium text-ink">Reply to customer</label>
                    <textarea
                      id="manager-ticket-reply" rows={3} value={replyText}
                      onChange={(e) => setReplyText(e.target.value)} maxLength={4000}
                      placeholder="Write a reply from your store…"
                      className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink focus:outline-2 focus:outline-forest"
                    />
                    <div className="flex justify-end">
                      <Button type="submit" variant="primary" disabled={busy || !replyText.trim()} aria-busy={busy}>
                        {busy ? "Sending…" : "Send Reply"}
                      </Button>
                    </div>
                  </form>
                ) : (
                  <p className="text-sm text-muted">This ticket is closed — reopen it (status above) before replying.</p>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
