"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";
import { Container } from "../ui/Container";
import { Icon } from "../ui/Icon";

/** Merged from freshfly-nextjs/components/WhyFreshFly.tsx (desktop radial stage + mobile list). */
const SEGMENTS = [
  "M 213.78 417.9 A 198 198 0 0 1 84.46 364.34 L 141.96 303.1 A 114 114 0 0 0 216.42 333.94 Z",
  "M 75.66 355.54 A 198 198 0 0 1 22.1 226.22 L 106.06 223.58 A 114 114 0 0 0 136.9 298.04 Z",
  "M 22.1 213.78 A 198 198 0 0 1 75.66 84.46 L 136.9 141.96 A 114 114 0 0 0 106.06 216.42 Z",
  "M 84.46 75.66 A 198 198 0 0 1 213.78 22.1 L 216.42 106.06 A 114 114 0 0 0 141.96 136.9 Z",
  "M 226.22 22.1 A 198 198 0 0 1 355.54 75.66 L 298.04 136.9 A 114 114 0 0 0 223.58 106.06 Z",
  "M 364.34 84.46 A 198 198 0 0 1 417.9 213.78 L 333.94 216.42 A 114 114 0 0 0 303.1 141.96 Z",
  "M 417.9 226.22 A 198 198 0 0 1 364.34 355.54 L 303.1 298.04 A 114 114 0 0 0 333.94 223.58 Z",
  "M 355.54 364.34 A 198 198 0 0 1 226.22 417.9 L 223.58 333.94 A 114 114 0 0 0 298.04 303.1 Z",
];
const NUMS: [string, number, number][] = [
  ["01", 160.3, 364.13], ["02", 75.87, 279.7], ["03", 75.87, 160.3], ["04", 160.3, 75.87],
  ["05", 279.7, 75.87], ["06", 364.13, 160.3], ["07", 364.13, 279.7], ["08", 279.7, 364.13],
];

type Line = { poly?: string; l?: [number, number, number, number] };
const LINES: Line[] = [
  { poly: "425,522 425,500 458,466" },
  { l: [342, 394, 375, 380] },
  { l: [342, 246, 375, 260] },
  { poly: "425,118 425,140 458,174" },
  { poly: "615,118 615,140 582,174" },
  { l: [698, 246, 665, 260] },
  { l: [698, 394, 665, 380] },
  { poly: "615,522 615,500 582,466" },
];

const ITEMS = [
  { icon: "eco", title: "FARM-FRESH SOURCING", desc: "Discover fresh fruits and vegetables carefully selected for everyday quality.", pos: { left: 120, top: 512, width: 332 }, right: true },
  { icon: "verified_user", title: "QUALITY CHECKED", desc: "Products are selected with attention to freshness, quality, and condition.", pos: { left: 16, top: 368, width: 328 }, right: true },
  { icon: "shopping_basket", title: "WIDE PRODUCT SELECTION", desc: "Explore fruits, vegetables, dairy, bakery, and everyday grocery essentials.", pos: { left: 16, top: 196, width: 328 }, right: true },
  { icon: "sell", title: "AFFORDABLE PRICES", desc: "Enjoy competitive grocery prices and exciting discounts on selected products.", pos: { left: 120, top: 52, width: 332 }, right: true },
  { icon: "inventory_2", title: "CAREFUL PACKAGING", desc: "Your grocery items are handled and packed with care before delivery.", pos: { left: 588, top: 52, width: 332 }, right: false },
  { icon: "credit_card", title: "SECURE CHECKOUT", desc: "Shop confidently with convenient and secure payment options.", pos: { left: 696, top: 196, width: 328 }, right: false },
  { icon: "local_shipping", title: "FAST DELIVERY", desc: "Get your grocery essentials delivered conveniently to your doorstep.", pos: { left: 696, top: 368, width: 328 }, right: false },
  { icon: "favorite", title: "CUSTOMER SATISFACTION", desc: "We focus on a convenient, reliable, and enjoyable grocery shopping experience.", pos: { left: 588, top: 512, width: 332 }, right: false },
];

function Ring({ active, className }: { active: number; className: string }) {
  return (
    <svg viewBox="0 0 440 440" className={className} role="img" aria-label="FreshFly 8-step grocery experience circular infographic">
      <circle cx="220" cy="220" r="204" fill="#FFFFFF" />
      {SEGMENTS.map((d, i) => (
        <path key={i} className={`infographic-segment ${i === active ? "is-active" : ""}`} d={d} />
      ))}
      {NUMS.map(([t, x, y], i) => (
        <text key={t} className={`infographic-num ${i === active ? "is-active" : ""}`} x={x} y={y} textAnchor="middle" dominantBaseline="central">{t}</text>
      ))}
      <circle cx="220" cy="220" r="120" fill="#FFFFFF" className="infographic-center-circle" />
      <g transform="translate(220, 222)">
        <path d="M 0 -54 C 19 -34, 21 -3, 0 22 C -21 -3, -19 -34, 0 -54 Z" fill="#8CCB75" />
        <path d="M -8 24 C -36 14, -46 -12, -38 -34 C -16 -24, -4 -2, -8 24 Z" fill="#2E7655" />
        <path d="M 8 24 C 36 14, 46 -12, 38 -34 C 16 -24, 4 -2, 8 24 Z" fill="#8CCB75" opacity="0.88" />
        <text x="0" y="46" textAnchor="middle" fill="#173F35" fontFamily="'Plus Jakarta Sans', sans-serif" fontSize="11" fontWeight="700" letterSpacing="1.8">FRESHFLY</text>
      </g>
    </svg>
  );
}

