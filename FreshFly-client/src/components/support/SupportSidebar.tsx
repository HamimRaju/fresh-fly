"use client";

import { useState } from "react";
import { ChevronDown, Clock3, Inbox, Mail, Phone, Timer } from "lucide-react";
import { cx } from "../../lib/cx";
import { Badge } from "../ui/Badge";
import { SUPPORT_CONTACT, type SupportTicket } from "../../lib/support-data";

const STATUS_VARIANTS: Record<SupportTicket["status"], "info" | "success" | "neutral"> = {
  "In Progress": "info",
  Resolved: "success",
  Open: "neutral",
};

function TicketRow({ ticket }: { ticket: SupportTicket }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-forest tabular-nums">{ticket.id}</span>
        <Badge variant={STATUS_VARIANTS[ticket.status]}>{ticket.status}</Badge>
      </div>
      <p className="mt-1.5 text-sm font-medium text-ink">{ticket.subject}</p>
      <p className="text-xs text-muted">{ticket.category} · {ticket.date}</p>
      {open ? (
        <>
          <p className="mt-2 rounded-md bg-cream px-3 py-2 text-sm text-muted">{ticket.note}</p>
          <button type="button" onClick={() => setOpen(false)} aria-expanded="true"
            className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline focus-visible:outline-2 focus-visible:outline-forest">
            Hide Details <ChevronDown className="size-4 rotate-180" aria-hidden="true" />
          </button>
        </>
      ) : (
        <button type="button" onClick={() => setOpen(true)} aria-expanded="false"
          className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline focus-visible:outline-2 focus-visible:outline-forest">
          View Details <ChevronDown className="size-4" aria-hidden="true" />
        </button>
      )}
    </li>
  );
}

const CONTACT_ROWS = [
  { icon: Mail, label: "Support Email", value: SUPPORT_CONTACT.email, href: `mailto:${SUPPORT_CONTACT.email}` },
  { icon: Phone, label: "Customer Support Phone", value: SUPPORT_CONTACT.phone },
  { icon: Clock3, label: "Support Availability", value: SUPPORT_CONTACT.hours },
  { icon: Timer, label: "Expected Response Time", value: SUPPORT_CONTACT.sla },
];

/** Right column: contact information + my support requests. */
export function SupportSidebar({ tickets }: { tickets: SupportTicket[] }) {
  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Contact information" className="rounded-lg border border-line bg-white shadow-sm">
        <div className="border-b border-line px-5 py-4">
          <h2 className="font-headline text-headline-sm text-forest">Contact Information</h2>
        </div>
        <ul className="flex flex-col divide-y divide-line">
          {CONTACT_ROWS.map(({ icon: Icon, label, value, href }) => (
            <li key={label} className="flex items-start gap-3 px-5 py-3.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-softlime text-brand">
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</p>
                {href ? (
                  <a href={href} className="text-sm font-medium break-all text-brand hover:underline focus-visible:outline-2 focus-visible:outline-forest">{value}</a>
                ) : (
                  <p className="text-sm font-medium text-ink">{value}</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="My support requests" className="rounded-lg border border-line bg-white shadow-sm">
        <div className="border-b border-line px-5 py-4">
          <h2 className="font-headline text-headline-sm text-forest">My Support Requests</h2>
          <p className="text-sm text-muted">Sample demonstration tickets</p>
        </div>
        {tickets.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
            <Inbox className="size-8 text-muted" aria-hidden="true" />
            <p className="font-medium text-forest">No support requests</p>
            <p className="text-sm text-muted">Any tickets you submit will appear here.</p>
          </div>
        ) : (
          <ul className={cx("divide-y divide-line")}>
            {tickets.map((t) => <TicketRow key={t.id} ticket={t} />)}
          </ul>
        )}
      </section>
    </div>
  );
}
