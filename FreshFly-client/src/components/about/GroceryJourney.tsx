import { JOURNEY_STEPS } from "./data";

/** Grocery journey — numbered farm-to-doorstep steps. Step 04 uses the accent badge. */
export function GroceryJourney() {
  return (
    <section className="py-section">
      <div className="mx-auto max-w-7xl px-gutter-md md:px-gutter-xl">
        <div className="mx-auto mb-gutter-xl max-w-2xl text-center">
          <span className="mb-gutter-sm inline-flex items-center rounded-full bg-primary-container px-3 py-1 font-label text-label-sm uppercase tracking-wider text-on-primary-container">
            OUR GROCERY JOURNEY
          </span>
          <h2 className="font-headline text-headline-md text-balance text-deep-forest-green md:text-display-md">
            From Farm to Your Doorstep
          </h2>
        </div>

        <div className="relative grid grid-cols-1 items-stretch gap-gutter-lg sm:grid-cols-2 lg:grid-cols-4">
          {JOURNEY_STEPS.map((step, i) => (
            <article
              key={step.title}
              className="relative flex flex-col gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-low p-gutter-md shadow-sm"
            >
              <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-surface">
                <img
                  src={step.image}
                  alt={step.alt}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
                <span
                  className={
                    i === 3
                      ? "absolute top-3 left-3 rounded-full bg-accent px-2.5 py-1 font-headline text-label-md tabular-nums text-on-accent"
                      : "absolute top-3 left-3 rounded-full bg-deep-forest-green px-2.5 py-1 font-headline text-label-md text-white tabular-nums"
                  }
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
              </div>
              <h3 className="font-headline text-title-md text-deep-forest-green">{step.title}</h3>
              <p className="font-body text-body-sm text-pretty text-on-surface-variant">{step.copy}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
