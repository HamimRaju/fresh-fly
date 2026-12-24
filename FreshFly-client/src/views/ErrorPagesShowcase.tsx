"use client";

import { useState } from "react";
import Link from "next/link";
import { cx } from "../lib/cx";
import {
  DashboardSectionNotFoundView,
  ForbiddenView,
  GlobalErrorFallback,
  InternalServerErrorView,
  NetworkErrorView,
  NotFoundView,
  SectionErrorFallback,
  ServiceUnavailableView,
  SessionExpiredView,
} from "../components/errors/ErrorScreens";

type ErrorTabKey =
  | "404"
  | "403"
  | "500"
  | "503"
  | "global"
  | "dashboard"
  | "session"
  | "network";

const ERROR_TABS: { key: ErrorTabKey; label: string; title: string; subtitle: string }[] = [
  { key: "404", label: "404 Not Found", title: "NotFoundPage", subtitle: "404 missing route & aisles" },
  { key: "403", label: "403 Access Denied", title: "ForbiddenPage", subtitle: "403 restricted access guard" },
  { key: "500", label: "500 Server Error", title: "InternalServerErrorPage", subtitle: "500 unexpected server issue" },
  { key: "503", label: "503 Unavailable", title: "ServiceUnavailablePage", subtitle: "503 temporary outage" },
  { key: "global", label: "App & Section Fallback", title: "Global & Section Fallback", subtitle: "Full-page & inline boundaries" },
  { key: "dashboard", label: "Dashboard 404", title: "DashboardSectionNotFound", subtitle: "Missing dashboard route" },
  { key: "session", label: "Session & Auth", title: "SessionExpiredPage", subtitle: "Timeout, login & auth states" },
  { key: "network", label: "Network Lost", title: "NetworkErrorState", subtitle: "Offline & connection retry" },
];

/**
 * Stitch "FreshFly — 404 & Global Error Pages".
 * Interactive catalogue previewing all 8 recovery screens powered by
 * `src/components/errors/ErrorScreens.tsx`.
 */
export function ErrorPagesShowcase() {
  const [active, setActive] = useState<ErrorTabKey>("404");

  function jumpTo(key: ErrorTabKey) {
    setActive(key);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-gutter-lg px-gutter-md py-gutter-lg md:px-gutter-xl">
      {/* Page Header & Error Screen Switcher */}
      <section className="flex flex-col gap-4 border-b border-outline-variant pb-gutter-md">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-label text-label-md text-primary">
                Step 49 · 404 &amp; Global Error Pages
              </span>
              <span className="rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green">
                Error &amp; Recovery System
              </span>
              <span className="rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                8 Recovery States
              </span>
            </div>
            <h1 className="font-headline text-headline-sm text-deep-forest-green text-balance md:text-headline-lg">
              Error &amp; Recovery Experience
            </h1>
            <p className="max-w-3xl font-body text-body-md text-on-surface-variant text-balance">
              Calm, trustworthy fallback screens for missing routes, restricted access, server
              interruptions, expired sessions, and offline states—keeping shoppers oriented without
              technical clutter.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Link
              href="/empty-states"
              className="inline-flex h-9 items-center rounded-sm border border-outline-variant bg-surface px-3 font-label text-label-md text-deep-forest-green transition-colors hover:bg-primary-container"
            >
              Empty States
            </Link>
            <Link
              href="/loading-states"
              className="inline-flex h-9 items-center rounded-sm border border-outline-variant bg-surface px-3 font-label text-label-md text-deep-forest-green transition-colors hover:bg-primary-container"
            >
              Loading System
            </Link>
            <Link
              href="/assistant/states"
              className="inline-flex h-9 items-center rounded-sm border border-outline-variant bg-surface px-3 font-label text-label-md text-deep-forest-green transition-colors hover:bg-primary-container"
            >
              Assistant States
            </Link>
            <Link
              href="/shop"
              className="inline-flex h-9 items-center rounded-sm border border-outline-variant bg-surface-container-low px-3 font-label text-label-md text-on-surface transition-colors hover:bg-surface"
            >
              Back to Shop
            </Link>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Select error screen"
          className="flex flex-wrap items-center gap-1 self-start rounded-sm border border-outline-variant bg-surface-container p-1"
        >
          {ERROR_TABS.map((tab) => {
            const isSelected = active === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActive(tab.key)}
                className={cx(
                  "rounded-sm px-2.5 py-1.5 font-label text-label-sm transition-colors focus-visible:outline-2 focus-visible:outline-forest",
                  isSelected
                    ? "border border-outline-variant bg-surface-container-low text-deep-forest-green"
                    : "text-on-surface hover:text-deep-forest-green",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Screen Panel */}
      {active === "404" && <NotFoundView />}
      {active === "403" && <ForbiddenView />}
      {active === "500" && <InternalServerErrorView />}
      {active === "503" && <ServiceUnavailableView />}
      {active === "global" && (
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <GlobalErrorFallback className="lg:col-span-6" />
          <article className="flex flex-col overflow-hidden rounded-lg border border-outline-variant bg-surface-container-low lg:col-span-6">
            <div className="flex items-center justify-between gap-2 border-b border-outline-variant bg-surface-container px-4 py-2.5">
              <span className="rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green">
                SectionErrorFallback
              </span>
              <span className="font-label text-label-sm text-on-surface">
                Inline Module Boundary
              </span>
            </div>
            <div className="flex flex-1 flex-col gap-4 bg-surface p-5">
              <div className="flex items-center justify-between border-b border-outline-variant pb-3">
                <div>
                  <p className="font-headline text-title-md text-deep-forest-green">
                    Fresh Produce Shelf
                  </p>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Rest of the page remains interactive
                  </p>
                </div>
                <span className="rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green">
                  Page Intact
                </span>
              </div>
              <div className="my-auto">
                <SectionErrorFallback />
              </div>
            </div>
          </article>
        </section>
      )}
      {active === "dashboard" && <DashboardSectionNotFoundView />}
      {active === "session" && <SessionExpiredView />}
      {active === "network" && <NetworkErrorView />}

      {/* Reusable Component Architecture Strip */}
      <section className="flex flex-col gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-title-md text-deep-forest-green">
              Error Component System
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Select any component below to preview its dedicated screen state above.
            </p>
          </div>
          <span className="rounded-sm bg-primary-container px-2.5 py-0.5 font-label text-label-sm text-deep-forest-green">
            8 Components
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {ERROR_TABS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => jumpTo(item.key)}
              className="rounded-sm border border-outline-variant bg-surface p-3 text-left transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-forest"
            >
              <p className="font-label text-label-md text-deep-forest-green">{item.title}</p>
              <p className="font-body text-body-sm text-on-surface-variant">{item.subtitle}</p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
