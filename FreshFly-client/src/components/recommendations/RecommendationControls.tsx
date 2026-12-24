"use client";

import { RefreshCw } from "lucide-react";
import { RECOMMENDATION_STORES } from "../../lib/ai-data";

interface RecommendationControlsProps {
  budget: string;
  category: string;
  store: string;
  inStockOnly: boolean;
  onBudgetChange: (v: string) => void;
  onCategoryChange: (v: string) => void;
  onStoreChange: (v: string) => void;
  onInStockChange: (v: boolean) => void;
  onReset: () => void;
  onRefreshAll: () => void;
}

export function RecommendationControls({
  budget,
  category,
  store,
  inStockOnly,
  onBudgetChange,
  onCategoryChange,
  onStoreChange,
  onInStockChange,
  onReset,
  onRefreshAll,
}: RecommendationControlsProps) {
  return (
    <section className="flex flex-col justify-between gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4 lg:flex-row lg:items-center">
      <div className="flex flex-wrap items-center gap-2.5">
        <label className="flex items-center gap-1.5 font-label text-label-sm text-on-surface-variant">
          <span>Budget</span>
          <select
            aria-label="Filter by budget"
            value={budget}
            onChange={(e) => onBudgetChange(e.target.value)}
            className="h-9 rounded-sm border-outline-variant bg-surface pr-8 pl-2.5 font-label text-label-sm text-on-surface focus:border-primary focus:ring-primary"
          >
            <option value="all">All budgets</option>
            <option value="200">Under ৳200</option>
            <option value="300">Under ৳300</option>
            <option value="450">Under ৳450</option>
          </select>
        </label>

        <label className="flex items-center gap-1.5 font-label text-label-sm text-on-surface-variant">
          <span>Category</span>
          <select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => onCategoryChange(e.target.value)}
            className="h-9 rounded-sm border-outline-variant bg-surface pr-8 pl-2.5 font-label text-label-sm text-on-surface focus:border-primary focus:ring-primary"
          >
            <option value="all">All categories</option>
            <option value="produce">Fresh Produce</option>
            <option value="bakery-eggs">Bakery &amp; Eggs</option>
            <option value="dairy-pantry">Dairy &amp; Pantry</option>
          </select>
        </label>

        <label className="flex items-center gap-1.5 font-label text-label-sm text-on-surface-variant">
          <span>Store</span>
          <select
            aria-label="Filter by store"
            value={store}
            onChange={(e) => onStoreChange(e.target.value)}
            className="h-9 rounded-sm border-outline-variant bg-surface pr-8 pl-2.5 font-label text-label-sm text-on-surface focus:border-primary focus:ring-primary"
          >
            <option value="all">All stores</option>
            {RECOMMENDATION_STORES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>

        <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-sm border border-outline-variant bg-surface px-3">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => onInStockChange(e.target.checked)}
            className="rounded-sm border-outline text-primary focus:ring-primary"
          />
          <span className="font-label text-label-sm text-on-surface">In-stock only</span>
        </label>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={onReset}
          className="h-9 rounded-sm border border-outline-variant bg-surface px-3 font-label text-label-sm text-on-surface transition-colors hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-forest"
        >
          Reset
        </button>
        <button
          type="button"
          onClick={onRefreshAll}
          className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-deep-forest-green px-3 font-label text-label-sm text-on-primary transition-colors hover:bg-primary focus-visible:outline-2 focus-visible:outline-forest"
        >
          <RefreshCw className="size-3.5" aria-hidden="true" />
          Refresh All
        </button>
      </div>
    </section>
  );
}
