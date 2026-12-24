import Link from "next/link";
import { BadgePercent } from "lucide-react";
import { Container } from "../ui/Container";

/** Offers banner — merged from freshfly-nextjs OffersBanner (dark card, full-bleed image). */
export function PromoBanner() {
  return (
    <section id="offers" className="bg-white py-8">
      <Container>
        <div className="grid grid-cols-1 items-center overflow-hidden rounded-[24px] bg-deep-forest-green text-white shadow-lg lg:grid-cols-12">
          <div className="flex flex-col items-start gap-4 p-6 md:p-8 lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-label text-label-sm rounded-full bg-accent px-3 py-1 text-on-accent">LIMITED TIME OFFER</span>
              <span className="font-label text-label-sm rounded-full bg-softlime px-3 py-1 text-forest">UP TO 30% OFF</span>
            </div>
            <h2 className="font-display text-display-md-mobile md:text-display-md text-balance text-white">Fresh Deals, Better Everyday Savings.</h2>
            <p className="font-body text-body-lg max-w-prose text-pretty text-softlime">
              Discover exclusive offers on your favorite grocery essentials, seasonal fruit boxes, and local farm bundles.
            </p>
            <Link href="/shop?sale=1" className="font-label text-label-lg inline-flex items-center justify-center gap-2 rounded bg-accent px-6 py-3.5 text-on-accent shadow-md transition-[transform,background-color] duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-softlime">
              <span>Explore Offers</span>
              <BadgePercent className="size-5" aria-hidden="true" />
            </Link>
          </div>
          <div className="h-full lg:col-span-6">
            <img src="/stitch/promo-basket.jpg" alt="Fresh organic grocery basket with seasonal fruits and vegetables" loading="lazy" decoding="async" className="aspect-[4/3] size-full min-h-72 object-cover" />
          </div>
        </div>
      </Container>
    </section>
  );
}
