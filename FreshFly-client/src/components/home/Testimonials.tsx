import { Container } from "../ui/Container";
import { Icon } from "../ui/Icon";
import { TESTIMONIALS } from "./data";

/** Testimonials — merged from freshfly-nextjs Testimonials (material star icons). */
export function Testimonials() {
  return (
    <section className="border-y border-line bg-white py-16">
      <Container>
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg mb-1 text-deep-forest-green">Loved by FreshFly Shoppers</h2>
          <p className="font-body text-body-md text-on-surface-variant">Real stories from households who shop fresh every week.</p>
        </div>
        <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <article key={t.name} className="hover:-translate-y-1 flex h-full flex-col justify-between gap-4 rounded-lg border border-line bg-cream p-6 transition-transform duration-card-lift ease-card-lift">
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-1 text-accent" aria-label="Rated 5 out of 5 stars">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <Icon key={i} name="star" className="text-title-md" style={{ fontVariationSettings: "'FILL' 1" }} />
                  ))}
                </div>
                <p className="font-body text-body-md text-pretty text-on-surface">&ldquo;{t.quote}&rdquo;</p>
              </div>
              <div className="flex items-center gap-2 border-t border-line pt-2">
                <img src={t.avatar} alt={t.name} loading="lazy" decoding="async" className="size-10 rounded-full object-cover" />
                <div>
                  <p className="font-title text-title-md text-deep-forest-green">{t.name}</p>
                  <p className="font-body text-body-sm text-on-surface-variant">{t.role}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </Container>
    </section>
  );
}
