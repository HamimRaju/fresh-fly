import Link from "next/link";
import type { Product } from "../../lib/shop-data";
import { Icon } from "../ui/Icon";
import { ProductCard } from "../shop/ProductCard";

/** You May Also Like — related products on the shared ProductCard. */
export function RelatedProducts({ products }: { products: Product[] }) {
  if (products.length === 0) return null;

  return (
    <section className="pb-section">
      <div className="mx-auto max-w-7xl px-gutter-md md:px-gutter-xl">
        <div className="mb-gutter-lg flex flex-col justify-between gap-gutter-sm sm:flex-row sm:items-end">
          <div>
            <h2 className="font-headline text-headline-lg-mobile text-deep-forest-green md:text-headline-lg">
              You May Also Like
            </h2>
            <p className="mt-1 font-body text-body-md text-on-surface-variant">
              Discover more fresh products selected for your everyday needs.
            </p>
          </div>
          <Link
            href="/shop"
            className="inline-flex shrink-0 items-center gap-1.5 font-label text-label-lg text-primary hover:underline"
          >
            <span>View All Products</span>
            <Icon name="arrow_forward" className="text-title-md" />
          </Link>
        </div>

        <div className="grid grid-cols-2 items-stretch gap-gutter-md md:gap-gutter-lg lg:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} layout="grid" />
          ))}
        </div>
      </div>
    </section>
  );
}
