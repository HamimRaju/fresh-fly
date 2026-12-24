import { Icon } from "../ui/Icon";

/** Find FreshFly — illustrated Dhaka service-area map with hub pin. */
export function LocationSection() {
  return (
    <section id="find-freshfly" className="border-y border-outline-variant bg-surface-container-low py-section">
      <div className="mx-auto max-w-7xl px-gutter-md md:px-gutter-xl">
        <div className="mb-gutter-xl flex flex-col justify-between gap-gutter-md md:flex-row md:items-end">
          <div>
            <span className="font-label text-label-sm uppercase tracking-wider text-primary">SERVICE AREA</span>
            <h2 className="mt-1 font-headline text-headline-lg-mobile text-deep-forest-green md:text-display-md">
              Find FreshFly
            </h2>
          </div>
          <p className="max-w-md font-body text-body-md text-pretty text-on-surface-variant">
            Visualizing our local grocery marketplace hub in Dhaka, Bangladesh.
          </p>
        </div>

        <div className="relative flex min-h-80 items-end overflow-hidden rounded-2xl border border-outline-variant bg-surface p-gutter-md shadow-md md:min-h-96 md:p-gutter-xl">
          {/* Subtle architectural map illustration */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 440"
            preserveAspectRatio="xMidYMid slice"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <rect width="1200" height="440" fill="#F8F7EF" />
            {/* Soft green park & neighborhood zones */}
            <path d="M 80 60 Q 260 20 340 140 T 210 290 Q 90 270 80 60 Z" fill="#DDF0C8" opacity="0.65" />
            <path d="M 820 40 Q 1020 10 1120 130 T 980 340 Q 840 280 820 40 Z" fill="#E9EFE6" opacity="0.85" />
            {/* Subtle river / greenbelt curve */}
            <path
              d="M -40 360 C 260 270, 540 410, 880 280 C 1030 225, 1140 245, 1240 210"
              fill="none"
              stroke="#8CCB75"
              strokeWidth="18"
              strokeLinecap="round"
              opacity="0.28"
            />
            {/* Stylized road network */}
            <g stroke="#DBE5DC" strokeWidth="3" fill="none">
              <path d="M 0 120 L 1200 160" />
              <path d="M 0 250 L 1200 210" />
              <path d="M 220 0 L 280 440" />
              <path d="M 560 0 L 520 440" />
              <path d="M 780 0 L 840 440" />
              <path d="M 1020 0 L 960 440" />
            </g>
            {/* Concentric delivery radius rings around Dhaka pin */}
            <circle
              cx="640"
              cy="200"
              r="145"
              fill="#DDF0C8"
              opacity="0.35"
              stroke="#8CCB75"
              strokeWidth="1.5"
              strokeDasharray="6 6"
            />
            <circle cx="640" cy="200" r="78" fill="#8CCB75" opacity="0.2" />
          </svg>

          {/* Center location pin */}
          <div className="pointer-events-none absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
            <span className="mb-2 rounded-full bg-deep-forest-green px-3 py-1 font-label text-label-sm text-white shadow-md">
              FreshFly Hub
            </span>
            <span className="flex h-12 w-12 items-center justify-center rounded-full border-4 border-surface-container-low bg-primary text-on-primary shadow-xl">
              <Icon name="location_on" className="text-headline-md" style={{ fontVariationSettings: "'FILL' 1" }} />
            </span>
          </div>

          {/* Floating map info card */}
          <div className="relative z-10 flex w-full max-w-sm items-start gap-gutter-sm rounded-2xl border border-outline-variant bg-surface-container-low/95 p-gutter-md shadow-lg backdrop-blur-md">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-container text-primary">
              <Icon name="pin_drop" className="text-title-md" />
            </span>
            <div>
              <p className="font-label text-label-sm uppercase tracking-wider text-primary">LOCATION</p>
              <h3 className="font-headline text-title-md text-deep-forest-green">Dhaka, Bangladesh</h3>
              <p className="mt-1 font-body text-body-sm text-pretty text-on-surface-variant">
                Placeholder service hub connecting local grocery stores and customers.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
