"use client";

import type { AlternativeComparison } from "../../lib/ai-data";
import { formatPrice } from "../../lib/shop-data";

interface AlternativeComparisonCardProps {
  comparison: AlternativeComparison;
  onAdd: (productId: string, name: string) => void;
}

export function AlternativeComparisonCard({ comparison, onAdd }: AlternativeComparisonCardProps) {
  const { savingsLabel, original, alternative, alternativeNote } = comparison;

  return (
    <article className="flex flex-col gap-4 rounded-lg border border-outline-variant bg-surface-container-low p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-label text-label-md text-deep-forest-green">
          FreshFly Assistant · Price &amp; Unit Comparison
        </span>
        <span className="rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green">
          {savingsLabel}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5 rounded-sm border border-outline-variant bg-surface p-3.5">
          <span className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
            Original Product
          </span>
          <p className="font-medium text-deep-forest-green">{original.name}</p>
          <p className="text-body-sm text-on-surface-variant">
            Unit: {original.unit} · {original.store}
          </p>
          <div className="flex items-center justify-between pt-1">
            <span className="font-headline text-title-md text-deep-forest-green tabular-nums">
              {formatPrice(original.price)}
            </span>
            <span className="rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
              {original.status}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-1.5 rounded-sm border border-primary/25 bg-primary-container/35 p-3.5">
          <span className="font-label text-label-sm uppercase tracking-wider text-primary">
            Lower-Cost Alternative
          </span>
          <p className="font-medium text-deep-forest-green">{alternative.name}</p>
          <p className="text-body-sm text-on-surface-variant">
            Unit: {alternative.unit} · {alternative.store}
          </p>
          <div className="flex items-center justify-between pt-1">
            <span className="font-headline text-title-md text-deep-forest-green tabular-nums">
              {formatPrice(alternative.price)}
            </span>
            <button
              type="button"
              onClick={() => onAdd(alternative.id, alternative.name)}
              className="h-7 rounded-sm bg-primary px-2.5 font-label text-label-sm text-on-primary transition-colors hover:bg-deep-forest-green focus-visible:outline-2 focus-visible:outline-forest"
            >
              Add
            </button>
          </div>
        </div>
      </div>

      <p className="font-body text-body-sm text-on-surface-variant text-balance">
        {alternativeNote}
      </p>
    </article>
  );
}
