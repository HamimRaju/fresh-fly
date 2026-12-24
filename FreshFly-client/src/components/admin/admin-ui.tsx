"use client";

/**
 * Shared Admin primitives for the Stitch-converted screens (Overview,
 * Analytics, Users, Store Managers, Stores, Products, Orders, Transactions,
 * Help, Settings). Page header, stat cards, feedback and toggle are reused
 * from the Store Manager set (manager-ui) so admin and manager stay
 * visually consistent without duplicating markup; this module adds the
 * admin-only pieces: status badges, the right-anchored inspection drawer,
 * confirm dialog, pagination, and bar rows.
 */
import { useEffect, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { cx } from "../../lib/cx";
import { Badge, type BadgeVariant } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import { Toggle, type Feedback } from "../manager/manager-ui";

export { Toggle, type Feedback };
export { FeedbackBanner } from "../manager/manager-ui";
export { StatCards } from "../manager/manager-ui";

/* ---------- Page header ---------- */

export function AdminPageHeader({
  crumb,
  title,
  description,
  actions,
  badge,
}: {
  crumb: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  badge?: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 border-b border-line pb-4">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
        <span>Admin</span>
        <span aria-hidden="true">/</span>
        <span aria-current="page" className="font-medium text-forest">{crumb}</span>
      </nav>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-3 font-headline text-headline-lg-mobile text-forest md:text-headline-lg">
            {title}
            {badge}
          </h1>
          {description && <p className="mt-1 max-w-2xl text-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </section>
  );
}

/** "Demo Data" / "Sample Data" pill shown across the Stitch admin screens. */
export function DemoBadge({ label = "Demo Data" }: { label?: string }) {
  return (
    <span className="rounded border border-line bg-creamdark px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-muted">
      {label}
    </span>
  );
}

/* ---------- Status badges (tones shared across admin tables) ---------- */

const TONES: Record<BadgeVariant, BadgeVariant> = {
  neutral: "neutral", success: "success", warning: "warning", error: "error", info: "info",
};

/** Generic pill: pass a value->variant map per table. */
export function StatusBadge({ value, tones }: { value: string; tones: Record<string, BadgeVariant> }) {
  return <Badge variant={TONES[tones[value] ?? "neutral"]}>{value}</Badge>;
}

/* oxlint-disable-next-line react/only-export-components -- shared tone map alongside components */
export const ACTIVE_TONES: Record<string, BadgeVariant> = {
  Active: "success", Published: "success", Delivered: "success", Paid: "success",
  Resolved: "success", "In Stock": "success", Verified: "success", Completed: "success",
  Pending: "warning", "Pending Review": "warning", "Pending Verification": "warning",
  "Pending Collection": "warning", Processing: "info", Confirmed: "info",
  "Out for Delivery": "info", Initiated: "info", "In Progress": "info",
  "Low Stock": "warning", Urgent: "error", High: "warning",
  Inactive: "neutral", Unavailable: "neutral", Cancelled: "error", Suspended: "error",
  Deleted: "error", Failed: "error", Refunded: "neutral", Unpaid: "error",
  "Out of Stock": "error", Open: "warning", Normal: "neutral", Low: "neutral",
};

export function AdminStatusBadge({ value }: { value: string }) {
  return <StatusBadge value={value} tones={ACTIVE_TONES} />;
}

/* ---------- Inspection drawer (right-anchored, per Stitch) ---------- */

export function Drawer({
  open, title, onClose, children, footer,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50">
      <button type="button" aria-label="Close details" onClick={onClose} className="absolute inset-0 bg-forest/40" />
      <div
        role="dialog" aria-modal="true" aria-label={title}
        className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-line bg-white shadow-lg"
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <h2 className="font-headline text-headline-sm text-forest">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close"
            className="rounded-md p-1 text-muted hover:bg-cream hover:text-forest focus-visible:outline-2 focus-visible:outline-forest">
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-4">{footer}</div>}
      </div>
    </div>
  );
}

export function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2 text-sm">
      <span className="shrink-0 text-muted">{label}</span>
      <span className="text-right font-medium text-ink">{children}</span>
    </div>
  );
}

export function DrawerSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-5 first:mt-0">
      <h3 className="border-b border-line pb-2 text-sm font-semibold text-forest">{title}</h3>
      <div className="mt-2">{children}</div>
    </section>
  );
}

/* ---------- Confirm dialog ---------- */

export function ConfirmDialog({
  open, title, description, confirmLabel, destructive = false, onCancel, onConfirm,
}: {
  open: boolean;
  title: string;
  description?: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal
      open={open} onClose={onCancel} title={title} description={typeof description === "string" ? description : undefined}
      footer={
        <>
          <Button variant="outline" onClick={onCancel}>Cancel</Button>
          <Button variant={destructive ? "danger" : "primary"} onClick={onConfirm}>{confirmLabel}</Button>
        </>
      }
    >
      {typeof description !== "string" && description ? <div className="text-sm text-muted">{description}</div> : null}
    </Modal>
  );
}

/* ---------- Pagination ---------- */

export function Pagination({
  page, pageCount, onPage, label,
}: {
  page: number;
  pageCount: number;
  onPage: (p: number) => void;
  label: string;
}) {
  const btn =
    "inline-flex h-8 items-center gap-1 rounded-md border border-line bg-white px-2.5 text-sm font-medium text-forest hover:bg-cream disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-forest";
  return (
    <nav aria-label={label} className="flex items-center justify-between gap-3">
      <button type="button" className={btn} disabled={page <= 1} onClick={() => onPage(page - 1)}>
        <ChevronLeft className="size-4" aria-hidden="true" /> Previous
      </button>
      <span className="text-sm text-muted tabular-nums">Page {page} of {pageCount}</span>
      <button type="button" className={btn} disabled={page >= pageCount} onClick={() => onPage(page + 1)}>
        Next <ChevronRight className="size-4" aria-hidden="true" />
      </button>
    </nav>
  );
}

/* ---------- Horizontal bar row (breakdowns / distributions) ---------- */

export function BarRow({
  label, value, pct, barClass = "bg-brand", detail,
}: {
  label: string;
  value: string;
  pct: number;
  barClass?: string;
  detail?: string;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium text-ink">{label}</span>
        <span className="tabular-nums text-forest">{value}</span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-creamdark" role="img" aria-label={`${label}: ${value}`}>
        <div className={cx("h-full rounded-full", barClass)} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
      </div>
      {detail && <p className="mt-1 text-xs text-muted">{detail}</p>}
    </div>
  );
}

/* ---------- Export button (preview-only until the API exists) ---------- */

export function ExportButton({ label = "Export", onClick }: { label?: string; onClick?: () => void }) {
  return (
    <Button variant="outline" size="sm" onClick={onClick}>
      {label}
    </Button>
  );
}
