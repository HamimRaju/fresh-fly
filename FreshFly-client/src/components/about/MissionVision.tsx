import { Icon } from "../ui/Icon";

/** Mission & vision — twin brand cards. */
export function MissionVision() {
  return (
    <section className="pb-section">
      <div className="mx-auto grid grid-cols-1 items-stretch gap-gutter-lg px-gutter-md md:grid-cols-2 md:px-gutter-xl">
        {/* Our mission card */}
        <article className="flex flex-col justify-between gap-gutter-lg rounded-2xl bg-primary p-gutter-xl text-on-primary shadow-md">
          <div className="flex items-center justify-between">
            <span className="rounded-full bg-primary-container px-3 py-1 font-label text-label-sm uppercase tracking-wider text-on-primary-container">
              OUR MISSION
            </span>
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15 text-white">
              <Icon name="flag" className="text-headline-sm" />
            </span>
          </div>
          <div>
            <h2 className="mb-2 font-headline text-headline-lg-mobile text-white md:text-headline-md">Our Mission</h2>
            <p className="font-body text-body-lg text-pretty text-white/90">
              To make fresh, quality groceries accessible through a convenient and reliable online shopping
              experience.
            </p>
          </div>
        </article>

        {/* Our vision card */}
        <article className="flex flex-col justify-between gap-gutter-lg rounded-2xl bg-deep-forest-green p-gutter-xl text-white shadow-md">
          <div className="flex items-center justify-between">
            <span className="rounded-full bg-fresh-green px-3 py-1 font-label text-label-sm uppercase tracking-wider text-deep-forest-green">
              OUR VISION
            </span>
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 text-fresh-green">
              <Icon name="visibility" className="text-headline-sm" />
            </span>
          </div>
          <div>
            <h2 className="mb-2 font-headline text-headline-lg-mobile text-white md:text-headline-md">Our Vision</h2>
            <p className="font-body text-body-lg text-pretty text-white/90">
              To build a trusted grocery marketplace that brings customers, local stores, and fresh products closer
              together.
            </p>
          </div>
        </article>
      </div>
    </section>
  );
}
