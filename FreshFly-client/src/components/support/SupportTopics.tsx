"use client";

import { ArrowRight } from "lucide-react";
import { SUPPORT_TOPICS, type SupportCategory } from "../../lib/support-data";

/** Topic cards — clicking one filters the FAQ list (and pre-selects the form category). */
export function SupportTopics({ onSelect }: { onSelect: (category: SupportCategory, question?: string) => void }) {
  return (
    <section aria-label="Browse by topic">
      <h2 className="font-headline text-headline-md text-forest">Browse by Topic</h2>
      <p className="mt-1 text-muted">Select a category to jump to relevant answers.</p>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {SUPPORT_TOPICS.map((t) => (
          <li key={t.category} className="flex flex-col gap-2 rounded-lg border border-line bg-white p-5 shadow-sm">
            <h3 className="font-headline text-headline-sm text-forest">{t.category}</h3>
            <p className="text-sm text-muted">{t.blurb}</p>
            <button type="button" onClick={() => onSelect(t.category, t.question)}
              className="mt-auto inline-flex items-center gap-1 self-start pt-2 text-left text-sm font-semibold text-brand hover:text-forest hover:underline focus-visible:outline-2 focus-visible:outline-forest">
              {t.question} <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
