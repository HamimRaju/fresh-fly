"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useReducedMotion } from "motion/react";
import { ArrowUpRight, ChevronRight, Clock, MapPin } from "lucide-react";
import { HERO_SLIDES, KEN_BURNS } from "./data";
import { cx } from "../../lib/cx";

/** Editorial hero — Ken Burns crossfade slider (source sections: hero-bg-slide / hero-text-slide / hero-dot). */
const AREAS = ["Badda, Dhaka", "Gulshan 2, Dhaka", "Banani, Dhaka", "Dhanmondi, Dhaka"];

export function Hero() {
  const reduceMotion = useReducedMotion() ?? false;
  const [areaIdx, setAreaIdx] = useState(0);
  const [slide, setSlide] = useState(0);
  const [heroCycle, setHeroCycle] = useState(0);

  const goToSlide = (i: number) => {
    setSlide(i);
    setHeroCycle((c) => c + 1);
  };
  const nextHero = () => goToSlide((slide + 1) % HERO_SLIDES.length);

  useEffect(() => {
    if (reduceMotion) return;
    const t = setInterval(() => {
      setSlide((s) => (s + 1) % HERO_SLIDES.length);
      setHeroCycle((c) => c + 1);
    }, 8500);
    return () => clearInterval(t);
  }, [reduceMotion]);

  return (
    <section className="relative flex min-h-[839px] items-center overflow-hidden bg-deep-forest-green text-editorial-ivory">
      <div className="absolute inset-0 z-0" aria-hidden="true">
        {HERO_SLIDES.map((s, i) => (
          <div
            key={s.image}
            className={cx(
              "absolute inset-0 overflow-hidden transition-opacity duration-1000 ease-out",
              i === slide ? "opacity-100" : "opacity-0",
            )}
          >
            <img
              key={i === slide ? `kb-${heroCycle}` : "kb-idle"}
              src={s.image}
              alt=""
              aria-hidden="true"
              className={cx("size-full object-cover", i === slide && KEN_BURNS[i])}
            />
          </div>
        ))}
      </div>
      <div className="hero-scrim pointer-events-none absolute inset-0 z-10" aria-hidden="true" />

      <div className="font-editorial-sans relative z-20 mx-auto w-full max-w-7xl px-4 py-16 md:px-8">
        <div className="flex max-w-xl flex-col items-start gap-6">
          <div className="animate-float-badge flex items-center gap-2">
            <span className="h-px w-8 bg-surface/60" aria-hidden="true" />
            <span className="font-label text-label-sm tracking-wider text-editorial-ivory-muted uppercase">
              Same-day delivery · 7 am to 11 pm
            </span>
          </div>

          <div className="grid w-full grid-cols-1" aria-live={reduceMotion ? undefined : "polite"}>
            {HERO_SLIDES.map((s, i) => (
              <div
                key={s.label}
                aria-hidden={i !== slide}
                className={cx(
                  "col-start-1 row-start-1 transition-opacity duration-700 ease-out",
                  i === slide ? "z-10 opacity-100" : "pointer-events-none z-0 opacity-0",
                )}
              >
                <h1
                  key={i === slide ? `enter-${heroCycle}` : "idle"}
                  className={cx("hero-display-title text-editorial-ivory", i === slide && "animate-hero-enter")}
                >
                  <span className="block">{s.line1}</span>
                  <span className="text-editorial-sage block italic">{s.line2}</span>
                </h1>
              </div>
            ))}
          </div>

          <p className="font-body text-body-lg leading-relaxed text-pretty text-editorial-ivory-muted">
            Fresh vegetables, pantry staples, and daily essentials delivered in under 45 minutes. Free delivery on orders over ৳1,000.
          </p>

          <div className="inline-flex items-center gap-2 border-b border-white/25 pb-2 text-editorial-ivory">
            <MapPin className="size-4 text-editorial-sage" aria-hidden="true" />
            <span className="font-body text-body-sm">
              Delivering to <strong className="font-semibold text-editorial-ivory">{AREAS[areaIdx]}</strong>
            </span>
            <span className="text-editorial-ivory-muted" aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setAreaIdx((a) => (a + 1) % AREAS.length)}
              aria-label="Change delivery area"
              className="font-label text-label-sm text-editorial-sage underline underline-offset-4 transition-colors duration-state-change hover:text-editorial-ivory focus-visible:outline-2 focus-visible:outline-softlime"
            >
              Change
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-1">
            <Link
              href="/shop"
              className="bg-editorial-sage font-label text-label-lg inline-flex items-center justify-center gap-2 rounded-sm px-6 py-3 font-semibold shadow-sm transition-transform duration-state-change ease-state-change active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-softlime"
            >
              Start Shopping
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/shop?sale=1"
              className="font-label text-label-lg text-editorial-ivory underline underline-offset-4 transition-colors duration-state-change hover:text-editorial-sage focus-visible:outline-2 focus-visible:outline-softlime"
            >
              Browse today&rsquo;s deals
            </Link>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-4 pt-4">
            <span className="font-label text-label-sm text-editorial-ivory tabular-nums">0{slide + 1} / 0{HERO_SLIDES.length}</span>
            <div className="flex items-center gap-1" role="tablist" aria-label="Hero slides">
              {HERO_SLIDES.map((s, i) => (
                <button
                  key={s.label}
                  type="button"
                  role="tab"
                  aria-selected={i === slide}
                  aria-label={`Go to hero slide ${i + 1}: ${s.label}`}
                  onClick={() => goToSlide(i)}
                  className={cx(
                    "h-0.5 rounded-full transition-colors duration-state-change focus-visible:outline-2 focus-visible:outline-softlime",
                    i === slide ? "w-8 bg-editorial-sage" : "w-4 bg-white/40 hover:bg-white/75",
                  )}
                />
              ))}
            </div>
            <span className="font-body text-body-sm text-editorial-ivory-muted">{HERO_SLIDES[slide].label}</span>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={nextHero}
        aria-label="Next hero slide"
        className="absolute top-1/2 right-4 z-30 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-deep-forest-green/45 text-editorial-ivory backdrop-blur transition-transform duration-state-change ease-state-change hover:bg-deep-forest-green/70 active:scale-95 focus-visible:outline-2 focus-visible:outline-softlime sm:flex md:right-8"
      >
        <ChevronRight className="size-5" aria-hidden="true" />
      </button>

      <div className="absolute right-6 bottom-6 z-30 hidden items-center gap-1 rounded bg-deep-forest-green/85 px-2.5 py-1 text-editorial-ivory sm:flex md:right-10 md:bottom-8">
        <Clock className="size-4 text-editorial-sage" aria-hidden="true" />
        <span className="font-label text-label-sm tracking-wide">45 min avg.</span>
      </div>
    </section>
  );
}
