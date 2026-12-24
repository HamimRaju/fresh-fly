"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useReducedMotion } from "motion/react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { Container } from "../ui/Container";
import { fetchCategories, type CategoryDto } from "../../lib/catalogue";
import { ApiClientError } from "../../lib/api-client";

/**
 * Shop-by-Category marquee — categories now come from GET /api/v1/categories
 * (Step 03A): real names/slugs/images. The previous hard-coded item counts
 * were invented (the API has no count field) and are no longer shown. When a
 * category has no API image, the original local Stitch artwork for known
 * names is used as a presentational fallback (then a generic tile).
 */
const LOCAL_CATEGORY_IMAGES: Record<string, string> = {
  fruits: "/stitch/cat-fruits.jpg",
  vegetables: "/stitch/cat-vegetables.jpg",
  "dairy-eggs": "/stitch/cat-dairy.jpg",
  "meat-fish": "/stitch/cat-meat.jpg",
  bakery: "/stitch/cat-bakery.jpg",
  snacks: "/stitch/cat-snacks.jpg",
  beverages: "/stitch/cat-beverages.jpg",
  "pantry-essentials": "/stitch/cat-pantry.jpg",
};
const GENERIC_CATEGORY_IMAGE = "/stitch/cat-pantry.jpg";

interface MarqueeCategory { name: string; slug: string; img: string; alt: string }

function toMarqueeCategory(c: CategoryDto): MarqueeCategory {
  return {
    name: c.name,
    slug: c.slug,
    img: c.image || LOCAL_CATEGORY_IMAGES[c.slug] || GENERIC_CATEGORY_IMAGE,
    alt: c.name,
  };
}

const arrowBtn =
  "absolute top-[4.75rem] z-20 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-white/95 text-forest shadow-md backdrop-blur-sm transition-colors duration-state-change hover:border-brand hover:bg-cream focus-visible:outline-2 focus-visible:outline-forest sm:top-[5.25rem] md:top-[5.75rem]";

