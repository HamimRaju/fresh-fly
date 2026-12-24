"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { Container } from "../ui/Container";
import { STEPS } from "./data";
import { cx } from "../../lib/cx";

/** Merged from freshfly-nextjs/components/HowItWorks.tsx (desktop curved stage + mobile vertical). */
const STEPS_ALT = [
  "Bangladeshi farmer harvesting fresh green vegetables in a lush agricultural field",
  "Clean modern grocery delivery truck loaded with fresh vegetable crates at a distribution center",
  "Customer browsing fresh grocery products and placing an order on a laptop and smartphone at home",
  "Friendly grocery delivery person in green uniform handing a paper bag of fresh vegetables to a smiling customer",
];
const PATH = "M 152 464 C 280 464, 320 348, 452 348 C 580 348, 600 288, 732 288 C 864 288, 892 136, 1012 136";
const ARROWS = [
  "translate(300.5, 406) rotate(-34.3)",
  "translate(590.5, 318) rotate(-21.8)",
  "translate(876.5, 212) rotate(-44.6)",
];

const circle = "size-full overflow-hidden rounded-full border-4 border-softlime bg-white shadow-lg";
const badge = "font-headline text-label-lg absolute -bottom-3 left-1/2 flex size-11 -translate-x-1/2 items-center justify-center rounded-full border-4 border-cream bg-deep-forest-green tabular-nums text-white shadow-md";

function LeafSvg({ className, delay, flip = false }: { className: string; delay: string; flip?: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className={cx("animate-float-slow pointer-events-none absolute", className, flip && "-scale-x-100")} style={{ animationDelay: delay }}>
      <path d="M8 40 C8 20, 22 8, 40 8 C40 26, 28 40, 8 40 Z" fill="currentColor" opacity="0.85" />
    </svg>
  );
}

