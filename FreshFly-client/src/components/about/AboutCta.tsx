import Link from "next/link";
import { Icon } from "../ui/Icon";
import { ABOUT_IMAGES } from "./data";

/** About CTA — deep forest panel with image side and shop links. */
export function AboutCta() {
  return (
    <section className="pb-section">
      <div className="mx-auto max-w-7xl px-gutter-md md:px-gutter-xl">
        <div className="grid grid-cols-1 items-stretch overflow-hidden rounded-2xl bg-deep-forest-green text-white shadow-xl lg:grid-cols-12">
          <div className="flex flex-col justify-center gap-gutter-md p-gutter-xl md:p-12 lg:col-span-6">
            <span className="font-label text-label-sm uppercase tracking-wider text-fresh-green">
              START WITH FRESHFLY
            </span>
            <h2 className="font-headline text-headline-lg-mobile text-balance text-white md:text-display-md">
              Ready to Make Grocery Shopping Easier?
            </h2>
            <p className="max-w-lg font-body text-body-md text-pretty text-white/85">
              Discover fresh groceries and enjoy a more convenient way to shop with FreshFly.
            </p>
            <div className="flex flex-wrap items-center gap-gutter-md pt-2">
              <Link
                href="/shop"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-fresh-green px-6 font-label text-label-lg text-deep-forest-green shadow-md transition-transform duration-state-change hover:bg-primary-container active:scale-95"
              >
                <span>Start Shopping</span>
                <Icon name="arrow_forward" className="text-title-md" />
              </Link>
              <Link
                href="/shop#product-grid"
                className="inline-flex items-center gap-1.5 font-label text-label-lg text-white transition-colors hover:text-fresh-green"
              >
                <span>Explore Products</span>
                <Icon name="chevron_right" className="text-title-md" />
              </Link>
            </div>
          </div>

          <div className="relative min-h-64 overflow-hidden lg:col-span-6">
            <img
              src={ABOUT_IMAGES.ctaBasket}
              alt="Freshly harvested vegetables and fruits in a woven market basket"
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