export function CategoryMarquee() {
  const reduceMotion = useReducedMotion() ?? false;
  const trackRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);
  const nudgeRef = useRef(0);
  const [cats, setCats] = useState<MarqueeCategory[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      try {
        const data = await fetchCategories(controller.signal);
        if (cancelled) return;
        setCats(data.map(toMarqueeCategory));
        setLoadError(null);
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        setCats([]);
        setLoadError(err instanceof Error ? err.message : "Couldn’t load categories.");
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [retryNonce]);

  useEffect(() => {
    if (reduceMotion) return;
    const track = trackRef.current;
    if (!track) return;
    let half = track.scrollWidth / 2;
    let offset = -half;
    let raf = 0;
    const wrap = () => {
      if (half <= 0) return;
      while (offset >= 0) offset -= half;
      while (offset < -half) offset += half;
    };
    const onResize = () => {
      half = track.scrollWidth / 2;
      wrap();
    };
    window.addEventListener("resize", onResize);
    const tick = () => {
      if (!pausedRef.current) offset -= 0.55;
      const n = nudgeRef.current;
      if (Math.abs(n) > 0.25) {
        const d = n * 0.14;
        offset += d;
        nudgeRef.current -= d;
      } else if (n !== 0) {
        offset += n;
        nudgeRef.current = 0;
      }
      wrap();
      track.style.transform = `translate3d(${offset}px, 0, 0)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
    // Re-measure when fetched categories arrive after mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduceMotion, cats?.length]);

  const step = () => trackRef.current?.firstElementChild?.getBoundingClientRect().width ?? 208;
  const pause = () => { pausedRef.current = true; };
  const resume = () => { pausedRef.current = false; };

  const card = (c: MarqueeCategory, clone: boolean, i: number) => (
    <Link
      key={`${c.slug}-${i}`}
      href={`/shop?category=${encodeURIComponent(c.slug)}`}
      aria-hidden={clone || undefined}
      tabIndex={clone ? -1 : undefined}
      className="group flex w-44 shrink-0 flex-col items-center gap-4 px-3 text-center sm:w-48 md:w-52 focus-visible:outline-2 focus-visible:outline-forest rounded-2xl"
    >
      <div className="relative size-36 rounded-full border border-line bg-white p-1.5 shadow-sm transition-[transform,box-shadow,border-color] duration-card-lift ease-card-lift group-hover:-translate-y-1 group-hover:border-brand group-hover:shadow-md sm:size-40 md:size-44">
        <span aria-hidden="true" className="pointer-events-none absolute -inset-2.5 -rotate-12 scale-95 rounded-full border border-line/80 border-t-transparent border-b-transparent opacity-0 transition-[opacity,transform] duration-card-lift ease-card-lift group-hover:scale-100 group-hover:opacity-100" />
        <div className="relative size-full overflow-hidden rounded-full bg-creamdark">
          <img src={c.img} alt={clone ? "" : c.alt} loading="lazy" decoding="async" className="size-full object-cover transition-transform duration-card-lift ease-card-lift group-hover:scale-105" />
          <span className="font-label text-label-sm pointer-events-none absolute bottom-3 left-1/2 inline-flex -translate-x-1/2 translate-y-1 items-center gap-1 rounded-full border border-line bg-white/95 px-3 py-1 whitespace-nowrap text-deep-forest-green opacity-0 shadow-sm backdrop-blur-sm transition-[opacity,transform] duration-card-lift ease-card-lift group-hover:translate-y-0 group-hover:opacity-100">
            + Explore
          </span>
        </div>
      </div>
      <div>
        <h3 className="font-title text-title-md text-deep-forest-green transition-colors duration-state-change group-hover:text-brand">{c.name}</h3>
      </div>
    </Link>
  );

  return (
    <section id="categories" className="border-y border-line bg-cream py-16">
      <Container>
        <div className="relative mb-10 flex flex-col items-center justify-center gap-4">
          <div className="text-center">
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg mb-1 text-deep-forest-green">Shop by Category</h2>
            <p className="font-body text-body-md text-on-surface-variant">Everything you need, organized for easy shopping.</p>
          </div>
          <Link href="/shop" className="font-label text-label-lg inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-deep-forest-green transition-colors duration-state-change hover:border-forest hover:bg-cream focus-visible:outline-2 focus-visible:outline-forest lg:absolute lg:right-0 lg:bottom-0">
            <span>Browse All Aisles</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        {cats == null ? (
          <p role="status" aria-busy="true" className="py-8 text-center text-muted">Loading categories…</p>
        ) : loadError ? (
          <div role="alert" className="py-8 text-center">
            <p className="text-sm font-medium text-neutral-800">Couldn’t load categories.</p>
            <p className="mt-1 text-sm text-neutral-600">{loadError}</p>
            <button
              type="button" onClick={() => setRetryNonce((n) => n + 1)}
              className="mt-3 rounded border border-line bg-white px-3 py-1.5 text-sm font-medium text-forest hover:bg-cream"
            >
              Try again
            </button>
          </div>
        ) : cats.length === 0 ? (
          <p className="py-8 text-center text-muted">No categories available yet.</p>
        ) : reduceMotion ? (
          <div className="flex flex-wrap justify-center gap-2">
            {cats.map((c, i) => card(c, false, i))}
          </div>
        ) : (
          <div
            className="relative"
            onMouseEnter={pause}
            onMouseLeave={resume}
            onFocus={pause}
            onBlur={resume}
          >
            <button type="button" aria-label="Previous categories" onClick={() => (nudgeRef.current += step())} className={`${arrowBtn} left-0 sm:-left-3`}>
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <button type="button" aria-label="Next categories" onClick={() => (nudgeRef.current -= step())} className={`${arrowBtn} right-0 sm:-right-3`}>
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>

            <div className="overflow-hidden py-3">
              <div ref={trackRef} className="flex flex-nowrap items-start will-change-transform">
                {[...cats, ...cats].map((c, i) => card(c, i >= cats.length, i))}
              </div>
            </div>
          </div>
        )}
      </Container>
    </section>
  );
}
