"use client";

import { useEffect, useRef } from "react";
import { ChevronDown, SlidersHorizontal, X } from "lucide-react";
import type { ShopFilters } from "../../lib/shop-data";
import { cx } from "../../lib/cx";

/** A selectable store: `slug` is the filter value sent to the API, `name` is display-only. */
export interface StoreOption {
  slug: string;
  name: string;
}

interface Props {
  filters: ShopFilters;
  onChange: (patch: Partial<ShopFilters>) => void;
  onClear: () => void;
  /** Verified stores from GET /api/v1/stores (Step 03A). */
  stores: readonly StoreOption[];
  /** Data-derived price bounds in taka; slider/inputs disabled until loaded. */
  priceMin: number;
  priceMax: number;
}

const summaryClasses =
  "flex cursor-pointer list-none items-center justify-between font-semibold text-forest [&::-webkit-details-marker]:hidden";

/** Single filter panel reused by the desktop sidebar AND the mobile drawer (no duplication). */
export function FilterPanel({ filters, onChange, onClear, stores, priceMin, priceMax }: Props) {
  const boundsReady = priceMax > priceMin;
  const toggleStore = (slug: string) =>
    onChange({
      stores: filters.stores.includes(slug)
        ? filters.stores.filter((s) => s !== slug)
        : [...filters.stores, slug],
    });

  const clampPrice = (patch: Partial<ShopFilters>) => {
    if (!boundsReady) return;
    const nextMin = patch.minPrice ?? filters.minPrice;
    const nextMax = patch.maxPrice ?? filters.maxPrice;
    onChange({
      ...patch,
      minPrice: Math.max(priceMin, Math.min(Math.min(nextMin, nextMax), priceMax)),
      maxPrice: Math.max(priceMin, Math.min(Math.max(nextMin, nextMax), priceMax)),
    });
  };

  const inputClasses =
    "h-9 w-full rounded border border-line bg-white px-2.5 text-sm tabular-nums text-ink focus:border-brand focus:outline-none";

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between border-b border-line pb-3">
        <h2 className="inline-flex items-center gap-1.5 font-semibold text-forest">
          <SlidersHorizontal className="size-4 text-brand" aria-hidden="true" /> Filters
        </h2>
        <button type="button" onClick={onClear} className="text-sm font-medium text-brand hover:underline focus-visible:outline-2 focus-visible:outline-forest">
          Clear All
        </button>
      </div>

      <details open className="border-b border-line pb-4">
        <summary className={summaryClasses}>
          Price Range <ChevronDown className="size-4 text-muted" aria-hidden="true" />
        </summary>
        <div className="mt-3 flex flex-col gap-3">
          <input
            type="range" min={priceMin} max={priceMax} value={filters.maxPrice} disabled={!boundsReady}
            onChange={(e) => clampPrice({ maxPrice: Number(e.target.value) })}
            className="w-full cursor-pointer accent-brand disabled:cursor-not-allowed disabled:opacity-50" aria-label="Maximum price"
          />
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-xs text-muted">
              Min (৳)
              <input type="number" value={filters.minPrice} min={priceMin} max={priceMax} disabled={!boundsReady}
                onChange={(e) => clampPrice({ minPrice: Number(e.target.value) || priceMin })}
                className={cx(inputClasses, "mt-1")} />
            </label>
            <label className="block text-xs text-muted">
              Max (৳)
              <input type="number" value={filters.maxPrice} min={priceMin} max={priceMax} disabled={!boundsReady}
                onChange={(e) => clampPrice({ maxPrice: Number(e.target.value) || priceMax })}
                className={cx(inputClasses, "mt-1")} />
            </label>
          </div>
        </div>
      </details>

      <details open className="border-b border-line pb-4">
        <summary className={summaryClasses}>
          Discount <ChevronDown className="size-4 text-muted" aria-hidden="true" />
        </summary>
        <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-sm text-ink">
          <input type="checkbox" checked={filters.onSaleOnly}
            onChange={(e) => onChange({ onSaleOnly: e.target.checked })}
            className="size-4 rounded border-line accent-brand" />
          On Sale Only
        </label>
      </details>

      <details open>
        <summary className={summaryClasses}>
          Store <ChevronDown className="size-4 text-muted" aria-hidden="true" />
        </summary>
        <div className="mt-3 flex flex-col gap-2 text-sm text-ink">
          {stores.length === 0 ? (
            <p className="text-muted">No stores available.</p>
          ) : stores.map((store) => (
            <label key={store.slug} className="flex cursor-pointer items-center gap-2.5">
              <input type="checkbox" checked={filters.stores.includes(store.slug)}
                onChange={() => toggleStore(store.slug)} className="size-4 rounded border-line accent-brand" />
              {store.name}
            </label>
          ))}
        </div>
      </details>
    </div>
  );
}

/** Mobile drawer wrapping the same FilterPanel. Closes on Escape/backdrop; locks scroll. */
export function MobileFilterDrawer({ open, onClose, children }: {
  open: boolean; onClose: () => void; children: React.ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.querySelector<HTMLElement>("button, input")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-forest/40 backdrop-blur-sm lg:hidden" onClick={onClose}>
      <div
        ref={panelRef} role="dialog" aria-modal="true" aria-label="Filter products"
        className="flex h-full w-80 max-w-full flex-col justify-between gap-6 overflow-y-auto bg-cream p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
            <h2 className="font-semibold text-forest">Filter Products</h2>
            <button type="button" onClick={onClose} aria-label="Close filters"
              className={cx("flex size-9 items-center justify-center rounded bg-white text-forest hover:bg-softlime/60 focus-visible:outline-2 focus-visible:outline-forest")}>
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          {children}
        </div>
        <button type="button" onClick={onClose}
          className="h-11 w-full rounded bg-brand font-medium text-white hover:bg-forest focus-visible:outline-2 focus-visible:outline-forest motion-safe:active:scale-[0.98]">
          Apply Filters
        </button>
      </div>
    </div>
  );
}
