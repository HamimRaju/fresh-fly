"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  AlertCircle,
  AlertTriangle,
  Clock,
  Lock,
  RefreshCw,
  WifiOff,
} from "lucide-react";

const primaryBtn =
  "inline-flex h-10 items-center justify-center gap-2 rounded-sm bg-deep-forest-green px-5 font-label text-label-md text-on-primary transition-colors hover:bg-primary disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-forest";
const outlineBtn =
  "inline-flex h-10 items-center justify-center gap-2 rounded-sm border border-outline-variant bg-surface px-5 font-label text-label-md text-deep-forest-green transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-forest";

function RetryButton({
  label,
  onRetry,
  className = primaryBtn,
}: {
  label: string;
  onRetry?: () => void;
  className?: string;
}) {
  const [checking, setChecking] = useState(false);

  function handleClick() {
    if (onRetry) {
      onRetry();
      return;
    }
    setChecking(true);
    window.setTimeout(() => setChecking(false), 900);
  }

  return (
    <button type="button" disabled={checking} onClick={handleClick} className={className}>
      <RefreshCw
        className={checking ? "size-4 animate-spin motion-reduce:animate-none" : "size-4"}
        aria-hidden="true"
      />
      <span>{checking ? "Checking..." : label}</span>
    </button>
  );
}

