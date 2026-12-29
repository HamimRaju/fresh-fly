"use client";

import { memo } from "react";
import Link from "next/link";
import { Check, Heart, ShoppingCart } from "lucide-react";
import { discountPct, formatPrice, type Product } from "../../lib/shop-data";
import { useCart } from "../../lib/cart-context";
import { useAddedFeedback } from "../../lib/use-added-feedback";
import { cx } from "../../lib/cx";

interface Props {
  product: Product;
  layout: "grid" | "list";
}

/** Memoized: only re-renders when its own product/layout/wishlist state changes. */
export const ProductCard = memo(function ProductCard({ product, layout }: Props) {
  const { addItem, wishlist, toggleWishlist } = useCart();
  const wished = !!wishlist[product.id];
  const pct = discountPct(product);
  const list = layout === "list";
  const { added, flash } = useAddedFeedback();

  return (
    <article
      className={cx(
        "group flex h-full flex-col justify-between gap-3 rounded-lg border border-line bg-cream p-4 shadow-sm transition-[transform,box-shadow] duration-card-lift ease-card-lift hover:-translate-y-1 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        list && "sm:flex-row sm:items-center",
      )}
    >
      <div className={cx(list && "sm:flex sm:items-center sm:gap-4 sm:flex-1")}>
        <div
          className={cx(
            "relative mb-3 overflow-hidden rounded-md bg-white",
            list ? "aspect-square w-full sm:mb-0 sm:size-32 sm:shrink-0" : "aspect-square",
          )}
        >
          <Link
            href={`/shop/${product.slug ?? product.id}`}
            aria-label={`View ${product.name} details`}
            className="block size-full rounded-sm focus-visible:outline-2 focus-visible:outline-forest"
          >
            <img
              src={product.image}
              alt={product.name}
              loading="lazy"
              decoding="async"
              className="size-full object-cover transition-transform duration-card-lift ease-card-lift group-hover:scale-105 motion-reduce:transition-none"
              onError={(e) => {
                e.currentTarget.src =
                  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400'%3E%3Crect width='400' height='400' fill='%23e5e7eb'/%3E%3C/svg%3E";
              }}
            />
          </Link>
          {pct > 0 && (
            <span className="absolute top-2.5 left-2.5 rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-forest">
              {pct}% OFF
            </span>
          )}
          {product.featured && (
            <span className="absolute right-2.5 bottom-2.5 rounded-full bg-softlime px-2.5 py-0.5 text-xs font-semibold text-forest">
              Featured
            </span>
          )}
          <button
            type="button"
            onClick={() => void toggleWishlist(product.id)}
            aria-pressed={wished}
            aria-label={`${wished ? "Remove" : "Add"} ${product.name} ${wished ? "from" : "to"} wishlist`}
            className={cx(
              "absolute top-2.5 right-2.5 flex size-8 items-center justify-center rounded-full border border-line bg-cream/95 transition-colors focus-visible:outline-2 focus-visible:outline-forest",
              wished ? "text-red-600" : "text-muted hover:text-red-600",
            )}
          >
            <Heart className="size-4" fill={wished ? "currentColor" : "none"} aria-hidden="true" />
          </button>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between gap-1">
            <span className="text-xs text-muted">
              {product.category} • {product.unit}
            </span>
            {product.inStock ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-brand">
                <span className="size-2 rounded-full bg-brand" aria-hidden="true" />
                {product.stockCount != null ? `${product.stockCount} in stock` : "In Stock"}
              </span>
            ) : (
              <span className="text-xs font-medium text-muted">Out of Stock</span>
            )}
          </div>
          <h3 className="font-semibold text-forest">
            <Link
              href={`/shop/${product.slug ?? product.id}`}
              className="rounded-sm hover:text-brand focus-visible:outline-2 focus-visible:outline-forest"
            >
              {product.name}
            </Link>
          </h3>
          {product.brand && <p className="text-xs font-medium text-muted">{product.brand}</p>}
          {product.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{product.description}</p>}
          <p className="text-sm text-muted">{product.store}</p>
          {product.sku && <p className="text-xs text-muted">SKU: {product.sku}</p>}
        </div>
      </div>

      <div className={cx("flex flex-col gap-2", list && "sm:w-48 sm:shrink-0")}>
        <div className="flex items-baseline gap-2 tabular-nums">
          <span className="text-lg font-semibold text-forest">{formatPrice(product.price)}</span>
          {product.oldPrice && (
            <span className="text-sm text-muted line-through">{formatPrice(product.oldPrice)}</span>
          )}
        </div>
        <button
          type="button"
          disabled={!product.inStock}
          onClick={() => {
            void addItem(product.id);
            flash();
          }}
          className={cx(
            "inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded px-3 text-sm font-medium text-white shadow-sm transition-[transform,background-color] duration-state-change ease-state-change hover:bg-forest active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest disabled:cursor-not-allowed disabled:bg-neutral-300 disabled:text-neutral-500",
            added ? "bg-forest" : "bg-brand",
          )}
        >
          {added ? (
            <>
              <Check className="animate-cart-added size-4" aria-hidden="true" />
              Added to Cart
            </>
          ) : (
            <>
              <ShoppingCart className="size-4" aria-hidden="true" />
              Add to Cart
            </>
          )}
        </button>
      </div>
    </article>
  );
});
