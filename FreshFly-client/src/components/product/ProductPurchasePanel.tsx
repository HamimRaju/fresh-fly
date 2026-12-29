"use client";

import { useCart } from "../../lib/cart-context";
import { discountPct, formatPrice, type Product } from "../../lib/shop-data";
import { cx } from "../../lib/cx";
import { Icon } from "../ui/Icon";
import { ProductStars } from "./ProductStars";
import type { ProductDetail, UnitOption } from "./data";

/**
 * Right-column info card: title, rating, price + unit selector,
 * quantity + add-to-cart + wishlist, availability note.
 * Unit/quantity state lives in the page view (shared with the sticky bar).
 */
export function ProductPurchasePanel({
  product,
  detail,
  unit,
  unitIdx,
  onUnitChange,
  qty,
  onQtyChange,
  onAdd,
  justAdded,
}: {
  product: Product;
  detail: ProductDetail;
  unit: UnitOption;
  unitIdx: number;
  onUnitChange: (idx: number) => void;
  qty: number;
  onQtyChange: (qty: number) => void;
  onAdd: () => void;
  justAdded: boolean;
}) {
  const { wishlist, toggleWishlist } = useCart();
  const wished = !!wishlist[product.id];
  const pct = unit.orig ? Math.round(((unit.orig - unit.price) / unit.orig) * 100) : discountPct(product);
  const title = detail.longTitle ?? product.name;

  return (
    <div className="flex flex-col gap-gutter-md rounded-xl border border-outline-variant bg-surface-container-low p-gutter-lg shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-label text-label-md uppercase tracking-wider text-primary">{detail.eyebrow}</span>
        {product.inStock ? (
          <span
            role="status"
            className="inline-flex items-center gap-1.5 rounded-full bg-primary-container px-3 py-1 text-on-primary-container"
          >
            <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
            <span className="font-label text-label-sm">In Stock</span>
          </span>
        ) : (
          <span role="status" className="inline-flex items-center gap-1.5 rounded-full bg-surface-container px-3 py-1">
            <span className="font-label text-label-sm text-on-surface-variant">Out of Stock</span>
          </span>
        )}
      </div>

      <div>
        <h1 className="mb-2 font-display text-display-md-mobile text-balance text-deep-forest-green md:text-display-md">
          {title}
        </h1>
        {product.brand && <p className="mb-2 font-body text-body-sm text-on-surface-variant">Brand: {product.brand}</p>}
        {product.sku && <p className="mb-2 font-body text-body-sm text-on-surface-variant">SKU: {product.sku}</p>}

        {detail.rating && (
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <ProductStars value={parseFloat(detail.rating.value)} className="text-accent" />
            <span aria-hidden="true" className="sr-only">
              Rated {detail.rating.value} out of 5 stars
            </span>
            <span className="font-headline text-title-md text-deep-forest-green tabular-nums">
              {detail.rating.value} / 5.0
            </span>
            <a
              href="#product-tabs"
              className="font-body text-body-sm text-primary tabular-nums hover:underline"
            >
              ({detail.rating.count} customer reviews)
            </a>
          </div>
        )}
      </div>

      {/* Price + unit selector */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-md border-y border-outline-variant pt-gutter-sm pb-gutter-sm">
        <div className="flex items-baseline gap-gutter-sm tabular-nums">
          <span className="font-display text-display-md text-deep-forest-green">{formatPrice(unit.price)}</span>
          {unit.orig && <span className="font-body text-title-md text-on-surface-variant line-through">{formatPrice(unit.orig)}</span>}
          {pct > 0 && (
            <span className="rounded-full bg-accent px-2.5 py-0.5 font-label text-label-sm text-on-accent">{pct}% OFF</span>
          )}
        </div>

        {detail.units.length > 1 && (
          <div
            role="group"
            aria-label="Select pack weight"
            className="flex items-center gap-1.5 rounded-md border border-outline-variant bg-surface p-1"
          >
            {detail.units.map((u, i) => (
              <button
                key={u.label}
                type="button"
                aria-pressed={i === unitIdx}
                onClick={() => onUnitChange(i)}
                className={cx(
                  "rounded px-3 py-1 font-label text-label-md transition-colors",
                  i === unitIdx
                    ? "bg-primary text-on-primary shadow-sm"
                    : "text-on-surface-variant hover:text-deep-forest-green",
                )}
              >
                {u.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <p className="font-body text-body-md text-pretty text-on-surface-variant">{detail.description}</p>

      {/* Quantity + purchase actions */}
      <div className="flex flex-col gap-gutter-sm pt-1">
        <div className="flex items-center gap-2 sm:gap-gutter-sm">
          <div className="inline-flex h-12 shrink-0 items-center gap-1 rounded-md border border-outline-variant bg-surface px-1 sm:gap-2 sm:px-1.5">
            <button
              type="button"
              aria-label="Decrease quantity"
              onClick={() => onQtyChange(Math.max(1, qty - 1))}
              className="flex h-8 w-8 items-center justify-center rounded text-deep-forest-green transition-transform duration-state-change hover:bg-primary-container active:scale-90 sm:h-9 sm:w-9"
            >
              <Icon name="remove" className="text-title-md" />
            </button>
            <span className="w-6 text-center font-headline text-title-md text-deep-forest-green tabular-nums sm:w-8">
              {qty}
            </span>
            <button
              type="button"
              aria-label="Increase quantity"
              onClick={() => onQtyChange(qty + 1)}
              className="flex h-8 w-8 items-center justify-center rounded text-deep-forest-green transition-transform duration-state-change hover:bg-primary-container active:scale-90 sm:h-9 sm:w-9"
            >
              <Icon name="add" className="text-title-md" />
            </button>
          </div>

          <button
            type="button"
            disabled={!product.inStock}
            onClick={onAdd}
            className={cx(
              "inline-flex h-12 min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md px-3 text-on-primary shadow-md transition-[transform,background-color] duration-state-change ease-state-change hover:bg-deep-forest-green active:scale-95 disabled:pointer-events-none disabled:bg-neutral-300 disabled:text-neutral-500 sm:gap-2 sm:px-6",
              justAdded ? "bg-deep-forest-green" : "bg-primary",
            )}
          >
            {justAdded ? (
              <>
                <Icon name="check_circle" className="animate-cart-added shrink-0 text-title-md" />
                <span className="font-label text-label-lg whitespace-nowrap">Added to Cart!</span>
              </>
            ) : (
              <>
                <Icon name="add_shopping_cart" className="shrink-0 text-title-md" />
                <span className="font-label text-label-lg whitespace-nowrap">Add to Cart</span>
              </>
            )}
          </button>

          <button
            type="button"
            aria-pressed={wished}
            aria-label={`${wished ? "Remove" : "Add"} ${title} ${wished ? "from" : "to"} wishlist`}
            onClick={() => toggleWishlist(product.id)}
            className={cx(
              "flex h-12 w-11 shrink-0 items-center justify-center rounded-md border border-outline-variant bg-surface transition-transform duration-state-change active:scale-95 hover:bg-primary-container sm:w-12",
              wished ? "text-error" : "text-deep-forest-green",
            )}
          >
            <Icon
              name="favorite"
              className="text-title-md"
              style={wished ? { fontVariationSettings: "'FILL' 1" } : undefined}
            />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 font-body text-body-sm text-on-surface-variant">
          <span className="inline-flex items-center gap-1.5">
            <Icon name="bolt" className="text-title-md text-primary" />
            {product.stockCount != null ? `${product.stockCount} available for immediate purchase.` : "Available for immediate purchase."}
          </span>
          {justAdded && (
            <span role="status" className="inline-flex items-center gap-1 font-label text-label-md text-primary">
              <Icon name="check_circle" className="text-title-md" />
              Added to your cart!
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