export function Journey() {
  const reduceMotion = useReducedMotion() ?? false;
  const ref = useRef<HTMLElement>(null);
  const [ready, setReady] = useState(false);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    // Reduced motion: globals.css forces the final state; never add the ready gate.
    if (reduceMotion) return;
    const el = ref.current;
    if (!el) return;
    // oxlint-disable-next-line react/set-state-in-effect -- ready gate must apply after mount, before observing (external IO sync)
    setReady(true);
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            setInView(true);
            obs.unobserve(el);
          }
        });
      },
      { threshold: 0.15 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [reduceMotion]);

  const [s1, s2, s3, s4] = STEPS;

  return (
    <section
      id="how-it-works"
      ref={ref}
      className={cx("relative overflow-hidden bg-cream py-16", ready && "journey-animate-ready", inView && "is-in-view")}
    >
      <svg aria-hidden="true" viewBox="0 0 1440 860" preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 z-0 size-full">
        <defs>
          <radialGradient id="satisfactionGlowTop" cx="82%" cy="24%" r="42%">
            <stop offset="0%" stopColor="#F2A65A" stopOpacity="0.16" />
            <stop offset="55%" stopColor="#DDF0C8" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#F8F7EF" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="harvestGlowBottom" cx="16%" cy="78%" r="40%">
            <stop offset="0%" stopColor="#8CCB75" stopOpacity="0.18" />
            <stop offset="60%" stopColor="#DDF0C8" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#F8F7EF" stopOpacity="0" />
          </radialGradient>
          <pattern id="journeyDotGrid" width="24" height="24" patternUnits="userSpaceOnUse">
            <circle cx="4" cy="4" r="1.5" fill="#2E7655" fillOpacity="0.12" />
          </pattern>
        </defs>
        <rect width="1440" height="860" fill="url(#satisfactionGlowTop)" />
        <rect width="1440" height="860" fill="url(#harvestGlowBottom)" />
        <rect x="1080" y="56" width="264" height="168" rx="24" fill="url(#journeyDotGrid)" />
        <rect x="64" y="610" width="216" height="168" rx="24" fill="url(#journeyDotGrid)" />
        <path d="M -80 680 C 220 560, 480 650, 760 510 C 1020 380, 1210 240, 1520 180 L 1520 860 L -80 860 Z" fill="#E9EFE6" fillOpacity="0.55" />
        <path d="M -60 760 C 260 660, 520 740, 840 600 C 1100 485, 1280 390, 1500 350 L 1500 860 L -60 860 Z" fill="#DDF0C8" fillOpacity="0.32" />
        <circle cx="1310" cy="140" r="150" fill="#DDF0C8" fillOpacity="0.42" />
        <circle cx="1310" cy="140" r="196" fill="none" stroke="#8CCB75" strokeOpacity="0.22" strokeWidth="2" strokeDasharray="10 10" />
        <path d="M 1180 88 C 1230 138, 1310 138, 1360 88" fill="none" stroke="#F2A65A" strokeOpacity="0.32" strokeWidth="5" strokeLinecap="round" />
        <path d="M -30 480 C 60 440, 120 510, 90 590 C 20 600, -40 550, -30 480 Z" fill="#8CCB75" fillOpacity="0.16" />
        <path d="M 1340 580 C 1410 530, 1480 570, 1460 650 C 1390 670, 1330 630, 1340 580 Z" fill="#8CCB75" fillOpacity="0.18" />
        <circle cx="72" cy="790" r="92" fill="#DDF0C8" fillOpacity="0.45" />
      </svg>

      <Container className="relative z-10">
        <div className="mx-auto mb-10 flex max-w-2xl flex-col items-center justify-center text-center lg:mb-8">
          <span className="font-label text-label-sm mb-2 inline-flex items-center rounded-full bg-softlime px-3 py-1 tracking-wider text-forest uppercase">Our Simple Process</span>
          <h2 className="font-headline text-headline-lg-mobile md:text-display-md mb-1 text-deep-forest-green">From Farm to Your Doorstep</h2>
          <p className="font-body text-body-md text-pretty text-on-surface-variant">Your everyday groceries travel through a carefully connected journey to reach you fresh, safely, and conveniently.</p>
        </div>

        {/* Desktop curved timeline */}
        <div className="relative mx-auto hidden h-[700px] w-full max-w-[1160px] lg:block" style={{ height: 700 }}>
          <svg viewBox="0 0 1160 700" className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
            <path d={PATH} fill="none" stroke="#DDF0C8" strokeWidth="10" strokeLinecap="round" />
            <path className="journey-path-line" d={PATH} fill="none" stroke="#2E7655" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="8 8" />
            {ARROWS.map((a) => (
              <g key={a} transform={a}>
                <circle cx="0" cy="0" r="14" fill="#FFFFFF" stroke="#DDF0C8" strokeWidth="2.5" />
                <path d="M -5 -4.5 L 5.5 0 L -5 4.5 L -2.5 0 Z" fill="#2E7655" />
              </g>
            ))}
          </svg>

          <article className="journey-step absolute" style={{ left: 24, top: 360, width: 256, transitionDelay: "0ms" }}>
            <div className="relative mx-auto mb-6 size-52">
              <LeafSvg className="-top-3 -left-5 size-10 text-fresh-green" delay="0s" />
              <div className={circle}><img src={s1.image} alt={STEPS_ALT[0]} loading="lazy" decoding="async" className="size-full object-cover" /></div>
              <span className={badge}>01</span>
            </div>
            <div className="px-2 text-center">
              <h3 className="font-headline text-title-md mb-1.5 tracking-wide text-deep-forest-green uppercase">{s1.title}</h3>
              <p className="font-body text-body-sm text-pretty text-on-surface-variant">{s1.description}</p>
            </div>
          </article>

          <article className="journey-step absolute flex flex-col" style={{ left: 320, top: 92, width: 264, transitionDelay: "160ms" }}>
            <div className="mb-5 px-2 text-center">
              <h3 className="font-headline text-title-md mb-1.5 tracking-wide text-deep-forest-green uppercase">{s2.title}</h3>
              <p className="font-body text-body-sm text-pretty text-on-surface-variant">{s2.description}</p>
            </div>
            <div className="relative mx-auto size-52">
              <div className={circle}><img src={s2.image} alt={STEPS_ALT[1]} loading="lazy" decoding="async" className="size-full object-cover" /></div>
              <span className={badge}>02</span>
            </div>
          </article>

          <article className="journey-step absolute" style={{ left: 604, top: 184, width: 256, transitionDelay: "320ms" }}>
            <div className="relative mx-auto mb-6 size-52">
              <LeafSvg className="-top-4 -right-4 size-9 text-brand" delay="1.2s" flip />
              <div className={circle}><img src={s3.image} alt={STEPS_ALT[2]} loading="lazy" decoding="async" className="size-full object-cover" /></div>
              <span className={badge}>03</span>
            </div>
            <div className="px-2 text-center">
              <h3 className="font-headline text-title-md mb-1.5 tracking-wide text-deep-forest-green uppercase">{s3.title}</h3>
              <p className="font-body text-body-sm text-pretty text-on-surface-variant">{s3.description}</p>
            </div>
          </article>

          <article className="journey-step absolute" style={{ left: 884, top: 32, width: 256, transitionDelay: "480ms" }}>
            <div className="relative mx-auto mb-6 size-52">
              <LeafSvg className="-right-5 top-4 size-10 text-fresh-green" delay="0.6s" flip />
              <div className={circle}><img src={s4.image} alt={STEPS_ALT[3]} loading="lazy" decoding="async" className="size-full object-cover" /></div>
              <span className={badge}>04</span>
            </div>
            <div className="px-2 text-center">
              <h3 className="font-headline text-title-md mb-1.5 tracking-wide text-deep-forest-green uppercase">{s4.title}</h3>
              <p className="font-body text-body-sm text-pretty text-on-surface-variant">{s4.description}</p>
            </div>
          </article>
        </div>

        {/* Mobile / tablet vertical timeline */}
        <div className="relative lg:hidden">
          <div aria-hidden="true" className="absolute top-8 bottom-8 left-1/2 w-0.5 -translate-x-1/2 bg-brand/25 md:hidden" />
          <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
            {STEPS.map((s, i) => (
              <article key={s.title} className="journey-step relative flex flex-col items-center text-center" style={{ transitionDelay: `${i * 160}ms` }}>
                <div className="relative z-10 mb-5 size-40 sm:size-44">
                  <div className="size-full overflow-hidden rounded-full border-4 border-softlime bg-white shadow-md">
                    <img src={s.image} alt={STEPS_ALT[i]} loading="lazy" decoding="async" className="size-full object-cover" />
                  </div>
                  <span className="font-headline text-label-md absolute -bottom-3 left-1/2 flex size-10 -translate-x-1/2 items-center justify-center rounded-full border-4 border-cream bg-deep-forest-green tabular-nums text-white shadow-sm">0{i + 1}</span>
                </div>
                <div className="relative z-10 rounded-xl bg-cream px-3 py-1.5">
                  <h3 className="font-headline text-title-md mb-1 tracking-wide text-deep-forest-green uppercase">{s.title}</h3>
                  <p className="font-body text-body-sm max-w-xs text-pretty text-on-surface-variant">{s.description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
