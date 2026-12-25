"use client";

import Link from "next/link";
import {
  SHOPPING_LIST_CATEGORIES,
  isItemUnavailable,
  type PlanUiState,
  type SmartShoppingItem,
} from "../../lib/ai-data";
import { formatPrice } from "../../lib/shop-data";
import { cx } from "../../lib/cx";
import { resolveProductImage } from "../../lib/product-image-resolution";
import { ProductImage } from "../product/ProductImage";

interface SmartShoppingListProps {
  items: SmartShoppingItem[];
  planState: PlanUiState;
  onTogglePurchased: (id: string) => void;
  onAdjustQty: (id: string, delta: number) => void;
  onRemove: (id: string) => void;
  onAddSingle: (item: SmartShoppingItem) => void;
}

export function SmartShoppingList({
  items,
  planState,
  onTogglePurchased,
  onAdjustQty,
  onRemove,
  onAddSingle,
}: SmartShoppingListProps) {
  const forceNoMatch = planState === "no-match";
  const showPriceChanged = planState === "price-changed";

  return (
    <div className="flex flex-col gap-4 lg:col-span-8">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h2 className="font-headline text-headline-sm text-deep-forest-green">
            Smart Grocery Shopping List
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            AI-extracted meal ingredients paired with verified FreshFly catalogue listings where
            available.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 font-label text-label-sm">
          <span className="rounded-sm bg-primary-container px-2 py-0.5 text-deep-forest-green">
            Catalogue Match
          </span>
          <span className="rounded-sm bg-accent/25 px-2 py-0.5 text-on-accent">
            Manual Selection Needed
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        {SHOPPING_LIST_CATEGORIES.map((category) => {
          const catItems = items.filter((it) => it.category === category);
          if (catItems.length === 0) return null;

          return (
            <div
              key={category}
              className="flex flex-col gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4"
            >
              <div className="flex items-center justify-between border-b border-outline-variant pb-2">
                <h3 className="font-headline text-title-md text-deep-forest-green">{category}</h3>
                <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
                  {catItems.length} {catItems.length === 1 ? "item" : "items"}
                </span>
              </div>

              <div className="flex flex-col gap-2.5">
                {catItems.map((item) => {
                  const isUnmatched = forceNoMatch || !item.matchedName || item.price === null;
                  const unavailable = isItemUnavailable(item, planState);
                  const hasPriceChange = !isUnmatched && showPriceChanged && item.oldPrice !== null;

                  return (
                    <div
                      key={item.id}
                      className={cx(
                        "flex flex-col justify-between gap-3 rounded-md border border-outline-variant p-3 sm:flex-row sm:items-center",
                        item.purchased ? "bg-surface-container" : "bg-surface",
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <input
                          type="checkbox"
                          checked={item.purchased}
                          onChange={() => onTogglePurchased(item.id)}
                          aria-label={`Mark ${item.ingredient} as purchased`}
                          className="shrink-0 rounded-sm border-outline text-primary focus:ring-primary"
                        />
                        {!isUnmatched && item.image && (
                          <ProductImage
                            src={resolveProductImage({ id: item.productId, images: [item.image] })}
                            alt={item.matchedName ?? item.ingredient}
                            className="size-11 shrink-0 rounded-sm border border-outline-variant object-cover"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={cx(
                                "font-headline text-title-md text-deep-forest-green",
                                item.purchased && "line-through",
                              )}
                            >
                              {item.ingredient}
                            </span>
                            {isUnmatched ? (
                              <span className="rounded-sm bg-accent/25 px-2 py-0.5 font-label text-label-sm text-on-accent">
                                Manual selection needed
                              </span>
                            ) : (
                              <span className="rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green">
                                Catalogue Match
                              </span>
                            )}
                          </div>

                          {isUnmatched ? (
                            <p className="mt-0.5 font-body text-body-sm text-on-surface-variant">
                              No exact FreshFly listing matched. Select a product manually from the
                              shop catalogue.
                            </p>
                          ) : (
                            <p
                              className={cx(
                                "mt-0.5 font-body text-body-sm",
                                item.purchased ? "text-on-surface" : "text-on-surface-variant",
                              )}
                            >
                              Matched: <strong className="text-on-surface">{item.matchedName}</strong>{" "}
                              ({item.unit}) · {item.store} ·{" "}
                              <span
                                className={cx(
                                  "font-medium",
                                  unavailable ? "text-error" : "text-primary",
                                )}
                              >
                                {unavailable ? "Unavailable" : "In Stock"}
                              </span>
                            </p>
                          )}

                          {hasPriceChange && item.oldPrice !== null && item.price !== null && (
                            <p className="mt-1 inline-block rounded-sm bg-accent/25 px-2 py-0.5 font-label text-label-sm text-on-accent">
                              Price updated from {formatPrice(item.oldPrice)} to{" "}
                              {formatPrice(item.price)}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 sm:justify-end">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-label={`Decrease quantity of ${item.ingredient}`}
                            onClick={() => onAdjustQty(item.id, -1)}
                            className="flex size-7 items-center justify-center rounded-sm border border-outline-variant bg-surface-container-low font-label text-label-sm text-on-surface hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-forest"
                          >
                            −
                          </button>
                          <span className="w-6 text-center font-label text-label-sm tabular-nums">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase quantity of ${item.ingredient}`}
                            onClick={() => onAdjustQty(item.id, 1)}
                            className="flex size-7 items-center justify-center rounded-sm border border-outline-variant bg-surface-container-low font-label text-label-sm text-on-surface hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-forest"
                          >
                            +
                          </button>
                        </div>

                        <div className="min-w-[4.5rem] text-right">
                          {isUnmatched || item.price === null ? (
                            <span className="font-label text-label-sm text-on-surface-variant">
                              Unpriced
                            </span>
                          ) : (
                            <span className="font-headline text-title-md text-deep-forest-green tabular-nums">
                              {formatPrice(item.price * item.qty)}
                            </span>
                          )}
                        </div>

                        {isUnmatched ? (
                          <Link
                            href="/shop"
                            className="inline-flex h-8 items-center rounded-sm border border-outline-variant bg-surface-container-low px-2.5 font-label text-label-sm text-deep-forest-green hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-forest"
                          >
                            Browse
                          </Link>
                        ) : (
                          <button
                            type="button"
                            disabled={unavailable}
                            onClick={() => onAddSingle(item)}
                            className={cx(
                              "h-8 rounded-sm px-2.5 font-label text-label-sm transition-colors focus-visible:outline-2 focus-visible:outline-forest",
                              unavailable
                                ? "cursor-not-allowed bg-surface-container text-on-surface-variant"
                                : "bg-deep-forest-green text-on-primary hover:bg-primary",
                            )}
                          >
                            {unavailable ? "Out" : "Add"}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onRemove(item.id)}
                          aria-label={`Remove ${item.ingredient}`}
                          className={cx(
                            "font-label text-label-sm hover:text-error focus-visible:outline-2 focus-visible:outline-forest",
                            item.purchased ? "text-on-surface" : "text-on-surface-variant",
                          )}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
