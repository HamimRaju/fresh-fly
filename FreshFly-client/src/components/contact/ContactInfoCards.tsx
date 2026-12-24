import { Icon } from "../ui/Icon";
import { CONTACT_CHANNELS } from "./data";

/** Get in touch — three direct-channel cards (support, partnerships, location). */
export function ContactInfoCards() {
  return (
    <section className="py-section">
      <div className="mx-auto max-w-7xl px-gutter-md md:px-gutter-xl">
        <div className="mx-auto mb-gutter-xl max-w-2xl text-center">
          <span className="mb-gutter-sm inline-flex items-center rounded-full bg-primary-container px-3 py-1 font-label text-label-sm uppercase tracking-wider text-on-primary-container">
            DIRECT CHANNELS
          </span>
          <h2 className="font-headline text-headline-lg-mobile text-balance text-deep-forest-green md:text-display-md">
            Get in Touch
          </h2>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-gutter-lg md:grid-cols-3">
          {/* Customer support */}
          <article className="flex h-full flex-col justify-between gap-gutter-md rounded-2xl border border-outline-variant bg-surface-container-low p-gutter-lg shadow-sm">
            <div className="flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-container text-primary">
                  <Icon name={CONTACT_CHANNELS.support.icon} className="text-headline-md" />
                </span>
                <span className="rounded-full border border-outline-variant bg-surface px-2.5 py-1 font-label text-label-sm uppercase tracking-wider text-primary">
                  {CONTACT_CHANNELS.support.tag}
                </span>
              </div>
              <h3 className="pt-1 font-headline text-headline-md text-deep-forest-green">
                {CONTACT_CHANNELS.support.title}
              </h3>
              <p className="font-body text-body-sm text-pretty text-on-surface-variant">
                {CONTACT_CHANNELS.support.copy}
              </p>
            </div>
            <div className="border-t border-outline-variant pt-gutter-sm">
              <a
                href="mailto:support@freshfly.com"
                className="inline-flex items-center gap-2 font-headline text-title-md text-primary transition-colors hover:text-deep-forest-green"
              >
                <span>support@freshfly.com</span>
                <Icon name="arrow_outward" className="text-title-md" />
              </a>
            </div>
          </article>

          {/* Business partnerships */}
          <article className="flex h-full flex-col justify-between gap-gutter-md rounded-2xl border border-outline-variant bg-surface-container-low p-gutter-lg shadow-sm">
            <div className="flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-container text-primary">
                  <Icon name={CONTACT_CHANNELS.partners.icon} className="text-headline-md" />
                </span>
                <span className="rounded-full border border-outline-variant bg-surface px-2.5 py-1 font-label text-label-sm uppercase tracking-wider text-primary">
                  {CONTACT_CHANNELS.partners.tag}
                </span>
              </div>
              <h3 className="pt-1 font-headline text-headline-md text-deep-forest-green">
                {CONTACT_CHANNELS.partners.title}
              </h3>
              <p className="font-body text-body-sm text-pretty text-on-surface-variant">
                {CONTACT_CHANNELS.partners.copy}
              </p>
            </div>
            <div className="border-t border-outline-variant pt-gutter-sm">
              <a
                href="mailto:business@freshfly.com"
                className="inline-flex items-center gap-2 font-headline text-title-md text-primary transition-colors hover:text-deep-forest-green"
              >
                <span>business@freshfly.com</span>
                <Icon name="arrow_outward" className="text-title-md" />
              </a>
            </div>
          </article>

          {/* Office location */}
          <article className="flex h-full flex-col justify-between gap-gutter-md rounded-2xl border border-outline-variant bg-surface-container-low p-gutter-lg shadow-sm">
            <div className="flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-container text-primary">
                  <Icon name={CONTACT_CHANNELS.location.icon} className="text-headline-md" />
                </span>
                <span className="rounded-full border border-outline-variant bg-surface px-2.5 py-1 font-label text-label-sm uppercase tracking-wider text-primary">
                  {CONTACT_CHANNELS.location.tag}
                </span>
              </div>
              <h3 className="pt-1 font-headline text-headline-md text-deep-forest-green">
                {CONTACT_CHANNELS.location.title}
              </h3>
              <p className="font-body text-body-sm text-pretty text-on-surface-variant">
                {CONTACT_CHANNELS.location.copy}
              </p>
            </div>
            <div className="border-t border-outline-variant pt-gutter-sm">
              <a
                href="#find-freshfly"
                className="inline-flex items-center gap-2 font-headline text-title-md text-deep-forest-green transition-colors hover:text-primary"
              >
                <span>Dhaka, Bangladesh</span>
                <Icon name="south" className="text-title-md text-primary" />
              </a>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
