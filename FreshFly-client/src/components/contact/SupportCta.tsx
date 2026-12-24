import Link from "next/link";
import { Icon } from "../ui/Icon";
import { CONTACT_IMAGES } from "./data";

/** Support CTA — deep forest panel with image side and support/shop links. */
export function SupportCta() {
  return (
    <section className="py-section">
      <div className="mx-auto max-w-7xl px-gutter-md md:px-gutter-xl">
        <div className="grid grid-cols-1 overflow-hidden rounded-2xl bg-deep-forest-green text-white shadow-xl lg:grid-cols-12">
          <div className="flex flex-col justify-center gap-gutter-md p-gutter-xl md:p-section lg:col-span-6">
            <span className="font-label text-label-sm uppercase tracking-wider text-fresh-green">SUPPORT TEAM</span>
            <h2 className="font-headline text-headline-lg-mobile text-balance text-white md:text-display-md">
              Need Help with an Order?
            </h2>
            <p className="font-body text-body-md text-pretty text-primary-container">
              Our support team is ready to help you with your grocery shopping and delivery questions.
            </p>
            <div className="flex flex-wrap items-center gap-gutter-md pt-2">
              <a
                href="#contact-form"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-fresh-green px-6 font-label text-label-lg text-deep-forest-green shadow-md transition-transform duration-state-change hover:bg-primary-container active:scale-95"
              >
                <span>Contact Support</span>
                <Icon name="headset_mic" className="text-title-md" />
              </a>
              <Link
                href="/shop"
                className="inline-flex items-center gap-1.5 font-label text-label-lg text-white transition-colors hover:text-fresh-green"
              >
                <span>Explore Shop</span>
                <Icon name="arrow_forward" className="text-title-md" />
              </Link>
            </div>
          </div>

          <div className="relative min-h-64 overflow-hidden lg:col-span-6">
            <img
              src={CONTACT_IMAGES.ctaBasket}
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
