"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useReducedMotion } from "motion/react";
import { ArrowRight, Award, BadgePercent, Clock, Sun, Ticket, Truck } from "lucide-react";
import { Container } from "../ui/Container";
import { ProductCard } from "../shop/ProductCard";
import { ProductCardSkeleton } from "../ui/Skeletons";
import { categoryNameById, fetchCategories, fetchProducts, toProduct } from "../../lib/catalogue";
import type { Product } from "../../lib/shop-data";
import { ApiClientError } from "../../lib/api-client";
import { cx } from "../../lib/cx";

/** Next Monday 00:00 — the sale's rolling weekly deadline (module-level so render stays pure). */
const SALE_TARGET = (() => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
  return d.getTime();
})();

let currentNow = Date.now();
function subscribeNow(onChange: () => void) {
  const t = setInterval(() => {
    currentNow = Date.now();
    onChange();
  }, 1000);
  return () => clearInterval(t);
}

function useSaleCountdown() {
  // Server snapshot (zeros) matches SSR + hydration; live clock after mount.
  const now = useSyncExternalStore(subscribeNow, () => currentNow, () => SALE_TARGET);
  const diff = Math.max(0, SALE_TARGET - now);
  const pad = (n: number) => String(n).padStart(2, "0");
  return [
    [pad(Math.floor(diff / 86_400_000)), "DAYS"],
    [pad(Math.floor(diff / 3_600_000) % 24), "HOURS"],
    [pad(Math.floor(diff / 60_000) % 60), "MINUTES"],
    [pad(Math.floor(diff / 1000) % 60), "SECONDS"],
  ] as const;
}

/** Merged promo slides (local images = the source googleusercontent assets). */
const PROMOS = [
  { anim: "zoom-in", img: "/stitch/deal-fruits.jpg", alt: "Fresh Fruits Flash Deal", tag: "FRESH DEALS", off: "40% OFF", title: "Fresh Fruits", desc: "Hand-picked seasonal berries, mangoes & citrus.", category: "fruits" },
  { anim: "slide-pan", img: "/stitch/deal-vegetables.jpg", alt: "Organic Vegetables Flash Deal", tag: "FARM HARVEST", off: "30% OFF", title: "Organic Vegetables", desc: "Crisp leafy greens and vine-ripened produce.", category: "vegetables" },
  { anim: "zoom-out", img: "/stitch/deal-dairy.jpg", alt: "Dairy & Essentials Flash Deal", tag: "DAILY STAPLES", off: "50% OFF", title: "Dairy & Essentials", desc: "Farm-fresh milk, artisan cheese & free-range eggs.", category: "dairy-eggs" },
] as const;

const imgClass = (anim: string, current: boolean) => {
  if (anim === "zoom-in") return current ? "scale-110" : "scale-100";
  if (anim === "slide-pan") return current ? "scale-105 -translate-x-2" : "scale-105 translate-x-2";
  return current ? "scale-100" : "scale-110";
};

const PERKS = [
  { icon: Truck, title: "Free Delivery", desc: "Free delivery on selected orders.", card: "bg-cream", iconBg: "bg-softlime" },
  { icon: BadgePercent, title: "Extra 50% Off", desc: "Enjoy additional savings on selected brands.", card: "bg-softlime/50", iconBg: "bg-white" },
  { icon: Ticket, title: "Exclusive Voucher", desc: "Unlock special grocery shopping vouchers.", card: "bg-cream", iconBg: "bg-softlime" },
  { icon: Sun, title: "Summer Sale", desc: "Fresh seasonal products at special prices.", card: "bg-creamdark", iconBg: "bg-white" },
  { icon: Award, title: "Loyalty Rewards", desc: "Earn rewards every time you shop.", card: "bg-cream", iconBg: "bg-softlime" },
  { icon: BadgePercent, title: "Promo Codes", desc: "Apply exclusive promo codes at checkout.", card: "bg-softlime/40", iconBg: "bg-white" },
];

