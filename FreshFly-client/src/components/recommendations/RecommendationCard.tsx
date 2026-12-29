"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import type { RecommendationItem, RecommendationUiState } from "../../lib/ai-data";
import { formatPrice } from "../../lib/shop-data";
import { useAddedFeedback } from "../../lib/use-added-feedback";
import { cx } from "../../lib/cx";

interface RecommendationCardProps {
  item: RecommendationItem;
  uiState: RecommendationUiState;
  isCompared: boolean;
  onDismiss: (item: RecommendationItem) => void;
  onToggleCompare: (id: string) => void;
  onQuickAdd: (item: RecommendationItem) => void;
}

export function RecommendationCard({
  item,
  uiState,
  isCompared,
  onDismiss,
  onToggleCompare,
  onQuickAdd,
}: RecommendationCardProps) {
  const isOos = uiState === "out-of-stock" && item.outOfStock;
  const showPriceChange = uiState === "price-changed" && item.priceChangedFrom !== null;
  const { added, flash } = useAddedFeedback();

  return (
    <article className="flex flex-col gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
      <div className="relative">
        <img
          src={item.image}
          alt={item.name}
          loading="lazy"
          decoding="async"
          className="h-40 w-full rounded-sm border border-outline-variant object-cover"
        />
        {item.discountLabel && (
          <span className="absolute top-2 left-2 rounded-sm bg-accent/90 px-2 py-0.5 font-label text-label-sm text-on-accent">
            {item.discountLabel}
          </span>
        )}
        <button
          type="button"
          onClick={() => onDismiss(item)}
          title="Not relevant"
          className="absolute top-2 right-2 rounded-sm border border-outline-variant bg-surface-container-low px-2 py-0.5 font-label text-label-sm text-on-surface hover:text-error focus-visible:outline-2 focus-visible:outline-forest"
        >
          Dismiss
        </button>
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate font-label text-label-sm text-on-surface-variant">
            {item.store}
          </span>
          <span
            className={cx(
              "shrink-0 font-label text-label-sm",
              isOos ? "text-error" : "text-primary",
            )}
          >
            {isOos ? "Out of Stock" : item.stock}
          </span>
        </div>
        <h3 className="font-headline text-title-md leading-snug text-deep-forest-green">
          {item.name}
        </h3>
        <p className="font-body text-body-sm text-on-surface-variant">
          {item.unit} · {item.unitComparable}
        </p>
      </div>

      <p className="rounded-sm border border-outline-variant bg-surface px-2.5 py-1.5 font-body text-body-sm text-deep-forest-green">
        {item.reason}
      </p>

      {showPriceChange && item.priceChangedFrom !== null && (
        <p className="rounded-sm bg-accent/25 px-2.5 py-1.5 font-label text-label-sm text-on-accent">
          Price updated from {formatPrice(item.priceChangedFrom)} to {formatPrice(item.price)}
        </p>
      )}

      <div className="flex items-baseline justify-between gap-2 pt-1">
        <div className="flex items-baseline gap-2">
          <span className="font-headline text-headline-sm text-deep-forest-green tabular-nums">
            {formatPrice(item.price)}
          </span>
          {item.originalPrice !== null && (
            <del className="font-body text-body-sm text-on-surface-variant tabular-nums">
              {formatPrice(item.originalPrice)}
            </del>
          )}
        </div>
        <button
          type="button"
          onClick={() => onToggleCompare(item.id)}
          className={cx(
            "rounded-sm border px-2.5 py-1 font-label text-label-sm transition-colors focus-visible:outline-2 focus-visible:outline-forest",
            isCompared
              ? "border-primary bg-primary-container text-deep-forest-green"
              : "border-outline-variant bg-surface text-on-surface",
          )}
        >
          {isCompared ? "Comparing" : "Compare"}
        </button>
      </div>

      <div className="mt-auto grid grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          disabled={isOos}
          onClick={() => {
            onQuickAdd(item);
            flash();
          }}
          className={cx(
            "inline-flex h-9 items-center justify-center gap-1 rounded-sm font-label text-label-sm transition-[transform,background-color] focus-visible:outline-2 focus-visible:outline-forest",
            isOos
              ? "cursor-not-allowed bg-surface-container text-on-surface-variant"
              : "cursor-pointer bg-deep-forest-green text-on-primary hover:bg-primary active:scale-95",
          )}
        >
          {isOos ? (
            "Unavailable"
          ) : added ? (
            <>
              <Check className="animate-cart-added size-4" aria-hidden="true" /> Added!
            </>
          ) : (
            "Quick Add"
          )}
        </button>
        <Link
          href={`/shop/${item.productId}`}
          className="inline-flex h-9 items-center justify-center rounded-sm border border-outline-variant bg-surface-container-low font-label text-label-sm text-on-surface transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-forest"
        >
          View Details
        </Link>
      </div>
    </article>
  );
}
