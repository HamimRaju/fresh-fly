import { Icon } from "../ui/Icon";
import { CORE_VALUES } from "./data";

/** Core values — four-card grid on a raised band. */
export function CoreValues() {
  return (
    <section className="border-y border-outline-variant bg-surface-container-low py-section">
      <div className="mx-auto max-w-7xl px-gutter-md md:px-gutter-xl">
        <div className="mx-auto mb-gutter-xl max-w-2xl text-center">
          <span className="font-label text-label-sm uppercase tracking-wider text-primary">OUR CORE VALUES</span>
          <h2 className="mt-1 font-headline text-headline-lg-mobile text-deep-forest-green md:text-display-md">
            What We Believe In
          </h2>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-gutter-lg sm:grid-cols-2 lg:grid-cols-4">
          {CORE_VALUES.map(({ icon, title, copy }) => (
            <article
              key={title}
              className="flex h-full flex-col gap-gutter-md rounded-xl border border-outline-variant bg-surface p-gutter-lg shadow-sm"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-container text-primary">
                <Icon name={icon} className="text-headline-sm" />
              </span>
              <div>
                <h3 className="mb-1.5 font-headline text-title-md text-deep-forest-green">{title}</h3>
                <p className="font-body text-body-sm text-pretty text-on-surface-variant">{copy}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
