"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, X } from "lucide-react";
import { cx } from "../../../lib/cx";
import { Icon } from "../../ui/Icon";
import { PandaMascot } from "./PandaMascot";
import {
  PANDA_ACTIVITIES,
  PROMO_DISMISSED_KEY,
  PROMO_HEADLINE,
  PROMO_IMAGE_ALT,
  PROMO_IMAGE_FALLBACK_SRC,
  PROMO_IMAGE_SRC,
  PROMO_OFFER,
  PROMO_OFFERS,
  PROMO_SUBHEADLINE,
} from "./promo-data";

function readDismissed(): boolean {
  try {
    return window.sessionStorage.getItem(PROMO_DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

function writeDismissed(dismissed: boolean) {
  try {
    if (dismissed) window.sessionStorage.setItem(PROMO_DISMISSED_KEY, "1");
    else window.sessionStorage.removeItem(PROMO_DISMISSED_KEY);
  } catch {
    /* storage unavailable (e.g. private mode) — popup simply behaves as in the source */
  }
}

/**
 * Promotional campaign popup — converted from the Stitch HTML popup.
 * The source's fake underlying homepage is NOT reproduced: the real homepage
 * (app/page.tsx) sits behind this overlay instead.
 * Behaviour: opens on mount (unless dismissed this session), closes via the
 * × button / Escape / backdrop click, then shows the "View Fresh Deals Promo"
 * pill to reopen. The panda cycles run → jump-on-CTA → flip-back on a timer
 * and advances on click; all motion respects prefers-reduced-motion (CSS +
 * the timer below is not started for reduced-motion users).
 */
export function PromotionalCampaignPopup() {
  const [open, setOpen] = useState(false);
  const [entered, setEntered] = useState(false);
  const [showReopen, setShowReopen] = useState(false);
  const [activityIndex, setActivityIndex] = useState(0);

  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const reopenBtnRef = useRef<HTMLButtonElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activity = PANDA_ACTIVITIES[activityIndex % PANDA_ACTIVITIES.length];
  const pandaModeClass =
    activity.mode === "cheer" ? undefined : `panda-mode-${activity.mode}`;

  const advancePanda = useCallback(() => {
    setActivityIndex((i) => (i + 1) % PANDA_ACTIVITIES.length);
  }, []);

  const openModal = useCallback(() => {
    writeDismissed(false);
    setShowReopen(false);
    setOpen(true);
  }, []);

  const closeModal = useCallback(() => {
    setEntered(false);
    writeDismissed(true);
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setOpen(false);
      setShowReopen(true);
      reopenBtnRef.current?.focus();
    }, 180);
  }, []);

  /* Open on mount unless dismissed earlier this session; replay enter transition. */
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- sessionStorage is an external system; load after mount so first client render matches server HTML
    if (!readDismissed()) setOpen(true);
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(() => {
      setEntered(true);
      closeBtnRef.current?.focus();
    });
    return () => cancelAnimationFrame(raf);
  }, [open]);

  /* Scroll-lock the page behind the modal while it is open. */
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  /* Escape closes (matches the source script). */
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeModal();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, closeModal]);

  /* Panda choreography timer — restarted whenever the activity changes. */
  useEffect(() => {
    if (!open) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(advancePanda, activity.duration);
    return () => clearTimeout(timer);
  }, [open, activityIndex, activity.duration, advancePanda]);

  /** CTA navigates away — remember the dismissal so Back does not re-show it. */
  const handleCtaClick = () => writeDismissed(true);

  const pandaButtonProps = {
    type: "button" as const,
    onClick: advancePanda,
    "aria-label":
      "Playful FreshFly panda holding up 50% off discount sign — click to watch it jump on Shop Now",
    title: "Click me!",
  };

  return (
    <>
      {showReopen && (
        <button
          ref={reopenBtnRef}
          type="button"
          hidden={open}
          onClick={openModal}
          className="font-label text-label-md fixed right-5 bottom-5 z-40 inline-flex h-11 items-center gap-2 rounded-full bg-deep-forest-green px-4 text-on-primary shadow-lg transition-colors hover:bg-primary"
        >
          <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
          <span>View Fresh Deals Promo</span>
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="promo-modal-headline"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
          className={cx(
            "promo-transition fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px] transition-opacity duration-200 sm:p-6 md:p-10",
            entered ? "opacity-100" : "opacity-0",
          )}
        >
          <div
            className={cx(
              "promo-transition relative w-[92vw] max-w-[1050px] overflow-hidden rounded-2xl border border-white/15 bg-deep-forest-green shadow-2xl transition-transform duration-200 sm:w-[82vw] lg:aspect-[16/9] lg:w-[70vw]",
              entered ? "scale-100" : "scale-95",
            )}
          >
            <button
              ref={closeBtnRef}
              type="button"
              onClick={closeModal}
              aria-label="Close promotional popup"
              className="absolute top-3.5 right-3.5 z-30 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/95 text-deep-forest-green shadow-md transition-transform duration-150 hover:scale-105 hover:bg-white focus:ring-2 focus:ring-soft-lime focus:outline-none sm:top-4 sm:right-4"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>

            {/* eslint-disable-next-line @next/next/no-img-element -- project convention: local/remote stitch artwork via <img> (see PromoBanner) */}
            <img
              src={PROMO_IMAGE_SRC}
              alt={PROMO_IMAGE_ALT}
              onError={(e) => {
                if (e.currentTarget.src.endsWith(PROMO_IMAGE_FALLBACK_SRC)) return;
                e.currentTarget.src = PROMO_IMAGE_FALLBACK_SRC;
              }}
              className="absolute inset-0 block h-full w-full object-cover object-right"
            />
            <div className="promo-scrim pointer-events-none absolute inset-0 z-10" aria-hidden="true" />

            <div className="relative z-20 flex h-full flex-col justify-between gap-10 p-6 sm:p-8 lg:p-10">
              <div className="flex max-w-xl flex-col items-start gap-2.5 pr-10 sm:gap-3 sm:pr-0">
                <h2
                  id="promo-modal-headline"
                  className="font-headline text-xl leading-tight font-extrabold tracking-tight text-white uppercase sm:text-2xl lg:text-[1.75rem]"
                >
                  {PROMO_HEADLINE}
                </h2>
                <p className="font-headline text-3xl leading-none font-extrabold tracking-tight text-editorial-sage uppercase drop-shadow-sm sm:text-4xl lg:text-[2.85rem]">
                  {PROMO_OFFER}
                </p>
                <p className="font-body max-w-md text-sm leading-snug font-medium text-white/90 sm:text-base">
                  {PROMO_SUBHEADLINE}
                </p>

                <div className="grid w-full max-w-[430px] grid-cols-3 gap-2 pt-2 sm:gap-2.5">
                  {PROMO_OFFERS.map((offer) => (
                    <div
                      key={offer.label}
                      className="group relative flex flex-col justify-between gap-2 overflow-hidden rounded-2xl border border-white/15 bg-white/10 p-2.5 shadow-sm backdrop-blur-md sm:p-3"
                    >
                      <div className="flex flex-col gap-0.5">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-label text-[9px] leading-none font-semibold tracking-wider text-white/75 uppercase">
                            Up to
                          </span>
                          <span
                            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-editorial-sage/15 text-editorial-sage"
                            aria-hidden="true"
                          >
                            <Icon name={offer.icon} className="text-[13px]" />
                          </span>
                        </div>
                        <span className="font-headline text-sm leading-tight font-extrabold tracking-tight whitespace-nowrap text-editorial-sage sm:text-base">
                          {offer.discount}
                        </span>
                      </div>
                      <span className="font-label text-[9px] leading-snug font-semibold tracking-wide text-white uppercase sm:text-[10.5px]">
                        {offer.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-end justify-between gap-3 pt-4 sm:pt-6">
                <Link
                  href="/shop"
                  onClick={handleCtaClick}
                  className={cx(
                    "font-headline text-label-md inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-soft-lime px-5 text-deep-forest-green shadow-lg uppercase transition-transform duration-150 hover:-translate-y-0.5 hover:bg-white focus:ring-2 focus:ring-white focus:outline-none sm:px-6 sm:text-label-lg",
                    activity.ctaPulse && "cta-panda-active",
                  )}
                >
                  <span>Shop Now &amp; Save!</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>

                {/* Mobile-inline panda (desktop stage is below) */}
                <button
                  {...pandaButtonProps}
                  className={cx(
                    "panda-stage panda-mobile-stage group relative -mr-1 -mb-2 h-24 w-24 shrink-0 cursor-pointer rounded-2xl focus:ring-2 focus:ring-soft-lime focus:outline-none md:hidden",
                    pandaModeClass,
                  )}
                >
                  <PandaMascot signLabel={activity.signLabel} className="drop-shadow-lg" />
                </button>
              </div>
            </div>

            {/* Desktop staged panda between CTA and basket */}
            <button
              {...pandaButtonProps}
              className={cx(
                "panda-stage panda-desktop-stage absolute bottom-3 left-[36%] z-20 hidden h-36 w-36 cursor-pointer rounded-2xl focus:ring-2 focus:ring-soft-lime focus:outline-none md:block lg:left-[38%] lg:h-44 lg:w-44",
                pandaModeClass,
              )}
            >
              <PandaMascot signLabel={activity.signLabel} className="drop-shadow-xl" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
