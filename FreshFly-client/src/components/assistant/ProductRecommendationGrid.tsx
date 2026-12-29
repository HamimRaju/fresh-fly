"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import type { AssistantRecommendation } from "../../lib/ai-data";
import { formatPrice } from "../../lib/shop-data";
import { cx } from "../../lib/cx";

interface ProductRecommendationGridProps {
  items: AssistantRecommendation[];
  onAdd: (productId: string, name: string) => void;
}

export function ProductRecommendationGrid({ items, onAdd }: ProductRecommendationGridProps) {
  const [addedId, setAddedId] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const handleAdd = (productId: string, name: string) => {
    onAdd(productId, name);
    setAddedId(productId);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setAddedId(null), 1600);
  };

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {items.map(({ product, badge }) => (
        <div
          key={product.id}
          className="flex gap-3 rounded-md border border-outline-variant bg-surface p-3"
        >
          <img
            src={product.image}
            alt={product.name}
            loading="lazy"
            decoding="async"
            className="size-16 shrink-0 rounded-sm border border-outline-variant object-cover"
          />
          <div className="flex min-w-0 flex-1 flex-col justify-between gap-1">
            <div>
              <p className="truncate text-body-sm font-medium text-deep-forest-green">
                {product.name}
              </p>
              <p className="truncate text-label-sm text-on-surface-variant">
                {product.store} · {product.unit}
              </p>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-headline text-title-md text-deep-forest-green tabular-nums">
                {formatPrice(product.price)}
              </span>
              <span
                className={cx(
                  "rounded-sm px-1.5 py-0.5 font-label text-label-sm",
                  badge === "In Stock"
                    ? "bg-primary-container text-deep-forest-green"
                    : "bg-accent/25 text-on-accent",
                )}
              >
                {badge}
              </span>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleAdd(product.id, product.name)}
                className={cx(
                  "inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1 rounded-sm px-2.5 font-label text-label-sm text-on-primary transition-[transform,background-color] hover:bg-deep-forest-green active:scale-95 focus-visible:outline-2 focus-visible:outline-forest",
                  addedId === product.id ? "bg-deep-forest-green" : "bg-primary",
                )}
              >
                {addedId === product.id ? (
                  <>
                    <Check className="animate-cart-added size-3.5" aria-hidden="true" /> Added!
                  </>
                ) : (
                  "Add to Cart"
                )}
              </button>
              <Link
                href={`/shop/${product.id}`}
                className="inline-flex h-8 items-center rounded-sm border border-outline-variant bg-surface-container-low px-2.5 font-label text-label-sm text-deep-forest-green transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-forest"
              >
                View
              </Link>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
