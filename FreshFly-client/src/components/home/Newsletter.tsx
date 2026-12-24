"use client";

import { useState, type FormEvent } from "react";

const DEFAULT_MSG = "No spam ever. Unsubscribe anytime with one click.";

/** Newsletter — merged from freshfly-nextjs Newsletter (boxed primary-container card). */
export function Newsletter() {
  const [msg, setMsg] = useState(DEFAULT_MSG);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setMsg("Thanks for subscribing! Fresh weekly offers are on the way.");
    e.currentTarget.reset();
  };

  return (
    <section id="newsletter" className="bg-white py-16">
      <div className="mx-auto max-w-5xl px-4 md:px-8">
        <div className="flex flex-col items-center gap-4 rounded-[24px] border border-line bg-softlime p-6 text-center shadow-sm md:p-8">
          <span className="font-label text-label-sm rounded-full bg-white px-3.5 py-1 text-deep-forest-green">WEEKLY HARVEST NOTES</span>
          <h2 className="font-display text-display-md-mobile md:text-display-md text-balance text-deep-forest-green">Fresh Updates, Straight to Your Inbox.</h2>
          <p className="font-body text-body-md max-w-xl text-pretty text-forest">Get updates about fresh arrivals, exclusive offers, and grocery inspiration.</p>
          <form onSubmit={onSubmit} className="flex w-full max-w-md flex-col items-stretch gap-2 pt-1 sm:flex-row sm:items-center">
            <label htmlFor="newsletterEmail" className="sr-only">Email address</label>
            <input id="newsletterEmail" type="email" required placeholder="Enter your email address" className="font-body text-body-md h-12 flex-1 rounded border border-line bg-white px-4 text-on-surface placeholder:text-on-surface-variant focus:border-brand focus:ring-2 focus:ring-brand/20" />
            <button type="submit" className="font-label text-label-lg h-12 rounded bg-brand px-6 text-white shadow-sm transition-transform duration-state-change ease-state-change hover:bg-deep-forest-green active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest">
              Subscribe
            </button>
          </form>
          <p className="font-body text-body-sm text-balance text-forest" role="status">{msg}</p>
        </div>
      </div>
    </section>
  );
}