/** Flash sale — merged from freshfly-nextjs FlashSale (promo card + perks) with our data-driven products/countdown. */
export function FlashSale() {
  const reduceMotion = useReducedMotion() ?? false;
  const [active, setActive] = useState(0);
  const [tick, setTick] = useState(0);
  const [paused, setPaused] = useState(false);
  const timer = useSaleCountdown();
  const [saleProducts, setSaleProducts] = useState<Product[] | null>(null);
  const [saleError, setSaleError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      try {
        const [products, cats] = await Promise.all([
          fetchProducts({ sale: "1", sort: "discount", page: 1, limit: 4 }, controller.signal),
          fetchCategories(controller.signal).catch(() => []),
        ]);
        if (cancelled) return;
        const names = categoryNameById(cats);
        setSaleProducts(products.items.map((d) => toProduct(d, names)));
        setSaleError(null);
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        setSaleProducts([]);
        setSaleError(err instanceof Error ? err.message : "Couldn’t load sale products.");
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [retryNonce]);

  const go = (i: number) => {
    setActive((i + PROMOS.length) % PROMOS.length);
    setTick((t) => t + 1);
  };

  useEffect(() => {
    if (paused || reduceMotion) return;
    const id = setTimeout(() => go(active + 1), 4500);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, tick, paused, reduceMotion]);

  return (
    <section id="flash-sale" className="border-b border-line bg-white py-16">
      <Container>
        <div className="mb-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <p className="font-label text-label-sm mb-1 tracking-wider text-brand uppercase">FreshFly Exclusive Deals</p>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg mb-1 text-deep-forest-green">Huge Sale Today</h2>
            <p className="font-body text-body-md text-on-surface-variant">Fresh favorites at prices you&rsquo;ll love.</p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
            <div className="font-label text-label-md inline-flex items-center gap-1.5 text-on-surface-variant">
              <Clock className="size-4 text-brand" aria-hidden="true" />
              <span>Sale ends in</span>
            </div>
            <div className="flex items-center gap-2" role="timer" aria-label={`Sale ends in ${timer.map(([v, l]) => `${v} ${l}`).join(", ")}`}>
              {timer.map(([v, l]) => (
                <div key={l} className="min-w-14 rounded-md border border-line bg-cream px-2.5 py-2 text-center shadow-sm sm:min-w-16">
                  <span className="font-headline text-headline-sm md:text-headline-md block text-deep-forest-green tabular-nums">{v}</span>
                  <span className="font-label text-label-sm block text-on-surface-variant">{l}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
          <div
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
            className="relative flex min-h-[420px] flex-col justify-end overflow-hidden rounded-[24px] bg-deep-forest-green text-white shadow-lg lg:col-span-4"
          >
            <div className="absolute inset-0">
              {PROMOS.map((p, i) => {
                const cur = i === active;
                return (
                  <div key={p.title} aria-hidden={!cur} className={cx("absolute inset-0 transition-opacity duration-slide-transition ease-card-lift", cur ? "z-10 opacity-100" : "pointer-events-none z-0 opacity-0")}>
                    <img src={p.img} alt={cur ? p.alt : ""} loading="lazy" decoding="async" className={cx("absolute inset-0 size-full object-cover transition-transform duration-[4500ms] ease-out", imgClass(p.anim, cur))} />
                    <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-deep-forest-green via-deep-forest-green/55 to-deep-forest-green/60" />
                    <div className="relative z-10 flex h-full flex-col justify-between p-6 pb-16">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-label text-label-sm inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-deep-forest-green/85 px-3 py-1 text-white backdrop-blur-sm">{p.tag}</span>
                        <div key={cur ? `c${tick}` : "n"} className={cx("rounded-xl bg-accent px-3.5 py-2 text-center leading-none text-on-accent shadow-lg", cur && "animate-badge-pop")}>
                          <span className="font-label text-label-sm block tracking-wider uppercase">Up to</span>
                          <span className="font-display text-headline-md block">{p.off}</span>
                        </div>
                      </div>
                      <div className={cx("transition-[opacity,transform] duration-slide-transition ease-card-lift", cur ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0")}>
                        <h3 className="font-headline text-headline-lg-mobile md:text-headline-md mb-1 text-white">{p.title}</h3>
                        <p className="font-body text-body-sm text-balance text-white">{p.desc}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="relative z-20 mx-6 mb-6 flex items-center justify-between gap-2 border-t border-white/25 pt-2">
              <div className="flex items-center gap-1.5" role="tablist" aria-label="Featured flash deal campaigns">
                {PROMOS.map((p, i) => (
                  <button
                    key={p.title}
                    type="button"
                    onClick={() => go(i)}
                    aria-label={`${p.title} deal`}
                    aria-current={i === active}
                    className={cx(
                      "h-2 rounded-full transition-[width,background-color] duration-state-change focus-visible:outline-2 focus-visible:outline-softlime",
                      i === active ? "w-6 bg-accent" : "w-2 bg-white/40 hover:bg-white/70",
                    )}
                  />
                ))}
              </div>
              <Link href={`/shop?category=${encodeURIComponent(PROMOS[active].category)}&sale=1`} className="font-label text-label-md inline-flex items-center gap-1 text-white transition-colors duration-state-change hover:text-softlime focus-visible:outline-2 focus-visible:outline-softlime">
                <span>Shop Deals</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 lg:col-span-8 xl:grid-cols-4">
            {saleProducts == null ? (
              Array.from({ length: 4 }).map((_, i) => <ProductCardSkeleton key={i} />)
            ) : saleError ? (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-6 text-center sm:col-span-2 lg:col-span-8 xl:col-span-4">
                <p className="text-sm font-medium text-neutral-800">Couldn’t load sale products.</p>
                <p className="mt-1 text-sm text-neutral-600">{saleError}</p>
                <button
                  type="button" onClick={() => setRetryNonce((n) => n + 1)}
                  className="mt-3 rounded border border-line bg-white px-3 py-1.5 text-sm font-medium text-forest hover:bg-cream"
                >
                  Try again
                </button>
              </div>
            ) : saleProducts.length === 0 ? (
              <p className="text-muted sm:col-span-2 lg:col-span-8 xl:col-span-4">No sale products available right now.</p>
            ) : (
              saleProducts.map((p) => <ProductCard key={p.id} product={p} layout="grid" />)
            )}
          </div>
        </div>

        <div className="mt-8 grid grid-cols-2 items-stretch gap-4 md:grid-cols-3 lg:grid-cols-6">
          {PERKS.map((perk) => (
            <div key={perk.title} className={cx("flex h-full flex-col gap-2 rounded-lg border border-line p-4 shadow-sm transition-[transform,box-shadow] duration-card-lift ease-card-lift hover:-translate-y-1 hover:shadow-md", perk.card)}>
              <span className={cx("flex size-10 items-center justify-center rounded-md text-brand", perk.iconBg)}>
                <perk.icon className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h4 className="font-title text-title-md mb-0.5 text-deep-forest-green">{perk.title}</h4>
                <p className="font-body text-body-sm text-on-surface">{perk.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
