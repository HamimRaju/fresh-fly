"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, Check } from "lucide-react";
import type { RecommendationItem, RecommendationUiState } from "../../lib/ai-data";
import { formatPrice } from "../../lib/shop-data";
import { cx } from "../../lib/cx";

interface ProductComparisonPanelProps {
  items: RecommendationItem[];
  uiState: RecommendationUiState;
  onRemove: (id: string) => void;
  onQuickAdd: (item: RecommendationItem) => void;
  onResetDefault: () => void;
}

export function ProductComparisonPanel({
  items,
  uiState,
  onRemove,
  onQuickAdd,
  onResetDefault,
}: ProductComparisonPanelProps) {
  const [addedId, setAddedId] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const handleQuickAdd = (item: RecommendationItem) => {
    onQuickAdd(item);
    setAddedId(item.productId);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setAddedId(null), 1600);
  };

  return (
    <section
      aria-label="Product comparison panel"
      className="flex flex-col gap-4 rounded-lg border border-outline-variant bg-surface-container-low p-5"
    >
      <div className="flex flex-col justify-between gap-2 border-b border-outline-variant pb-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-headline text-headline-sm text-deep-forest-green">
              Compare Selected Alternatives
            </h2>
            <span className="rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green tabular-nums">
              {items.length} selected
            </span>
          </div>
          <p className="mt-0.5 font-body text-body-sm text-on-surface-variant">
            Compare store pricing, unit sizes, availability, and potential savings side-by-side (2–3
            products).
          </p>
        </div>
        <button
          type="button"
          onClick={onResetDefault}
          className="self-start rounded-sm border border-outline-variant bg-surface px-3 py-1.5 font-label text-label-sm text-on-surface transition-colors hover:bg-surface-container sm:self-auto focus-visible:outline-2 focus-visible:outline-forest"
        >
          Reset Default 3
        </button>
      </div>

      {/* Explicit Unit Difference Notice */}
      <div className="flex items-start gap-2 rounded-sm bg-accent/25 px-3.5 py-2.5 font-body text-body-sm text-on-accent">
        <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>
          <strong>Unit notice:</strong> Package sizes and units differ across compared items (pieces
          vs. weight packs). Check price per 100g where available before switching.
        </span>
      </div>

      {items.length === 0 ? (
        <div className="rounded-sm border border-outline-variant bg-surface p-4 text-body-sm text-on-surface-variant">
          Select 2 to 3 products using the Compare button on any card below.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {items.map((p) => {
            const isOos = uiState === "out-of-stock" && p.outOfStock;
            return (
              <div
                key={p.id}
                className="flex flex-col gap-3 rounded-md border border-outline-variant bg-surface p-4"
              >
                <div className="flex items-start gap-3">
                  <img
                    src={p.image}
                    alt={p.name}
                    loading="lazy"
                    decoding="async"
                    className="size-14 shrink-0 rounded-sm border border-outline-variant object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-headline text-title-md leading-snug text-deep-forest-green">
                      {p.name}
                    </h3>
                    <p className="font-body text-body-sm text-on-surface-variant">{p.store}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemove(p.id)}
                    aria-label={`Remove ${p.name} from comparison`}
                    className="font-label text-label-sm text-on-surface-variant hover:text-error focus-visible:outline-2 focus-visible:outline-forest"
                  >
                    Remove
                  </button>
                </div>

                <dl className="grid grid-cols-2 gap-x-2 gap-y-1.5 border-t border-outline-variant pt-2 text-body-sm">
                  <dt className="text-on-surface-variant">Unit / Size</dt>
                  <dd className="text-right font-medium text-on-surface">{p.unit}</dd>
                  <dt className="text-on-surface-variant">Unit Price</dt>
                  <dd className="text-right font-medium text-on-surface tabular-nums">
                    {p.unitComparable}
                  </dd>
                  <dt className="text-on-surface-variant">Total Price</dt>
                  <dd className="text-right font-headline text-deep-forest-green tabular-nums">
                    {formatPrice(p.price)}
                  </dd>
                  <dt className="text-on-surface-variant">Availability</dt>
                  <dd
                    className={cx(
                      "text-right font-medium",
                      isOos ? "text-error" : "text-primary",
                    )}
                  >
                    {isOos ? "Out of Stock" : p.stock}
                  </dd>
                  <dt className="text-on-surface-variant">Savings</dt>
                  <dd className="text-right font-medium text-deep-forest-green">
                    {p.discountLabel ?? p.savingsVsAnchor}
                  </dd>
                </dl>

                <button
                  type="button"
                  disabled={isOos}
                  onClick={() => handleQuickAdd(p)}
                  className={cx(
                    "mt-auto inline-flex h-9 w-full items-center justify-center gap-1 rounded-sm font-label text-label-sm transition-[transform,background-color] focus-visible:outline-2 focus-visible:outline-forest",
                    isOos
                      ? "cursor-not-allowed bg-surface-container text-on-surface-variant"
                      : "cursor-pointer bg-deep-forest-green text-on-primary hover:bg-primary active:scale-95",
                  )}
                >
                  {isOos ? (
                    "Out of Stock"
                  ) : addedId === p.productId ? (
                    <>
                      <Check className="animate-cart-added size-4" aria-hidden="true" /> Added!
                    </>
                  ) : (
                    "Quick Add to Cart"
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
