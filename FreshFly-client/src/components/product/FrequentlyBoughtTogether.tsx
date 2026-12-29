"use client";

import { useCart } from "../../lib/cart-context";
import { formatPrice, type Product } from "../../lib/shop-data";
import { useAddedFeedback } from "../../lib/use-added-feedback";
import { cx } from "../../lib/cx";
import { Icon } from "../ui/Icon";

/** Frequently Bought Together — connected item row with combined total and add-all. */
export function FrequentlyBoughtTogether({ items, copy }: { items: Product[]; copy?: string }) {
  const { addItem } = useCart();
  const { added, flash } = useAddedFeedback();
  const total = items.reduce((sum, p) => sum + p.price, 0);

  return (
    <section className="py-gutter-xl">
      <div className="mx-auto max-w-7xl px-gutter-md md:px-gutter-xl">
        <div className="rounded-xl border border-outline-variant bg-surface-container-low p-gutter-lg shadow-sm md:p-gutter-xl">
          <div className="mb-gutter-lg flex flex-col justify-between gap-gutter-sm md:flex-row md:items-end">
            <div>
              <span className="font-label text-label-sm uppercase tracking-wider text-primary">
                PERFECT BREAKFAST BUNDLE
              </span>
              <h2 className="mt-1 font-headline text-headline-lg-mobile text-deep-forest-green md:text-headline-md">
                Frequently Bought Together
              </h2>
            </div>
            {copy && <p className="font-body text-body-sm text-on-surface-variant">{copy}</p>}
          </div>

          <div className="flex flex-col items-stretch justify-between gap-gutter-lg lg:flex-row lg:items-center">
            {/* Connected item row */}
            <div className="flex flex-1 flex-wrap items-center justify-center gap-3 sm:justify-start md:gap-4 lg:justify-start">
              {items.map((p, i) => (
                <div key={p.id} className="flex items-center gap-3 md:gap-4">
                  {i > 0 && (
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-container text-primary"
                    >
                      <Icon name="add" className="text-title-md" />
                    </span>
                  )}
                  <div className="flex w-36 flex-col gap-2 rounded-lg border border-outline-variant bg-surface p-3 sm:w-44">
                    <div className="aspect-square overflow-hidden rounded-md bg-surface-container-low">
                      <img
                        src={p.image}
                        alt={p.name}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <h3 className="font-title text-label-lg text-deep-forest-green">{p.name}</h3>
                    <span className="font-headline text-title-md text-primary tabular-nums">{formatPrice(p.price)}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Bundle total & CTA */}
            <div className="flex shrink-0 flex-col items-center gap-gutter-md rounded-xl border border-outline-variant bg-surface p-gutter-md sm:flex-row sm:justify-between lg:w-64 lg:flex-col lg:items-stretch">
              <div>
                <p className="font-label text-label-md text-on-surface-variant">
                  Combined Bundle Total ({items.length} items)
                </p>
                <p className="mt-0.5 font-display text-display-md-mobile text-deep-forest-green tabular-nums">
                  {formatPrice(total)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => { void (async () => { for (const p of items) await addItem(p.id); })(); flash(); }}
                className={cx(
                  "inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-md px-5 font-label text-label-lg text-on-primary shadow-sm transition-[transform,background-color] duration-state-change hover:bg-deep-forest-green active:scale-95 sm:w-auto lg:w-full",
                  added ? "bg-deep-forest-green" : "bg-primary",
                )}
              >
                {added ? (
                  <>
                    <Icon name="check_circle" className="animate-cart-added text-title-md" />
                    <span>Added All!</span>
                  </>
                ) : (
                  <>
                    <Icon name="shopping_bag" className="text-title-md" />
                    <span>Add All to Cart</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
