import { Icon } from "../ui/Icon";
import { ABOUT_IMAGES, BENTO_FEATURES } from "./data";

/** Why customers choose FreshFly — asymmetrical bento grid. */
export function WhyChooseFreshFly() {
  const tiles = [
    BENTO_FEATURES.prices,
    BENTO_FEATURES.delivery,
    BENTO_FEATURES.ordering,
  ] as const;

  return (
    <section className="py-section">
      <div className="mx-auto max-w-7xl px-gutter-md md:px-gutter-xl">
        <div className="mb-gutter-xl max-w-2xl">
          <span className="font-label text-label-sm uppercase tracking-wider text-primary">
            WHY CUSTOMERS CHOOSE FRESHFLY
          </span>
          <h2 className="mt-1 font-headline text-headline-lg-mobile text-balance text-deep-forest-green md:text-display-md">
            Designed Around Everyday Convenience
          </h2>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-gutter-lg md:grid-cols-12">
          {/* Feature 1 — wide 7-col card with inline image */}
          <article className="grid grid-cols-1 items-center gap-gutter-md rounded-2xl border border-outline-variant bg-surface-container-low p-gutter-lg shadow-sm sm:grid-cols-12 md:col-span-7">
            <div className="flex flex-col gap-2 sm:col-span-7">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-container text-primary">
                <Icon name="devices" className="text-title-md" />
              </span>
              <h3 className="font-headline text-headline-sm text-deep-forest-green">Convenient Online Shopping</h3>
              <p className="font-body text-body-md text-pretty text-on-surface-variant">
                Shop fresh groceries from your phone or desktop anytime without waiting in store lines.
              </p>
            </div>
            <div className="aspect-square overflow-hidden rounded-xl bg-surface sm:col-span-5">
              <img
                src={ABOUT_IMAGES.bentoBasket}
                alt="Fresh groceries in a basket"
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            </div>
          </article>

          {/* Feature 2 — soft lime card */}
          <article className="flex flex-col justify-between gap-gutter-md rounded-2xl border border-outline-variant bg-primary-container p-gutter-lg text-on-primary-container shadow-sm md:col-span-5">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface-container-low text-primary">
              <Icon name="spa" className="text-title-md" />
            </span>
            <div>
              <h3 className="mb-1.5 font-headline text-headline-sm text-deep-forest-green">
                {BENTO_FEATURES.selection.title}
              </h3>
              <p className="font-body text-body-md text-pretty text-on-primary-container/90">
                {BENTO_FEATURES.selection.copy}
              </p>
            </div>
          </article>

          {/* Features 3–5 — three 4-col cards */}
          {tiles.map(({ icon, title, copy }) => (
            <article
              key={title}
              className="flex flex-col gap-3 rounded-2xl border border-outline-variant bg-surface-container-low p-gutter-lg shadow-sm md:col-span-4"
            >
              <span
                className={
                  icon === "sell"
                    ? "flex h-11 w-11 items-center justify-center rounded-xl bg-accent/20 text-deep-forest-green"
                    : "flex h-11 w-11 items-center justify-center rounded-xl bg-primary-container text-primary"
                }
              >
                <Icon name={icon} className="text-title-md" />
              </span>
              <h3 className="font-headline text-title-md text-deep-forest-green">{title}</h3>
              <p className="font-body text-body-sm text-pretty text-on-surface-variant">{copy}</p>
            </article>
          ))}

          {/* Feature 6 — 12-col horizontal strip */}
          <article className="flex flex-col items-start justify-between gap-gutter-md rounded-2xl border border-outline-variant bg-surface-container-low p-gutter-lg shadow-sm sm:flex-row sm:items-center md:col-span-12">
            <div className="flex items-center gap-gutter-md">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-container text-primary">
                <Icon name="credit_card" className="text-headline-sm" />
              </span>
              <div>
                <h3 className="font-headline text-headline-sm text-deep-forest-green">Convenient Payment Options</h3>
                <p className="font-body text-body-md text-on-surface-variant">
                  Pay smoothly with cards, mobile wallets, or cash on delivery at your doorstep.
                </p>
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-outline-variant bg-surface px-3.5 py-1.5 font-label text-label-md text-deep-forest-green">
              <Icon name="lock" className="text-title-md text-primary" />
              <span>Encrypted Checkout</span>
            </span>
          </article>
        </div>
      </div>
    </section>
  );
}
