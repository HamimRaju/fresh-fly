"use client";

import Link from "next/link";
import { Skeleton } from "../ui/Skeleton";
import { cx } from "../../lib/cx";

/**
 * Reusable AI Assistant loading, error, usage-limit, and empty-state components
 * converted from Stitch "AI Assistant Loading, Error & Usage States".
 */

/** Animated 3-dot thinking indicator (reduced-motion safe). */
export function AssistantThinkingIndicator({
  label = "Thinking about your request...",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cx(
        "inline-flex items-center gap-3 rounded-lg border border-outline-variant bg-surface p-3.5",
        className,
      )}
    >
      <span className="inline-flex items-center gap-1" aria-hidden="true">
        <span className="size-2 animate-bounce rounded-full bg-primary motion-reduce:animate-none" />
        <span
          className="size-2 animate-bounce rounded-full bg-primary motion-reduce:animate-none"
          style={{ animationDelay: "150ms" }}
        />
        <span
          className="size-2 animate-bounce rounded-full bg-primary motion-reduce:animate-none"
          style={{ animationDelay: "300ms" }}
        />
      </span>
      <span className="font-body text-body-sm text-on-surface">{label}</span>
    </div>
  );
}

/** Live FreshFly catalogue search placeholder. */
export function CatalogueSearchLoader() {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green">
          CatalogueSearchLoader
        </span>
        <span className="font-label text-label-sm text-primary">Live Store Search</span>
      </div>
      <p className="font-body text-body-sm text-on-surface">Finding products from FreshFly...</p>
      <div className="grid grid-cols-2 gap-3" aria-hidden="true">
        {[0, 1].map((i) => (
          <div
            key={i}
            className="flex flex-col gap-2 rounded-md border border-outline-variant bg-surface p-3"
          >
            <Skeleton className="h-16 rounded-sm" />
            <Skeleton className={cx("h-3 rounded-sm", i === 0 ? "w-3/4" : "w-2/3")} />
            <Skeleton className="h-3 w-1/2 rounded-sm" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Recommendation generation row skeleton. */
export function RecommendationSkeleton() {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
      <span className="self-start rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
        RecommendationSkeleton
      </span>
      <p className="font-body text-body-sm text-on-surface-variant">
        Comparing similar FreshFly items and budget alternatives...
      </p>
      <div
        aria-hidden="true"
        className="flex items-center gap-3 rounded-md border border-outline-variant bg-surface p-3"
      >
        <Skeleton className="size-14 shrink-0 rounded-sm" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-3.5 w-2/3 rounded-sm" />
          <Skeleton className="h-3 w-1/2 rounded-sm" />
        </div>
        <Skeleton className="h-8 w-20 shrink-0 rounded-sm" />
      </div>
    </div>
  );
}

/** Categorized shopping list generation skeleton. */
export function ShoppingListSkeleton() {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
          ShoppingListSkeleton
        </span>
        <span className="font-label text-label-sm text-on-surface-variant">
          Grouping by category
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-sm bg-surface-container" aria-hidden="true">
        <div className="h-full w-1/2 animate-pulse bg-primary motion-reduce:animate-none" />
      </div>
      <div className="flex flex-col gap-2" aria-hidden="true">
        <Skeleton className="h-4 w-28 rounded-sm" />
        <Skeleton className="h-9 w-full rounded-sm" />
        <Skeleton className="mt-1 h-4 w-24 rounded-sm" />
        <Skeleton className="h-9 w-full rounded-sm" />
      </div>
    </div>
  );
}

export interface AssistantErrorCardProps {
  badge: string;
  tone?: "error" | "accent";
  title: string;
  description: string;
  actionLabel: string;
  onAction?: () => void;
}

/** Calm, human-readable assistant recovery card without exposing technical errors. */
export function AssistantErrorCard({
  badge,
  tone = "error",
  title,
  description,
  actionLabel,
  onAction,
}: AssistantErrorCardProps) {
  return (
    <article
      className={cx(
        "flex flex-col justify-between gap-3 rounded-lg border bg-surface-container-low p-4",
        tone === "error" ? "border-error/35" : "border-outline-variant",
      )}
    >
      <div>
        <span
          className={cx(
            "rounded-sm px-2 py-0.5 font-label text-label-sm",
            tone === "error" ? "bg-error/10 text-error" : "bg-accent/25 text-on-accent",
          )}
        >
          {badge}
        </span>
        <h3 className="mt-2 font-headline text-title-md text-deep-forest-green">{title}</h3>
        <p className="mt-1 font-body text-body-sm text-on-surface-variant">{description}</p>
      </div>
      <button
        type="button"
        onClick={onAction}
        className={cx(
          "h-8 self-start rounded-sm px-3 font-label text-label-sm transition-colors focus-visible:outline-2 focus-visible:outline-forest",
          tone === "error"
            ? "bg-deep-forest-green text-on-primary hover:bg-primary"
            : "border border-outline-variant bg-surface text-deep-forest-green hover:bg-primary-container",
        )}
      >
        {actionLabel}
      </button>
    </article>
  );
}

/** Honest AI usage-limit notice (no fake quota numbers or upsells). */
export function UsageLimitNotice({ className }: { className?: string }) {
  return (
    <article
      className={cx(
        "flex flex-col justify-between gap-4 rounded-lg border border-outline-variant bg-surface-container-low p-5",
        className,
      )}
    >
      <div className="flex flex-col gap-2">
        <span className="self-start rounded-sm bg-accent/25 px-2.5 py-0.5 font-label text-label-sm text-on-accent">
          UsageLimitNotice
        </span>
        <h2 className="font-headline text-title-md text-deep-forest-green sm:text-headline-sm">
          AI requests temporarily exhausted
        </h2>
        <p className="font-body text-body-sm text-on-surface-variant">
          You’ve used all available AI assistant requests for now. You can continue browsing
          FreshFly’s live catalogue, managing your saved lists, or checking out as usual.
        </p>
        <p className="rounded-sm border border-outline-variant bg-surface px-3 py-2 font-body text-body-sm text-on-surface-variant">
          Remaining quota and reset times are displayed only when confirmed by the backend—no
          placeholder numbers or upsell prompts.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link
          href="/shop"
          className="inline-flex h-9 items-center rounded-sm bg-deep-forest-green px-3.5 font-label text-label-sm text-on-primary transition-colors hover:bg-primary focus-visible:outline-2 focus-visible:outline-forest"
        >
          Browse FreshFly Shop
        </Link>
        <Link
          href="/meal-planner"
          className="inline-flex h-9 items-center rounded-sm border border-outline-variant bg-surface px-3.5 font-label text-label-sm text-deep-forest-green transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-forest"
        >
          View Saved Lists
        </Link>
      </div>
    </article>
  );
}

/** Empty conversation welcome card with optional clear-chat confirmation. */
export function EmptyConversationCard({
  onPromptClick,
  onClearCancel,
  onClearConfirm,
  showClearConfirm = false,
}: {
  onPromptClick?: (prompt: string) => void;
  onClearCancel?: () => void;
  onClearConfirm?: () => void;
  showClearConfirm?: boolean;
}) {
  const prompts = ["Suggest healthy breakfast groceries", "Plan groceries within ৳2,000"];

  return (
    <article className="flex flex-col justify-between gap-4 rounded-lg border border-outline-variant bg-surface-container-low p-5">
      <div className="flex flex-col gap-2">
        <span className="self-start rounded-sm bg-primary-container px-2.5 py-0.5 font-label text-label-sm text-deep-forest-green">
          EmptyConversationState
        </span>
        <h2 className="font-headline text-title-md text-deep-forest-green sm:text-headline-sm">
          Start a fresh grocery conversation
        </h2>
        <p className="font-body text-body-sm text-on-surface-variant">
          Ask for meal ideas, affordable swaps, or a weekly shopping list. Every product suggestion
          is matched against live FreshFly store listings.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          {prompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => onPromptClick?.(prompt)}
              className="rounded-sm border border-outline-variant bg-surface px-3 py-1.5 font-label text-label-sm text-deep-forest-green transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-forest"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {showClearConfirm && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-outline-variant bg-surface p-3">
          <span className="font-label text-label-sm text-on-surface">
            Clear this conversation?
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClearCancel}
              className="h-8 rounded-sm border border-outline-variant bg-surface-container-low px-2.5 font-label text-label-sm text-on-surface"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onClearConfirm}
              className="h-8 rounded-sm bg-error px-2.5 font-label text-label-sm text-on-error"
            >
              Clear Chat
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
