import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PRODUCTS } from "../../lib/shop-data";
import { ProductCard } from "../shop/ProductCard";
import { DEMO_CATALOGUE_ENABLED, DEMO_PRODUCTS, DEMO_CATEGORY_NAMES } from "../../lib/demo-catalogue";
import { toProduct } from "../../lib/catalogue";

/**
 * "You might also need" (Cart) / "Picked for You" (Dashboard) — one block,
 * catalogue items not already in the cart, reusing the shop ProductCard.
 */
export function Recommendations({ title, excludeIds = [], limit = 3 }: {
  title: string;
  excludeIds?: string[];
  limit?: number;
}) {
  const catalogue = DEMO_CATALOGUE_ENABLED
    ? DEMO_PRODUCTS.map((dto) => toProduct(dto, DEMO_CATEGORY_NAMES))
    : PRODUCTS;
  const picks = catalogue.filter((p) => !excludeIds.includes(p.id)).slice(0, limit);
  if (picks.length === 0) return null;
  return (
    <section aria-label={title} className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-4">
        <h2 className="font-headline text-headline-sm text-forest">{title}</h2>
        <Link href="/shop" className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand hover:text-forest focus-visible:outline-2 focus-visible:outline-forest">
          Browse all <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
        {picks.map((p) => <ProductCard key={p.id} product={p} layout="grid" />)}
      </div>
    </section>
  );
}
