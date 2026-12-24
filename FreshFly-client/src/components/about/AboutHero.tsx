import Link from "next/link";
import { Icon } from "../ui/Icon";
import { ABOUT_IMAGES } from "./data";

/** About hero — headline, layered photographic composition, floating info cards. */
export function AboutHero() {
  return (
    <section className="relative overflow-hidden border-b border-outline-variant bg-surface-container-low py-gutter-xl md:py-section">
      {/* Subtle ambient organic accent */}
      <svg
        aria-hidden="true"
        viewBox="0 0 400 400"
        className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 text-primary-container opacity-60"
      >
        <circle cx="200" cy="200" r="180" fill="currentColor" />
      </svg>

      <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 items-center gap-gutter-xl px-gutter-md lg:grid-cols-12 md:px-gutter-xl">
        {/* Left copy */}
        <div className="flex flex-col items-start gap-gutter-md lg:col-span-6">
          <span
            role="status"
            className="inline-flex items-center gap-2 rounded-full bg-primary-container px-3.5 py-1.5 text-on-primary-container"
          >
            <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
            <span className="font-label text-label-sm uppercase tracking-wider">GET TO KNOW FRESHFLY</span>
          </span>

          <h1 className="font-display text-display-lg-mobile text-balance text-deep-forest-green md:text-display-lg">
            Bringing Freshness Closer to Every Home.
          </h1>

          <p className="max-w-xl font-body text-body-lg text-pretty text-on-surface/85">
            FreshFly makes everyday grocery shopping easier by connecting customers with fresh products, trusted
            grocery stores, and convenient doorstep delivery.
          </p>

          <div className="flex flex-wrap items-center gap-gutter-sm pt-1">
            <a
              href="#our-story"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-primary px-6 text-on-primary shadow-md transition-transform duration-state-change hover:-translate-y-0.5 hover:bg-deep-forest-green active:scale-95"
            >
              <span className="font-label text-label-lg">Explore Our Story</span>
              <Icon name="arrow_downward" className="text-title-md" />
            </a>

            <Link
              href="/shop"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-md border border-outline-variant bg-surface px-6 font-label text-label-lg text-deep-forest-green transition-colors duration-state-change hover:bg-primary-container"
            >
              <span>Start Shopping</span>
              <Icon name="arrow_forward" className="text-title-md" />
            </Link>
          </div>
        </div>

        {/* Right layered photographic composition */}
        <div className="relative lg:col-span-6">
          <div className="relative rounded-2xl bg-primary-container/50 p-3 md:p-4">
            <div className="aspect-[4/3] overflow-hidden rounded-xl bg-surface shadow-lg">
              <img
                src={ABOUT_IMAGES.heroBasket}
                alt="Artisan woven basket overflowing with fresh vegetables, leafy greens, tomatoes, and avocados"
                className="h-full w-full object-cover transition-transform duration-700 hover:scale-105"
              />
            </div>

            {/* Floating lower-left farm-fresh card */}
            <div className="absolute -bottom-5 -left-4 hidden items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-low/95 p-2.5 pr-4 shadow-lg backdrop-blur-md sm:flex">
              <img
                src={ABOUT_IMAGES.farmerGreens}
                alt="Farmer harvesting fresh greens"
                loading="lazy"
                decoding="async"
                className="h-12 w-12 shrink-0 rounded-lg object-cover"
              />
              <div>
                <p className="font-headline text-label-lg text-deep-forest-green">Farm-Sourced</p>
                <p className="font-body text-body-sm text-on-surface-variant">Daily harvest partners</p>
              </div>
            </div>

            {/* Floating upper-right delivery card */}
            <div className="absolute -top-4 -right-3 hidden items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-low/95 p-2.5 pr-4 shadow-lg backdrop-blur-md sm:flex">
              <img
                src={ABOUT_IMAGES.doorstepDelivery}
                alt="FreshFly doorstep delivery"
                loading="lazy"
                decoding="async"
                className="h-12 w-12 shrink-0 rounded-lg object-cover"
              />
              <div>
                <p className="font-headline text-label-lg text-deep-forest-green">Doorstep Delivery</p>
                <p className="font-body text-body-sm text-primary">Fast &amp; reliable</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
