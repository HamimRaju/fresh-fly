"use client";

import Link from "next/link";
import { useCart } from "../../lib/cart-context";
import { linesFromCart } from "../../lib/customer-data";
import { formatPrice } from "../../lib/shop-data";

export function AssistantSidebar() {
  const { items, count, hydrated } = useCart();
  const lines = hydrated ? linesFromCart(items) : [];

  return (
    <aside className="flex flex-col gap-gutter-md lg:sticky lg:top-24 lg:col-span-4">
      <section className="flex flex-col gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-5">
        <div className="flex items-center justify-between border-b border-outline-variant pb-3">
          <h2 className="font-headline text-title-md text-deep-forest-green">Items in Your Cart</h2>
          <span className="rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green tabular-nums">
            {count} {count === 1 ? "item" : "items"}
          </span>
        </div>

        {lines.length === 0 ? (
          <p className="py-2 font-body text-body-sm text-on-surface-variant">
            No items added yet. Use “Add to Cart” on any recommendation to build your basket.
          </p>
        ) : (
          <ul className="max-h-60 divide-y divide-outline-variant overflow-y-auto text-body-sm">
            {lines.map(({ product, quantity }) => (
              <li key={product.id} className="flex justify-between gap-2 py-2">
                <span className="truncate text-on-surface">
                  {product.name}
                  {quantity > 1 && (
                    <span className="ml-1 text-xs text-on-surface-variant">×{quantity}</span>
                  )}
                </span>
                <span className="shrink-0 font-medium text-deep-forest-green tabular-nums">
                  {formatPrice(product.price * quantity)}
                </span>
              </li>
            ))}
          </ul>
        )}

        <Link
          href="/cart"
          className="mt-1 inline-flex h-9 w-full items-center justify-center rounded-sm bg-deep-forest-green font-label text-label-md text-on-primary transition-colors hover:bg-primary focus-visible:outline-2 focus-visible:outline-forest"
        >
          Review Cart &amp; Checkout
        </Link>
        <Link
          href="/meal-planner"
          className="inline-flex h-9 w-full items-center justify-center rounded-sm border border-outline-variant bg-surface font-label text-label-sm text-deep-forest-green transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-forest"
        >
          Open Meal Planner
        </Link>
      </section>

      <section
        aria-label="Privacy and accuracy notice"
        className="flex flex-col gap-2 rounded-lg border border-outline-variant bg-surface-container-low p-5"
      >
        <h2 className="font-headline text-title-md text-deep-forest-green">
          How FreshFly Assistant Works
        </h2>
        <ul className="space-y-1.5 font-body text-body-sm text-on-surface-variant">
          <li>• Suggestions are helpful recommendations, not guaranteed facts.</li>
          <li>• Prices (BDT) and stock are checked against FreshFly store listings.</li>
          <li>• Review quantities in your shopping list before adding to cart.</li>
          <li>• Do not enter passwords, card numbers, or private personal info.</li>
        </ul>
      </section>
    </aside>
  );
}
