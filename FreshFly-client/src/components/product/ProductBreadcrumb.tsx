import Link from "next/link";
import type { Product } from "../../lib/shop-data";
import { Icon } from "../ui/Icon";

/** Home / Shop / category / product breadcrumb. */
export function ProductBreadcrumb({ product }: { product: Product }) {
  return (
    <section className="border-b border-outline-variant bg-surface-container-low py-3.5">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-gutter-sm px-gutter-md md:px-gutter-xl">
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 font-label text-label-md text-on-surface-variant"
        >
          <Link href="/" className="transition-colors duration-state-change hover:text-primary">
            Home
          </Link>
          <Icon name="chevron_right" className="text-body-sm" />
          <Link href="/shop" className="transition-colors duration-state-change hover:text-primary">
            Shop
          </Link>
          <Icon name="chevron_right" className="text-body-sm" />
          <Link
            href={`/shop?category=${encodeURIComponent(product.category)}#product-grid`}
            className="transition-colors duration-state-change hover:text-primary"
          >
            {product.category}
          </Link>
          <Icon name="chevron_right" className="text-body-sm" />
          <span className="font-semibold text-deep-forest-green">{product.name}</span>
        </nav>
      </div>
    </section>
  );
}
