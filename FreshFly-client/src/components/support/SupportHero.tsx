"use client";

import type { FormEvent } from "react";
import { ArrowRight, CreditCard, LifeBuoy, Search, Truck, UserRound } from "lucide-react";
import { POPULAR_SEARCHES, type SupportCategory } from "../../lib/support-data";

const QUICK_ACTIONS: {
  title: string;
  blurb: string;
  cta: string;
  category: SupportCategory;
  icon: typeof Truck;
}[] = [
  {
    title: "Order Support", blurb: "Help with delayed, missing, damaged, or incorrect orders.",
    cta: "Get Order Help", category: "Orders & Delivery", icon: Truck,
  },
  {
    title: "Payment & Refunds", blurb: "Help with payment failures, refunds, and transaction questions.",
    cta: "Payment Support", category: "Payments & Refunds", icon: CreditCard,
  },
  {
    title: "Account & Profile", blurb: "Help with login, profile information, password, and account settings.",
    cta: "Account Help", category: "Account & Security", icon: UserRound,
  },
];

/** Help & Support hero: search (filters FAQs below) + popular chips + quick-action cards. */
export function SupportHero({
  query,
  onQueryChange,
  onSelectCategory,
}: {
  query: string;
  onQueryChange: (value: string) => void;
  onSelectCategory: (category: SupportCategory) => void;
}) {
  function onSubmit(e: FormEvent) {
    e.preventDefault();
    document.getElementById("support-faqs")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-xl bg-forest px-6 py-8 text-white sm:px-8">
        <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide uppercase">
          <LifeBuoy className="size-3.5" aria-hidden="true" /> Help &amp; Support
        </p>
        <h1 className="mt-3 font-headline text-headline-lg-mobile md:text-headline-lg">How can we help?</h1>
        <p className="mt-1 max-w-xl text-white/80">
          Find answers, get help with an order, or contact our support team.
        </p>
        <form onSubmit={onSubmit} role="search" className="relative mt-5 max-w-xl">
          <label htmlFor="support-search-input" className="sr-only">Search help articles, orders, and payment topics</label>
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            id="support-search-input"
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search help articles, orders, and payment topics"
            className="h-12 w-full rounded-md border border-line bg-white pr-4 pl-11 text-body-md text-ink placeholder:text-muted focus:border-brand focus:outline-2 focus:outline-brand/40"
          />
        </form>
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-white/70">
          Popular searches:
          {POPULAR_SEARCHES.map((s) => (
            <button key={s.label} type="button" onClick={() => onQueryChange(s.query)}
              className="rounded border border-white/25 bg-white/10 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white">
              {s.label}
            </button>
          ))}
        </p>
      </section>

      <section aria-label="Quick support actions" className="grid gap-4 md:grid-cols-3">
        {QUICK_ACTIONS.map(({ title, blurb, cta, category, icon: Icon }) => (
          <article key={title} className="flex flex-col gap-3 rounded-lg border border-line bg-white p-5 shadow-sm">
            <span className="flex size-11 items-center justify-center rounded-md bg-softlime text-brand">
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-headline text-headline-sm text-forest">{title}</h2>
              <p className="mt-1 text-sm text-muted">{blurb}</p>
            </div>
            <button type="button" onClick={() => onSelectCategory(category)}
              className="mt-auto inline-flex h-9 items-center gap-1.5 self-start rounded bg-brand px-3.5 text-sm font-semibold text-white transition-colors hover:bg-forest focus-visible:outline-2 focus-visible:outline-forest">
              {cta} <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          </article>
        ))}
      </section>
    </div>
  );
}
