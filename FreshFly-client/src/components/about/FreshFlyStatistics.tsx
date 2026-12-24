import { STATS } from "./data";

/** FreshFly at a glance — statistics band on deep forest green. */
export function FreshFlyStatistics() {
  return (
    <section id="freshfly-stats" className="bg-deep-forest-green py-section text-white">
      <div className="mx-auto max-w-7xl px-gutter-md md:px-gutter-xl">
        <div className="mx-auto mb-gutter-xl max-w-2xl text-center">
          <span className="font-label text-label-sm uppercase tracking-wider text-fresh-green">
            FRESHFLY AT A GLANCE
          </span>
          <h2 className="mt-1 font-headline text-headline-lg-mobile text-white md:text-display-md">
            FreshFly at a Glance
          </h2>
        </div>

        <div className="grid grid-cols-2 items-stretch gap-gutter-md md:gap-gutter-lg lg:grid-cols-4">
          {STATS.map(({ value, label }) => (
            <div
              key={label}
              className="flex flex-col items-center gap-1 rounded-xl border border-white/15 bg-white/10 p-gutter-lg text-center"
            >
              <span className="font-display text-display-md-mobile text-fresh-green tabular-nums md:text-display-lg">
                {value}
              </span>
              <p className="font-title text-title-md text-white">{label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
