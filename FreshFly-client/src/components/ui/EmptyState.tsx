import type { ReactNode } from "react";
import { PackageSearch, Search } from "lucide-react";
import { cx } from "../../lib/cx";

export interface EmptyStateProps {
  icon?: ReactNode;
  badge?: string;
  badgeTone?: "default" | "primary" | "accent";
  title: string;
  description?: string;
  action?: ReactNode;
  secondaryAction?: ReactNode;
  className?: string;
}

const badgeToneClasses: Record<NonNullable<EmptyStateProps["badgeTone"]>, string> = {
  default: "bg-surface-container text-on-surface",
  primary: "bg-primary-container text-deep-forest-green",
  accent: "bg-accent/25 text-on-accent",
};

/**
 * Standard FreshFly EmptyState (Stitch "Global Empty States System").
 * Backwards-compatible with existing icon/title/description/action usages.
 */
export function EmptyState({
  icon,
  badge,
  badgeTone = "primary",
  title,
  description,
  action,
  secondaryAction,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cx(
        "flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-outline-variant bg-surface-container-low px-6 py-12 text-center",
        className,
      )}
    >
      {badge && (
        <span
          className={cx(
            "rounded-sm px-2.5 py-0.5 font-label text-label-sm",
            badgeToneClasses[badgeTone],
          )}
        >
          {badge}
        </span>
      )}
      <div
        className="flex size-11 items-center justify-center rounded-full border border-outline-variant bg-surface text-primary"
        aria-hidden="true"
      >
        {icon ?? <PackageSearch className="size-5" />}
      </div>
      <div className="flex flex-col items-center gap-1">
        <h3 className="font-headline text-title-md text-deep-forest-green">{title}</h3>
        {description && (
          <p className="max-w-sm font-body text-body-sm text-on-surface-variant">{description}</p>
        )}
      </div>
      {(action || secondaryAction) && (
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}

export interface CompactEmptyStateProps {
  icon?: ReactNode;
  message: string;
  action?: ReactNode;
  className?: string;
}

/** Inline / table compact empty state variant (Stitch `CompactEmptyState`). */
export function CompactEmptyState({
  icon,
  message,
  action,
  className,
}: CompactEmptyStateProps) {
  return (
    <div
      className={cx(
        "flex items-center justify-between gap-3 rounded-lg border border-outline-variant bg-surface p-4",
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="shrink-0 text-on-surface-variant" aria-hidden="true">
          {icon ?? <Search className="size-4" />}
        </span>
        <span className="font-body text-body-sm text-on-surface-variant">{message}</span>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export interface PageEmptyStateProps {
  image?: string;
  imageAlt?: string;
  badge?: string;
  title: string;
  description: string;
  action?: ReactNode;
  secondaryAction?: ReactNode;
  className?: string;
}

/** Full-page first-time empty state variant (Stitch `PageEmptyState`). */
export function PageEmptyState({
  image,
  imageAlt = "",
  badge,
  title,
  description,
  action,
  secondaryAction,
  className,
}: PageEmptyStateProps) {
  return (
    <div
      className={cx(
        "flex flex-col items-center gap-4 rounded-xl border border-outline-variant bg-surface-container-low p-6 text-center sm:p-8",
        className,
      )}
    >
      {badge && (
        <span className="self-start rounded-sm bg-primary-container px-2.5 py-0.5 font-label text-label-sm text-deep-forest-green">
          {badge}
        </span>
      )}
      {image && (
        <img
          src={image}
          alt={imageAlt}
          className="h-36 w-full max-w-md rounded-md border border-outline-variant object-cover"
        />
      )}
      <div className="flex max-w-lg flex-col items-center gap-1.5">
        <h2 className="font-headline text-headline-sm text-deep-forest-green">{title}</h2>
        <p className="font-body text-body-sm text-on-surface-variant text-balance">{description}</p>
      </div>
      {(action || secondaryAction) && (
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}
