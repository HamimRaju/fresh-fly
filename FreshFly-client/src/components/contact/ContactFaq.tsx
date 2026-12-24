"use client";

import { useState } from "react";
import { Icon } from "../ui/Icon";
import { FAQS } from "./data";

/** FAQ accordion — first item open by default, one open at a time. */
export function ContactFaq() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="py-section">
      <div className="mx-auto max-w-3xl px-gutter-md md:px-gutter-xl">
        <div className="mb-gutter-xl text-center">
          <span className="mb-gutter-sm inline-flex items-center rounded-full bg-primary-container px-3 py-1 font-label text-label-sm uppercase tracking-wider text-on-primary-container">
            HELP CENTER
          </span>
          <h2 className="font-headline text-headline-lg-mobile text-balance text-deep-forest-green md:text-display-md">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          {FAQS.map((faq, i) => {
            const open = openIndex === i;
            return (
              <div
                key={faq.q}
                className="overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low shadow-sm"
              >
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenIndex(open ? null : i)}
                  className="flex w-full items-center justify-between gap-gutter-md px-gutter-md py-gutter-md text-left transition-colors hover:bg-surface/60"
                >
                  <span className="font-headline text-title-md text-deep-forest-green">{faq.q}</span>
                  <span
                    className={
                      open
                        ? "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-container text-primary"
                        : "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-outline-variant bg-surface text-deep-forest-green"
                    }
                  >
                    <Icon name={open ? "remove" : "add"} className="text-title-md" />
                  </span>
                </button>
                <div className="px-gutter-md pt-0 pb-gutter-md" hidden={!open}>
                  <p className="font-body text-body-md leading-relaxed text-pretty text-on-surface-variant">{faq.a}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
