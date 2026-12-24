"use client";

import { isItemUnavailable, type PlanUiState, type SmartShoppingItem } from "../../lib/ai-data";
import { formatPrice } from "../../lib/shop-data";

interface ShoppingListSummaryProps {
  items: SmartShoppingItem[];
  planState: PlanUiState;
  onBulkAdd: () => void;
  onSaveList: () => void;
}

export function ShoppingListSummary({
  items,
  planState,
  onBulkAdd,
  onSaveList,
}: ShoppingListSummaryProps) {
  const forceNoMatch = planState === "no-match";
  const total = items.length;
  const purchased = items.filter((i) => i.purchased).length;
  const remaining = total - purchased;

  let unavailable = 0;
  let subtotal = 0;
  for (const item of items) {
    const unmatched = forceNoMatch || !item.matchedName || item.price === null;
    const isOut = isItemUnavailable(item, planState);
    if (isOut) unavailable += 1;
    if (!unmatched && !isOut && !item.purchased && item.price !== null) {
      subtotal += item.price * item.qty;
    }
  }

  return (
    <aside className="flex flex-col gap-4 rounded-lg border border-outline-variant bg-surface-container-low p-5 lg:sticky lg:top-24 lg:col-span-4">
      <div className="border-b border-outline-variant pb-3">
        <h2 className="font-headline text-headline-sm text-deep-forest-green">
          Shopping List Summary
        </h2>
        <p className="mt-0.5 font-body text-body-sm text-on-surface-variant text-balance">
          Totals reflect verified FreshFly catalogue prices only.
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-y-2.5 text-body-sm">
        <dt className="text-on-surface-variant">Total unique items</dt>
        <dd className="text-right font-semibold text-on-surface tabular-nums">{total}</dd>

        <dt className="text-on-surface-variant">Already purchased</dt>
        <dd className="text-right font-semibold text-primary tabular-nums">{purchased}</dd>

        <dt className="text-on-surface-variant">Remaining items</dt>
        <dd className="text-right font-semibold text-on-surface tabular-nums">{remaining}</dd>

        <dt className="text-on-surface-variant">Items unavailable</dt>
        <dd className="text-right font-semibold text-error tabular-nums">{unavailable}</dd>

        <dt className="border-t border-outline-variant pt-2 font-medium text-on-surface-variant">
          Estimated subtotal (matched)
        </dt>
        <dd className="border-t border-outline-variant pt-2 text-right font-headline text-headline-sm text-deep-forest-green tabular-nums">
          {formatPrice(subtotal)}
        </dd>
      </dl>

      <p className="rounded-sm border border-outline-variant bg-surface px-3 py-2 font-body text-body-sm text-on-surface-variant">
        Unmatched ingredients requiring manual selection are excluded from the estimated subtotal.
      </p>

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={onBulkAdd}
          className="h-10 w-full rounded-sm bg-deep-forest-green font-label text-label-md text-on-primary transition-colors hover:bg-primary focus-visible:outline-2 focus-visible:outline-forest"
        >
          Add Available Items to Cart
        </button>
        <button
          type="button"
          onClick={onSaveList}
          className="h-9 w-full rounded-sm border border-outline-variant bg-surface font-label text-label-sm text-deep-forest-green transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-forest"
        >
          Save Shopping List
        </button>
      </div>
    </aside>
  );
}
