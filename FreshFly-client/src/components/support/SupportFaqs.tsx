"use client";

import { useState } from "react";
import { ChevronDown, SearchX } from "lucide-react";
import { cx } from "../../lib/cx";
import { buttonClasses } from "../../lib/button-classes";
import type { Faq } from "../../lib/support-data";

/** FAQ accordion — Stitch had the first item open by default. */
export function SupportFaqs({
  faqs,
  totalCount,
  onClearFilters,
}: {
  faqs: Faq[];
  totalCount: number;
  onClearFilters: () => void;
}) {
  const [openId, setOpenId] = useState<string | null>(faqs[0]?.id ?? null);

  return (
    <section id="support-faqs" aria-label="Frequently Asked Questions" className="scroll-mt-28">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-headline text-headline-md text-forest">Frequently Asked Questions</h2>
          <p className="mt-1 text-muted">Showing common answers across orders, payments, shopping, and account.</p>
        </div>
        {faqs.length !== totalCount && (
          <button type="button" onClick={onClearFilters}
            className="text-sm font-semibold text-brand hover:underline focus-visible:outline-2 focus-visible:outline-forest">
            Show all questions
          </button>
        )}
      </div>

      {faqs.length === 0 ? (
        <div className="mt-4 flex flex-col items-center gap-3 rounded-lg border border-line bg-white px-6 py-10 text-center shadow-sm">
          <SearchX className="size-8 text-muted" aria-hidden="true" />
          <p className="font-medium text-forest">No answers match your search</p>
          <p className="max-w-sm text-sm text-muted">Try different keywords, or submit a support request below and our team will follow up.</p>
          <button type="button" onClick={onClearFilters} className={buttonClasses("primary", "sm")}>
            Show all questions
          </button>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-line rounded-lg border border-line bg-white shadow-sm">
          {faqs.map((faq) => {
            const open = openId === faq.id;
            return (
              <li key={faq.id}>
                <h3>
                  <button type="button" aria-expanded={open} aria-controls={`faq-panel-${faq.id}`} id={`faq-button-${faq.id}`}
                    onClick={() => setOpenId(open ? null : faq.id)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left focus-visible:outline-2 focus-visible:outline-forest">
                    <span>
                      <span className="block text-xs font-semibold tracking-wide text-brand uppercase">{faq.category}</span>
                      <span className="mt-0.5 block font-medium text-ink">{faq.question}</span>
                    </span>
                    <ChevronDown className={cx("size-5 shrink-0 text-muted transition-transform", open && "rotate-180")} aria-hidden="true" />
                  </button>
                </h3>
                <div id={`faq-panel-${faq.id}`} role="region" aria-labelledby={`faq-button-${faq.id}`} hidden={!open}>
                  <p className="px-5 pb-5 text-sm leading-relaxed text-muted">{faq.answer}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
