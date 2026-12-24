"use client";

import type { AssistantListItem } from "../../lib/ai-data";
import { formatPrice } from "../../lib/shop-data";

interface AssistantShoppingListCardProps {
  items: AssistantListItem[];
  budget?: number;
  onToggle: (id: string) => void;
  onChangeQty: (id: string, delta: number) => void;
  onAddSelected: () => void;
}

export function AssistantShoppingListCard({
  items,
  budget = 2000,
  onToggle,
  onChangeQty,
  onAddSelected,
}: AssistantShoppingListCardProps) {
  const selected = items.filter((item) => item.checked);
  const subtotal = selected.reduce((sum, item) => sum + item.product.price * item.qty, 0);
  const remaining = budget - subtotal;

  return (
    <article className="flex flex-col gap-4 rounded-lg border border-outline-variant bg-surface-container-low p-5">
      <div className="flex flex-col justify-between gap-2 border-b border-outline-variant pb-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-headline text-title-md text-deep-forest-green">
            Weekly Family Grocery List
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Adjust quantities before adding selected items to your cart.
          </p>
        </div>
        <span className="self-start rounded-sm bg-primary-container px-2.5 py-1 font-label text-label-sm text-deep-forest-green tabular-nums sm:self-auto">
          Est. Subtotal: <strong>{formatPrice(subtotal)}</strong>
        </span>
      </div>

      <div className="flex flex-col gap-3 text-body-sm">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-outline-variant bg-surface p-3"
          >
            <label className="flex min-w-0 cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={item.checked}
                onChange={() => onToggle(item.id)}
                className="size-4 rounded-sm border-outline-variant text-primary focus:ring-primary/20"
              />
              <div>
                <span className="block font-medium text-deep-forest-green">
                  {item.product.name} ({item.product.unit})
                </span>
                <span className="text-label-sm text-on-surface-variant">
                  {item.product.category} · {formatPrice(item.product.price)} / unit
                </span>
              </div>
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={`Decrease quantity of ${item.product.name}`}
                onClick={() => onChangeQty(item.id, -1)}
                className="flex size-7 items-center justify-center rounded-sm border border-outline-variant bg-surface-container-low font-label text-deep-forest-green hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-forest"
              >
                −
              </button>
              <span className="w-6 text-center font-label tabular-nums">{item.qty}</span>
              <button
                type="button"
                aria-label={`Increase quantity of ${item.product.name}`}
                onClick={() => onChangeQty(item.id, 1)}
                className="flex size-7 items-center justify-center rounded-sm border border-outline-variant bg-surface-container-low font-label text-deep-forest-green hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-forest"
              >
                +
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <span className="font-body text-label-sm text-on-surface-variant tabular-nums">
          {remaining >= 0
            ? `Within your ${formatPrice(budget)} budget (${formatPrice(remaining)} remaining)`
            : `${formatPrice(Math.abs(remaining))} over your ${formatPrice(budget)} budget`}
        </span>
        <button
          type="button"
          disabled={selected.length === 0}
          onClick={onAddSelected}
          className="h-9 rounded-sm bg-primary px-4 font-label text-label-md text-on-primary transition-colors hover:bg-deep-forest-green disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-forest"
        >
          Add Selected to Cart
        </button>
      </div>
    </article>
  );
}
