"use client";

import { CheckCircle2, X } from "lucide-react";

/** Transient confirmation banner used across customer account screens (Stitch toast). */
export function CustomerToast({
  message,
  onDismiss,
  actionLabel,
  onAction,
}: {
  message: string;
  onDismiss: () => void;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div
      role="status"
      className="flex items-center justify-between gap-3 rounded-md border border-primary/25 bg-primary-container px-4 py-3 text-sm text-forest"
    >
      <span className="flex items-center gap-2">
        <CheckCircle2 className="size-5 shrink-0 text-brand" aria-hidden="true" />
        {message}
      </span>
      <span className="flex shrink-0 items-center gap-1">
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="rounded px-2 py-1 font-semibold text-brand hover:text-forest focus-visible:outline-2 focus-visible:outline-forest"
          >
            {actionLabel}
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="rounded p-1 text-muted hover:text-forest focus-visible:outline-2 focus-visible:outline-forest"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </span>
    </div>
  );
}
