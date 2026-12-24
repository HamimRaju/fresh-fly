import { Icon } from "../ui/Icon";
import { CONTACT_IMAGES, TRUST_HIGHLIGHTS } from "./data";

/** Contact hero — headline, trust highlights, and support visual composition. */
export function ContactHero() {
  return (
    <section className="relative overflow-hidden border-b border-outline-variant bg-surface-container-low py-gutter-xl md:py-section">
      {/* Soft green organic shapes */}
      <svg
        aria-hidden="true"
        viewBox="0 0 400 400"
        className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 text-primary-container opacity-60"
      >
        <circle cx="200" cy="200" r="180" fill="currentColor" />
      </svg>
      <svg
        aria-hidden="true"
        viewBox="0 0 240 240"
        className="pointer-events-none absolute -bottom-16 -left-16 h-64 w-64 text-primary-container opacity-35"
      >
        <circle cx="120" cy="120" r="105" fill="currentColor" />
      </svg>

      <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 items-center gap-gutter-xl px-gutter-md lg:grid-cols-12 md:px-gutter-xl">
        {/* Left copy */}
        <div className="flex flex-col items-start gap-gutter-md lg:col-span-6">
          <span
            role="status"
            className="inline-flex items-center gap-2 rounded-full bg-primary-container px-3.5 py-1.5 text-on-primary-container"
          >
            <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
            <span className="font-label text-label-sm uppercase tracking-wider">WE&#39;RE HERE TO HELP</span>
          </span>

          <h1 className="font-display text-display-lg-mobile text-balance text-deep-forest-green md:text-display-lg">
            Let&#39;s Talk. We&#39;re Always Happy to Help.
          </h1>

          <p className="max-w-xl font-body text-body-lg text-pretty text-on-surface/85">
            Have a question about your groceries, orders, or delivery? Our team is ready to make your FreshFly
            experience better.
          </p>

          {/* Three trust highlights */}
          <div className="grid w-full grid-cols-1 gap-gutter-sm pt-1 sm:grid-cols-3">
            {TRUST_HIGHLIGHTS.map(({ icon, label }) => (
              <div
                key={label}
                className="flex items-center gap-2.5 rounded-xl border border-outline-variant bg-surface px-3.5 py-2.5"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-container text-primary">
                  <Icon name={icon} className="text-title-md" />
                </span>
                <span className="font-label text-label-md text-deep-forest-green">{label}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm pt-1">
            <a
              href="#contact-form"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-primary px-6 text-on-primary shadow-md transition-transform duration-state-change hover:-translate-y-0.5 hover:bg-deep-forest-green active:scale-95"
            >
              <span className="font-label text-label-lg">Send Us a Message</span>
              <Icon name="arrow_downward" className="text-title-md" />
            </a>

            <a
              href="#faq"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-md border border-outline-variant bg-surface px-6 font-label text-label-lg text-deep-forest-green transition-colors duration-state-change hover:bg-primary-container"
            >
              <span>Browse FAQs</span>
              <Icon name="help_outline" className="text-title-md" />
            </a>
          </div>
        </div>

        {/* Right visual composition */}
        <div className="relative lg:col-span-6">
          <div className="relative rounded-2xl bg-primary-container/50 p-3 shadow-md md:p-4">
            <div className="aspect-[4/3] overflow-hidden rounded-xl bg-surface shadow-lg">
              <img
                src={CONTACT_IMAGES.supportSpecialist}
                alt="Friendly FreshFly customer support specialist with a headset, smartphone, and fresh organic vegetables"
                className="h-full w-full object-cover transition-transform duration-700 hover:scale-105"
              />
            </div>

            {/* Floating support chat visual card */}
            <div className="absolute -top-4 -right-3 hidden items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-low/95 p-3 pr-4 shadow-lg backdrop-blur-md sm:flex">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-deep-forest-green text-fresh-green">
                <Icon name="chat_bubble" className="text-title-md" />
              </span>
              <div>
                <p className="font-headline text-label-lg text-deep-forest-green">Order &amp; Chat Support</p>
                <p className="font-body text-body-sm text-primary">Fast, friendly replies</p>
              </div>
            </div>

            {/* Floating fresh groceries card */}
            <div className="absolute -bottom-5 -left-4 hidden items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-low/95 p-2.5 pr-4 shadow-lg backdrop-blur-md sm:flex">
              <img
                src={CONTACT_IMAGES.produceBasket}
                alt="Fresh organic produce basket"
                loading="lazy"
                decoding="async"
                className="h-12 w-12 shrink-0 rounded-lg object-cover"
              />
              <div>
                <p className="font-headline text-label-lg text-deep-forest-green">Freshness Care</p>
                <p className="font-body text-body-sm text-on-surface-variant">Quality checked daily</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
