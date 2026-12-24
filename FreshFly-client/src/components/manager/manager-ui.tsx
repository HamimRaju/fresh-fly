"use client";

/**
 * Shared Store Manager primitives for the Stitch-converted screens
 * (Products, Edit Product, Orders, Order Details, Sales, Help, Settings).
 * One source for the page header, status pills, feedback banner and toggle
 * so the seven views stay consistent without duplicating markup.
 */
import type { ReactNode } from "react";
import Link from "next/link";
import { CheckCircle2, TriangleAlert, X } from "lucide-react";
import { cx } from "../../lib/cx";
import { Badge, type BadgeVariant } from "../ui/Badge";
import type {
  FulfilmentStatus, ManagerProductStatus, ManagerStockLevel, TxnStatus,
} from "../../lib/manager-data";

export function ManagerPageHeader({
  crumbs, title, description, actions, badge,
}: {
  crumbs: { label: string; href?: string }[];
  title: string;
  description?: string;
  actions?: ReactNode;
  badge?: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
        {crumbs.map((c, i) => (
          <span key={c.label} className="flex items-center gap-1.5">
            {i > 0 && <span aria-hidden="true">/</span>}
            {c.href ? (
              <Link href={c.href} className="hover:text-forest focus-visible:outline-2 focus-visible:outline-forest">{c.label}</Link>
            ) : (
              <span aria-current="page" className="font-medium text-forest">{c.label}</span>
            )}
          </span>
        ))}
      </nav>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-3 font-headline text-headline-lg-mobile text-forest md:text-headline-lg">
            {title}
            {badge}
          </h1>
          {description && <p className="mt-1 max-w-2xl text-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </section>
  );
}

export type Feedback = { kind: "success" | "error"; text: string } | null;

export function FeedbackBanner({ feedback, onDismiss }: { feedback: Feedback; onDismiss: () => void }) {
  if (!feedback) return null;
  const Icon = feedback.kind === "success" ? CheckCircle2 : TriangleAlert;
  return (
    <p role={feedback.kind === "error" ? "alert" : "status"} className={cx(
      "flex items-start gap-2 rounded-lg border px-4 py-3 text-sm",
      feedback.kind === "success" ? "border-brand/30 bg-softlime text-forest" : "border-red-200 bg-red-50 text-error",
    )}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span className="flex-1">{feedback.text}</span>
      <button type="button" onClick={onDismiss} aria-label="Dismiss message"
        className="shrink-0 rounded p-0.5 hover:bg-white/60 focus-visible:outline-2 focus-visible:outline-forest">
        <X className="size-4" aria-hidden="true" />
      </button>
    </p>
  );
}

const ORDER_VARIANT: Record<FulfilmentStatus, BadgeVariant> = {
  Pending: "warning", Confirmed: "info", Preparing: "info",
  "Ready for Delivery": "info", "Out for Delivery": "success", Delivered: "success", Cancelled: "error",
};

export function OrderStatusBadge({ status }: { status: FulfilmentStatus }) {
  return <Badge variant={ORDER_VARIANT[status]}>{status}</Badge>;
}

export function ProductStatusBadge({ status }: { status: ManagerProductStatus }) {
  return <Badge variant={status === "Published" ? "success" : "neutral"}>{status}</Badge>;
}

export function StockLevelBadge({ level }: { level: ManagerStockLevel }) {
  return (
    <Badge variant={level === "In Stock" ? "success" : level === "Low Stock" ? "warning" : "error"}>
      {level}
    </Badge>
  );
}

const TXN_VARIANT: Record<TxnStatus, BadgeVariant> = {
  Paid: "success", Unpaid: "error", "Pending Collection": "warning", "Refund Initiated": "warning", Failed: "error",
};

export function TxnStatusBadge({ status }: { status: TxnStatus }) {
  return <Badge variant={TXN_VARIANT[status]}>{status}</Badge>;
}

/** Accessible switch used by Settings notification preferences. */
export function Toggle({
  checked, onChange, label, id,
}: { checked: boolean; onChange: (v: boolean) => void; label: string; id: string }) {
  return (
    <button type="button" role="switch" id={id} aria-checked={checked} aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx(
        "relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest",
        checked ? "bg-brand" : "bg-neutral-300",
      )}>
      <span aria-hidden="true" className={cx(
        "absolute top-0.5 size-5 rounded-full bg-white shadow transition-all",
        checked ? "left-[22px]" : "left-0.5",
      )} />
    </button>
  );
}

/** Stat card row used by Products / Orders / Sales headers. */
export function StatCards({ stats }: { stats: { label: string; value: string; hint?: string }[] }) {
  return (
    <section aria-label="Summary" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
      {stats.map((s) => (
        <div key={s.label} className="rounded-lg border border-line bg-white p-4 shadow-sm">
          <p className="text-sm text-muted">{s.label}</p>
          <p className="mt-1 text-2xl font-bold text-forest tabular-nums">{s.value}</p>
          {s.hint && <p className="mt-1 text-xs text-muted">{s.hint}</p>}
        </div>
      ))}
    </section>
  );
}
