import { Icon } from "../ui/Icon";
import { ABOUT_IMAGES } from "./data";

/** Our story — photo card with overlay caption + editorial copy and highlight rows. */
export function OurStory() {
  const highlights = [
    { icon: "shopping_bag", text: "Convenience in everyday shopping." },
    { icon: "nutrition", text: "Better access to fresh groceries." },
    { icon: "local_shipping", text: "A reliable shopping and delivery experience." },
  ];

  return (
    <section id="our-story" className="py-section">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-gutter-xl px-gutter-md lg:grid-cols-12 md:px-gutter-xl">
        {/* Left photograph */}
        <div className="lg:col-span-6">
          <div className="group relative aspect-[4/3] overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low shadow-lg">
            <img
              src={ABOUT_IMAGES.farmerGreens}
              alt="Farmer harvesting fresh green vegetables in a sunlit agricultural field"
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute right-4 bottom-4 left-4 flex items-center justify-between gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-low/95 p-4 shadow-sm backdrop-blur-sm">
              <div>
                <p className="font-label text-label-sm uppercase tracking-wider text-primary">OUR STORY</p>
                <p className="font-headline text-title-md text-balance text-deep-forest-green">
                  Rooted in Freshness &amp; Local Care
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-container text-primary">
                <Icon name="eco" className="text-title-md" />
              </span>
            </div>
          </div>
        </div>

        {/* Right editorial story */}
        <div className="flex flex-col gap-gutter-md lg:col-span-6">
          <span className="font-label text-label-sm uppercase tracking-wider text-primary">OUR STORY</span>
          <h2 className="font-headline text-headline-lg-mobile text-balance text-deep-forest-green md:text-display-md">
            A Better Way to Shop for Everyday Essentials
          </h2>
          <p className="font-body text-body-md leading-relaxed text-pretty text-on-surface-variant">
            FreshFly was created to make grocery shopping more convenient and accessible. By connecting customers
            with grocery stores and fresh products, we aim to simplify the way people shop for their daily needs.
          </p>

          <div className="flex flex-col gap-gutter-sm pt-2">
            {highlights.map(({ icon, text }) => (
              <div
                key={icon}
                className="flex items-center gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-low p-gutter-md shadow-sm"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-container text-primary">
                  <Icon name={icon} className="text-title-md" />
                </span>
                <p className="font-title text-title-md text-deep-forest-green">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