const Leaf = ({ className }: { className: string }) => (
  <svg aria-hidden="true" viewBox="0 0 180 260" className={className}>
    <path d="M-10 180 C 45 140, 95 105, 130 45" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    <path d="M10 165 C 5 110, 65 85, 115 115 C 85 155, 45 170, 10 165 Z" fill="currentColor" />
    <path d="M62 108 C 58 65, 105 42, 145 68 C 122 105, 90 116, 62 108 Z" fill="currentColor" opacity="0.75" />
  </svg>
);

export function WhyFreshFly() {
  const reduceMotion = useReducedMotion() ?? false;
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (reduceMotion) return;
    const id = setInterval(() => setStep((s) => (s + 1) % 8), 2200);
    return () => clearInterval(id);
  }, [reduceMotion]);

  return (
    <section id="why-freshfly" className="border-y border-line bg-white relative overflow-hidden py-16">
      <Leaf className="text-fresh-green pointer-events-none absolute top-1/3 left-0 hidden h-auto w-36 -translate-y-1/2 opacity-25 md:block lg:w-44" />
      <Leaf className="text-fresh-green pointer-events-none absolute top-1/3 right-0 hidden h-auto w-36 -translate-y-1/2 scale-x-[-1] opacity-25 md:block lg:w-44" />

      <Container className="relative z-10">
        <div className="mx-auto mb-6 max-w-2xl text-center lg:mb-4">
          <p className="font-label text-label-md mb-1 tracking-widest text-brand uppercase">The FreshFly Experience</p>
          <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg mb-1 text-deep-forest-green">From Fresh Stores to Your Door</h2>
          <p className="font-body text-body-md text-pretty text-on-surface-variant">Discover how FreshFly makes grocery shopping fresher, easier, and more convenient at every step.</p>
        </div>

        {/* Desktop radial stage */}
        <div className="relative mx-auto hidden h-[640px] w-full max-w-[1040px] lg:block">
          <svg viewBox="0 0 1040 640" className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
            {LINES.map((ln, i) =>
              ln.poly ? (
                <polyline key={i} className={`infographic-connector ${i === step ? "is-active" : ""}`} points={ln.poly} />
              ) : (
                <line key={i} className={`infographic-connector ${i === step ? "is-active" : ""}`} x1={ln.l![0]} y1={ln.l![1]} x2={ln.l![2]} y2={ln.l![3]} />
              ),
            )}
          </svg>

          <div className="absolute top-1/2 left-1/2 size-[340px] -translate-x-1/2 -translate-y-1/2">
            <Ring active={step} className="block size-full" />
          </div>

          {ITEMS.map((it, i) => {
            const icon = (
              <div className="infographic-icon-wrap flex size-14 shrink-0 items-center justify-center rounded-full bg-deep-forest-green text-white shadow-sm ring-4 ring-creamdark">
                <Icon name={it.icon} className="text-headline-sm" />
              </div>
            );
            const text = (
              <div className="min-w-0">
                <h3 className="infographic-title font-headline text-label-lg mb-0.5 tracking-wide text-deep-forest-green uppercase">{it.title}</h3>
                <p className="font-body text-body-sm text-pretty text-on-surface-variant">{it.desc}</p>
              </div>
            );
            return (
              <article
                key={it.title}
                style={it.pos}
                className={`infographic-item ${i === step ? "is-active" : ""} absolute flex items-center gap-3.5 ${it.right ? "justify-end text-right" : "justify-start text-left"}`}
              >
                {it.right ? <>{text}{icon}</> : <>{icon}{text}</>}
              </article>
            );
          })}
        </div>

        {/* Mobile / tablet */}
        <div className="flex flex-col items-center gap-10 lg:hidden">
          <div className="relative h-[270px] w-[270px] sm:h-[320px] sm:w-[320px]">
            <Ring active={step} className="block size-full" />
          </div>
          <div className="grid w-full grid-cols-1 gap-5 md:grid-cols-2">
            {ITEMS.map((it, i) => (
              <article key={it.title} className={`infographic-item ${i === step ? "is-active" : ""} flex items-center gap-3.5 text-left`}>
                <div className="infographic-icon-wrap flex size-11 shrink-0 items-center justify-center rounded-full bg-deep-forest-green text-white shadow-sm ring-4 ring-creamdark">
                  <Icon name={it.icon} className="text-title-md" />
                </div>
                <div className="min-w-0">
                  <h3 className="infographic-title font-headline text-label-lg mb-0.5 tracking-wide text-deep-forest-green uppercase">
                    <span className="mr-1 text-brand tabular-nums">{NUMS[i][0]}</span> {it.title}
                  </h3>
                  <p className="font-body text-body-sm text-on-surface-variant">{it.desc}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