/** HTTP 404 — Public & storefront missing route view (used by `app/not-found.tsx`). */
export function NotFoundView() {
  return (
    <section className="overflow-hidden rounded-lg border border-outline-variant bg-surface-container-low">
      <div className="flex items-center justify-between gap-2 border-b border-outline-variant bg-surface-container px-5 py-3">
        <div className="flex items-center gap-2">
          <span className="rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green">
            NotFoundPage
          </span>
          <span className="font-body text-body-sm text-on-surface">
            HTTP 404 · Public &amp; Storefront Route
          </span>
        </div>
        <span className="hidden font-label text-label-sm text-on-surface sm:inline">
          freshfly.market/aisle/missing
        </span>
      </div>

      <div className="grid grid-cols-1 items-center gap-8 p-6 sm:p-10 md:p-14 lg:grid-cols-12">
        <div className="flex flex-col gap-5 lg:col-span-7">
          <div className="flex items-center gap-2.5">
            <Image
              src="/images/freshfly-logo.png"
              alt="FreshFly"
              width={151}
              height={119}
              className="h-7 w-auto object-contain"
            />
            <span className="rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
              Route Missing
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <p className="font-headline text-6xl font-extrabold leading-none tracking-tight text-deep-forest-green sm:text-7xl">
              404
            </p>
            <h1 className="mt-1 font-headline text-headline-sm text-deep-forest-green text-balance md:text-headline-lg">
              Oops! This page is missing.
            </h1>
            <p className="max-w-xl font-body text-body-md text-on-surface-variant text-balance">
              The aisle or product link you followed may have moved, sold out for the season, or
              been typed incorrectly. Let’s get you back to fresh groceries.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link href="/" className={primaryBtn}>
              Back to Home
            </Link>
            <Link href="/shop" className={outlineBtn}>
              Explore Groceries
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-outline-variant pt-4">
            <span className="font-label text-label-sm text-on-surface-variant">Popular aisles:</span>
            <Link href="/shop?category=Vegetables" className="font-label text-label-sm text-primary hover:underline">
              Fresh Produce
            </Link>
            <Link href="/shop?category=Dairy+%26+Eggs" className="font-label text-label-sm text-primary hover:underline">
              Dairy &amp; Eggs
            </Link>
            <Link href="/assistant" className="font-label text-label-sm text-primary hover:underline">
              Ask Shopping Assistant
            </Link>
          </div>
        </div>

        {/* Editorial Grocery Route / Empty Basket Visual */}
        <div className="flex justify-center lg:col-span-5">
          <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-lg border border-outline-variant bg-surface p-6 text-center">
            <svg
              className="h-36 w-44 text-deep-forest-green"
              viewBox="0 0 220 160"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M24 130 C 56 130, 56 96, 88 96 C 118 96, 120 124, 152 124"
                stroke="#718078"
                strokeWidth="2"
                strokeDasharray="5 5"
                strokeLinecap="round"
              />
              <circle cx="24" cy="130" r="5" fill="#2E7655" />
              <path
                d="M168 92 C 168 78, 188 78, 188 92 C 188 104, 178 114, 178 114 C 178 114, 168 104, 168 92 Z"
                fill="#DDF0C8"
                stroke="#173F35"
                strokeWidth="2"
              />
              <circle cx="178" cy="91" r="3" fill="#173F35" />
              <path
                d="M68 54 L152 54 L142 98 C141 102 137 105 133 105 L87 105 C83 105 79 102 78 98 L68 54 Z"
                fill="#FFFFFF"
                stroke="#173F35"
                strokeWidth="2.25"
                strokeLinejoin="round"
              />
              <path d="M62 54 L158 54" stroke="#173F35" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M88 54 L100 32" stroke="#2E7655" strokeWidth="2.25" strokeLinecap="round" />
              <path d="M132 54 L120 32" stroke="#2E7655" strokeWidth="2.25" strokeLinecap="round" />
              <path
                d="M92 68 L95 92 M110 68 L110 92 M128 68 L125 92"
                stroke="#DBE5DC"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M148 36 C158 30, 168 34, 164 44 C156 48, 148 44, 148 36 Z"
                fill="#F2A65A"
                opacity="0.85"
              />
            </svg>
            <div className="flex w-full items-center justify-between border-t border-outline-variant pt-3 text-left">
              <div>
                <p className="font-label text-label-sm text-deep-forest-green">Aisle Check</p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  No items found at this address
                </p>
              </div>
              <span className="rounded-sm bg-accent/25 px-2 py-0.5 font-label text-label-sm text-on-accent">
                404
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** HTTP 403 — Role & permission guard view. */
export function ForbiddenView() {
  return (
    <section className="overflow-hidden rounded-lg border border-outline-variant bg-surface-container-low">
      <div className="flex items-center gap-2 border-b border-outline-variant bg-surface-container px-5 py-3">
        <span className="rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green">
          ForbiddenPage
        </span>
        <span className="font-body text-body-sm text-on-surface">
          HTTP 403 · Role &amp; Permission Guard
        </span>
      </div>

      <div className="mx-auto flex max-w-2xl flex-col items-center gap-5 p-8 text-center sm:p-14">
        <div className="flex size-14 items-center justify-center rounded-full border border-outline-variant bg-surface text-deep-forest-green">
          <Lock className="size-6" aria-hidden="true" />
        </div>
        <div className="flex flex-col items-center gap-2">
          <span className="rounded-sm bg-accent/25 px-2.5 py-0.5 font-label text-label-sm text-on-accent">
            Error 403 · Access Denied
          </span>
          <h2 className="font-headline text-headline-sm text-deep-forest-green text-balance md:text-headline-lg">
            You don’t have access to this page.
          </h2>
          <p className="font-body text-body-md text-on-surface-variant text-balance">
            This area is restricted to accounts with the appropriate FreshFly permissions. If you
            believe you should have access, check that you’re signed in to the right account.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-3 pt-1">
          <Link href="/dashboard" className={primaryBtn}>
            Go to My Dashboard
          </Link>
          <Link href="/" className={outlineBtn}>
            Return to Home
          </Link>
        </div>
        <Link href="/support" className="font-label text-label-sm text-primary hover:underline">
          Need help? Contact FreshFly Support
        </Link>
      </div>
    </section>
  );
}

/** HTTP 500 — Unexpected server failure view. */
export function InternalServerErrorView({ onRetry }: { onRetry?: () => void }) {
  return (
    <section className="overflow-hidden rounded-lg border border-outline-variant bg-surface-container-low">
      <div className="flex items-center gap-2 border-b border-outline-variant bg-surface-container px-5 py-3">
        <span className="rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green">
          InternalServerErrorPage
        </span>
        <span className="font-body text-body-sm text-on-surface">
          HTTP 500 · Unexpected Server Failure
        </span>
      </div>

      <div className="mx-auto flex max-w-2xl flex-col items-center gap-5 p-8 text-center sm:p-14">
        <div className="flex size-14 items-center justify-center rounded-full border border-error/25 bg-error/10 text-error">
          <AlertCircle className="size-6" aria-hidden="true" />
        </div>
        <div className="flex flex-col items-center gap-2">
          <span className="rounded-sm bg-error/10 px-2.5 py-0.5 font-label text-label-sm text-error">
            Error 500
          </span>
          <h2 className="font-headline text-headline-sm text-deep-forest-green text-balance md:text-headline-lg">
            Something went wrong.
          </h2>
          <p className="font-body text-body-md text-on-surface-variant text-balance">
            We hit an unexpected issue while loading this page. Your cart and account information
            remain safe—please try again in a moment.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-3 pt-1">
          <RetryButton label="Retry" onRetry={onRetry} />
          <Link href="/" className={outlineBtn}>
            Back to Home
          </Link>
        </div>
        <Link href="/support" className="font-label text-label-sm text-primary hover:underline">
          Still seeing this? Contact Support
        </Link>
      </div>
    </section>
  );
}

/** HTTP 503 — Temporary service interruption view. */
export function ServiceUnavailableView({ onRetry }: { onRetry?: () => void }) {
  return (
    <section className="overflow-hidden rounded-lg border border-outline-variant bg-surface-container-low">
      <div className="flex items-center gap-2 border-b border-outline-variant bg-surface-container px-5 py-3">
        <span className="rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green">
          ServiceUnavailablePage
        </span>
        <span className="font-body text-body-sm text-on-surface">
          HTTP 503 · Temporary Service Interruption
        </span>
      </div>

      <div className="mx-auto flex max-w-2xl flex-col items-center gap-5 p-8 text-center sm:p-14">
        <div className="flex size-14 items-center justify-center rounded-full border border-outline-variant bg-accent/25 text-on-accent">
          <Clock className="size-6" aria-hidden="true" />
        </div>
        <div className="flex flex-col items-center gap-2">
          <span className="rounded-sm bg-accent/25 px-2.5 py-0.5 font-label text-label-sm text-on-accent">
            Error 503 · Temporarily Unavailable
          </span>
          <h2 className="font-headline text-headline-sm text-deep-forest-green text-balance md:text-headline-lg">
            FreshFly is temporarily unavailable.
          </h2>
          <p className="font-body text-body-md text-on-surface-variant text-balance">
            Our marketplace services are briefly unable to handle requests right now. We’re working
            to restore normal service—please check back shortly.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-3 pt-1">
          <RetryButton label="Retry" onRetry={onRetry} />
          <Link href="/" className={outlineBtn}>
            Return Home
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Full-page app error boundary fallback (used by `app/error.tsx`). */
export function GlobalErrorFallback({
  onRetry,
  className = "",
}: {
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <article
      className={`flex flex-col overflow-hidden rounded-lg border border-outline-variant bg-surface-container-low ${className}`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-outline-variant bg-surface-container px-4 py-2.5">
        <span className="rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green">
          GlobalErrorFallback
        </span>
        <span className="font-label text-label-sm text-on-surface">Full-Page App Boundary</span>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-7 text-center sm:p-10">
        <div className="flex size-12 items-center justify-center rounded-full border border-error/25 bg-error/10 text-error">
          <AlertTriangle className="size-5" aria-hidden="true" />
        </div>
        <div>
          <h2 className="font-headline text-title-md text-deep-forest-green text-balance sm:text-headline-sm">
            Unable to display this page
          </h2>
          <p className="mt-1.5 max-w-md font-body text-body-sm text-on-surface-variant text-balance">
            A rendering error interrupted the FreshFly view. Reloading usually clears this right
            away.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2.5 pt-1">
          <RetryButton
            label="Reload Page"
            onRetry={onRetry}
            className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-deep-forest-green px-4 font-label text-label-sm text-on-primary transition-colors hover:bg-primary focus-visible:outline-2 focus-visible:outline-forest"
          />
          <Link
            href="/"
            className="inline-flex h-9 items-center rounded-sm border border-outline-variant bg-surface px-4 font-label text-label-sm text-deep-forest-green transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-forest"
          >
            Return Home
          </Link>
        </div>
      </div>
    </article>
  );
}

/** Inline module boundary leaving surrounding content intact. */
export function SectionErrorFallback({
  title = "Couldn’t load recommendations",
  message = "This section failed to refresh. You can retry it without leaving the page.",
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col justify-between gap-4 rounded-lg border border-outline-variant bg-surface-container-low p-5 sm:flex-row sm:items-center">
      <div className="flex items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent/25 text-on-accent">
          <AlertCircle className="size-4" aria-hidden="true" />
        </div>
        <div>
          <h3 className="font-headline text-title-md text-deep-forest-green">{title}</h3>
          <p className="mt-0.5 font-body text-body-sm text-on-surface-variant">{message}</p>
        </div>
      </div>
      <RetryButton
        label="Retry Section"
        onRetry={onRetry}
        className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-sm border border-outline-variant bg-surface px-4 font-label text-label-sm text-deep-forest-green transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-forest"
      />
    </div>
  );
}

/** Missing dashboard route inside Customer, Store Manager, or Admin shell. */
export function DashboardSectionNotFoundView() {
  return (
    <section className="overflow-hidden rounded-lg border border-outline-variant bg-surface-container-low">
      <div className="flex items-center gap-2 border-b border-outline-variant bg-surface-container px-5 py-3">
        <span className="rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green">
          DashboardSectionNotFound
        </span>
        <span className="font-body text-body-sm text-on-surface">
          Customer, Store Manager &amp; Admin Shells
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12">
        <aside className="flex flex-col gap-3 bg-deep-forest-green p-5 text-on-primary md:col-span-3">
          <p className="font-label text-label-sm text-soft-lime">Dashboard Navigation</p>
          <nav className="flex flex-col gap-1" aria-label="Dashboard sections">
            <Link href="/dashboard" className="rounded-sm px-3 py-2 font-label text-label-md text-on-primary hover:bg-primary/40">
              Overview
            </Link>
            <Link href="/orders" className="rounded-sm px-3 py-2 font-label text-label-md text-on-primary hover:bg-primary/40">
              Orders
            </Link>
            <Link href="/wishlist" className="rounded-sm px-3 py-2 font-label text-label-md text-on-primary hover:bg-primary/40">
              Saved Items
            </Link>
            <Link href="/profile" className="rounded-sm px-3 py-2 font-label text-label-md text-on-primary hover:bg-primary/40">
              Profile &amp; Settings
            </Link>
          </nav>
        </aside>

        <div className="flex flex-col items-start justify-center gap-4 bg-surface p-8 sm:p-12 md:col-span-9">
          <span className="rounded-sm bg-surface-container px-2.5 py-0.5 font-label text-label-sm text-on-surface">
            Section Not Found
          </span>
          <h2 className="font-headline text-title-md text-deep-forest-green text-balance sm:text-headline-sm">
            This dashboard section doesn’t exist.
          </h2>
          <p className="max-w-xl font-body text-body-md text-on-surface-variant text-balance">
            The dashboard tab or record you requested isn’t available at this route. Use the
            sidebar or return to your overview to continue.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link href="/dashboard" className={primaryBtn}>
              Back to Overview
            </Link>
            <Link href="/support" className={outlineBtn}>
              Open Support
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Session expired + 3 companion authentication states. */
export function SessionExpiredView() {
  return (
    <section className="overflow-hidden rounded-lg border border-outline-variant bg-surface-container-low">
      <div className="flex items-center gap-2 border-b border-outline-variant bg-surface-container px-5 py-3">
        <span className="rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green">
          SessionExpiredPage
        </span>
        <span className="font-body text-body-sm text-on-surface">4 Auth &amp; Session States</span>
      </div>

      <div className="flex flex-col gap-6 p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 rounded-lg border border-outline-variant bg-surface p-6 sm:p-8 md:flex-row md:items-center">
          <div className="flex max-w-xl items-start gap-4">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-accent/25 text-on-accent">
              <Clock className="size-5" aria-hidden="true" />
            </div>
            <div>
              <span className="rounded-sm bg-accent/25 px-2 py-0.5 font-label text-label-sm text-on-accent">
                Session Expired
              </span>
              <h2 className="mt-2 font-headline text-title-md text-deep-forest-green text-balance sm:text-headline-sm">
                Your session has timed out.
              </h2>
              <p className="mt-1 font-body text-body-sm text-on-surface-variant text-balance">
                For your security, we signed you out after a period of inactivity. Sign back in to
                pick up where you left off.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <Link href="/login" className={primaryBtn}>
              Sign In Again
            </Link>
            <Link href="/" className={outlineBtn}>
              Return Home
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <article className="flex flex-col justify-between gap-4 rounded-lg border border-outline-variant bg-surface p-5">
            <div>
              <span className="rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                Login Required
              </span>
              <h3 className="mt-2 font-headline text-title-md text-deep-forest-green">
                Sign in to continue
              </h3>
              <p className="mt-1 font-body text-body-sm text-on-surface-variant">
                Viewing saved delivery addresses, order history, and checkout preferences requires
                an active FreshFly account.
              </p>
            </div>
            <Link href="/login" className="font-label text-label-sm text-primary hover:underline">
              Go to Sign In →
            </Link>
          </article>

          <article className="flex flex-col justify-between gap-4 rounded-lg border border-outline-variant bg-surface p-5">
            <div>
              <span className="rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                Role-Restricted
              </span>
              <h3 className="mt-2 font-headline text-title-md text-deep-forest-green">
                Different account needed
              </h3>
              <p className="mt-1 font-body text-body-sm text-on-surface-variant">
                This portal is reserved for Store Manager or Admin roles. Switch to an authorized
                account or return to your customer view.
              </p>
            </div>
            <Link href="/dashboard" className="font-label text-label-sm text-primary hover:underline">
              Back to Customer Dashboard →
            </Link>
          </article>

          <article className="flex flex-col justify-between gap-4 rounded-lg border border-outline-variant bg-surface p-5">
            <div>
              <span className="rounded-sm bg-accent/25 px-2 py-0.5 font-label text-label-sm text-on-accent">
                Auth Unavailable
              </span>
              <h3 className="mt-2 font-headline text-title-md text-deep-forest-green">
                Sign-in temporarily paused
              </h3>
              <p className="mt-1 font-body text-body-sm text-on-surface-variant">
                We couldn’t reach our authentication service right now. Your account is in good
                standing—please try again shortly.
              </p>
            </div>
            <RetryButton
              label="Retry Sign-In Check"
              className="inline-flex items-center gap-1.5 self-start font-label text-label-sm text-primary hover:underline disabled:opacity-60"
            />
          </article>
        </div>
      </div>
    </section>
  );
}

/** Offline & connectivity loss view. */
export function NetworkErrorView({ onRetry }: { onRetry?: () => void }) {
  return (
    <section className="overflow-hidden rounded-lg border border-outline-variant bg-surface-container-low">
      <div className="flex items-center justify-between gap-2 border-b border-outline-variant bg-surface-container px-5 py-3">
        <div className="flex items-center gap-2">
          <span className="rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green">
            NetworkErrorState
          </span>
          <span className="font-body text-body-sm text-on-surface">
            Offline &amp; Connectivity Loss
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-sm bg-accent/25 px-2 py-0.5 font-label text-label-sm text-on-accent">
          <span className="size-1.5 rounded-full bg-on-accent" aria-hidden="true" />
          Offline
        </span>
      </div>

      <div className="mx-auto flex max-w-2xl flex-col items-center gap-5 p-8 text-center sm:p-14">
        <div className="flex size-14 items-center justify-center rounded-full border border-outline-variant bg-accent/25 text-on-accent">
          <WifiOff className="size-6" aria-hidden="true" />
        </div>
        <div className="flex flex-col items-center gap-2">
          <span className="rounded-sm bg-accent/25 px-2.5 py-0.5 font-label text-label-sm text-on-accent">
            No Internet Connection
          </span>
          <h2 className="font-headline text-headline-sm text-deep-forest-green text-balance md:text-headline-lg">
            Connection lost.
          </h2>
          <p className="font-body text-body-md text-on-surface-variant text-balance">
            We can’t reach FreshFly right now because your device appears offline. Your current
            view stays open here so you won’t lose what you were reading while you reconnect.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-3 pt-1">
          <RetryButton label="Retry Connection" onRetry={onRetry} />
          <Link href="/" className={outlineBtn}>
            Back to Home
          </Link>
        </div>
      </div>
    </section>
  );
}
