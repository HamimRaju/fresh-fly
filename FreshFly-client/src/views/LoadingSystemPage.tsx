"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ButtonLoading,
  CartSkeleton,
  CheckoutSkeleton,
  DashboardOverviewSkeleton,
  PageLoading,
  ProductDetailsSkeleton,
  ProfileSettingsSkeleton,
  RouteLoading,
  SectionSkeleton,
  ShopPageSkeleton,
  TableSkeleton,
} from "../components/ui/Skeletons";
import { Skeleton } from "../components/ui/Skeleton";

const SECTION_LINKS = [
  { href: "#sec-global", label: "Global & Controls" },
  { href: "#sec-shop", label: "Shop & Product Details" },
  { href: "#sec-dashboards", label: "Role Dashboards" },
  { href: "#sec-checkout", label: "Cart, Checkout & Orders" },
  { href: "#sec-tables", label: "Tables, Charts & Settings" },
];

/**
 * Stitch "FreshFly — Global Loading & Skeleton Screens".
 * Interactive catalogue of the zero-layout-shift skeleton components exported
 * from `src/components/ui/Skeletons.tsx`.
 */
export function LoadingSystemPage() {
  const [paused, setPaused] = useState(false);

  return (
    <div className="flex flex-1 flex-col">
      <RouteLoading paused={paused} />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-gutter-xl px-gutter-md py-gutter-lg md:px-gutter-xl">
        {/* Page Intro & Quick Jump */}
        <section className="flex flex-col gap-4 border-b border-outline-variant pb-gutter-md">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-label text-label-md text-primary">
                  Step 47 · System-Wide Loading States
                </span>
                <span className="rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                  Zero Layout Shift
                </span>
              </div>
              <h1 className="font-headline text-headline-sm text-deep-forest-green text-balance md:text-headline-lg">
                Global Loading &amp; Skeleton Screens
              </h1>
              <p className="max-w-3xl font-body text-body-md text-on-surface-variant text-balance">
                Reusable loading patterns across FreshFly’s storefront, dashboards, checkout, and
                tables—preserving exact dimensions while data loads.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setPaused((v) => !v)}
                className="inline-flex h-9 items-center rounded-sm border border-outline-variant bg-surface px-3 font-label text-label-md text-deep-forest-green transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-forest"
              >
                {paused ? "Resume Pulse" : "Pause Pulse"}
              </button>
              <Link
                href="/empty-states"
                className="inline-flex h-9 items-center rounded-sm border border-outline-variant bg-surface px-3 font-label text-label-md text-deep-forest-green transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-forest"
              >
                Empty States
              </Link>
              <Link
                href="/shop"
                className="inline-flex h-9 items-center rounded-sm border border-outline-variant bg-surface-container-low px-3 font-label text-label-md text-on-surface transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-forest"
              >
                Back to Shop
              </Link>
            </div>
          </div>

          <nav aria-label="Skeleton sections" className="flex flex-wrap gap-1.5">
            {SECTION_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="rounded-sm border border-outline-variant bg-surface-container-low px-3 py-1.5 font-label text-label-sm text-deep-forest-green hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-forest"
              >
                {link.label}
              </a>
            ))}
          </nav>
        </section>

        {/* Global, Button, Modal & Form Loading */}
        <section id="sec-global" className="flex flex-col gap-4">
          <div>
            <h2 className="font-headline text-headline-sm text-deep-forest-green">
              Global, Button, Modal &amp; Form Loading
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Minimal initial app shell, inline button spinners, and localized drawer/form
              placeholders.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <article className="flex min-h-[12rem] flex-col gap-3 rounded-xl border border-outline-variant bg-surface-container-low p-5">
              <span className="self-start rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                PageLoading
              </span>
              <PageLoading paused={paused} className="min-h-0 flex-1 py-2" />
            </article>

            <article className="flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface-container-low p-5">
              <span className="self-start rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                ButtonLoading &amp; Form
              </span>
              <div className="flex flex-wrap items-center gap-2.5">
                <ButtonLoading label="Adding to Cart..." paused={paused} />
                <ButtonLoading label="Saving Changes..." variant="outline" paused={paused} />
              </div>
              <div
                aria-hidden="true"
                className="mt-1 flex flex-col gap-2 rounded-lg border border-outline-variant bg-surface p-3"
              >
                <Skeleton
                  className="h-3 w-28 rounded-sm"
                  style={paused ? { animationPlayState: "paused" } : undefined}
                />
                <Skeleton
                  className="h-9 w-full rounded-sm"
                  style={paused ? { animationPlayState: "paused" } : undefined}
                />
                <Skeleton
                  className="h-9 w-32 rounded-sm bg-surface-container-high"
                  style={paused ? { animationPlayState: "paused" } : undefined}
                />
              </div>
            </article>

            <article className="flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface-container-low p-5">
              <span className="self-start rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                Modal / Drawer &amp; Auth
              </span>
              <SectionSkeleton paused={paused} />
            </article>
          </div>
        </section>

        {/* Shop & Product Details Skeletons */}
        <section id="sec-shop" className="flex flex-col gap-4">
          <div>
            <h2 className="font-headline text-headline-sm text-deep-forest-green">
              Shop &amp; Product Details Skeletons
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Consistent card dimensions, sidebar filters, and gallery placeholders matching
              FreshFly Shop and Product Details.
            </p>
          </div>

          <ShopPageSkeleton cards={3} paused={paused} />
          <div className="flex flex-col gap-3">
            <span className="self-start rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green">
              ProductDetailsSkeleton
            </span>
            <ProductDetailsSkeleton paused={paused} />
          </div>
        </section>

        {/* Role-Specific Dashboard Skeletons */}
        <section id="sec-dashboards" className="flex flex-col gap-4">
          <div>
            <h2 className="font-headline text-title-md text-deep-forest-green sm:text-headline-sm">
              Role-Specific Dashboard Skeletons
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Preserving metric rows, analytics charts, and recent activity tables across Customer,
              Store Manager, and Admin portals.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <DashboardOverviewSkeleton role="customer" paused={paused} />
            <DashboardOverviewSkeleton role="manager" paused={paused} />
            <DashboardOverviewSkeleton role="admin" paused={paused} />
          </div>
        </section>

        {/* Cart, Checkout & Order Skeletons */}
        <section id="sec-checkout" className="flex flex-col gap-4">
          <div>
            <h2 className="font-headline text-headline-sm text-deep-forest-green">
              Cart, Checkout &amp; Order Skeletons
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Structured placeholders for cart rows, delivery address, payment options, and order
              timelines—never showing fake payment success states.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <article className="flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface-container-low p-5">
              <span className="self-start rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                CartSkeleton
              </span>
              <CartSkeleton rows={2} paused={paused} />
            </article>

            <article className="flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface-container-low p-5">
              <span className="self-start rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                CheckoutSkeleton &amp; OrderDetailsSkeleton
              </span>
              <CheckoutSkeleton paused={paused} />
            </article>
          </div>
        </section>

        {/* Tables, Feeds & Settings Skeletons */}
        <section id="sec-tables" className="flex flex-col gap-4">
          <div>
            <h2 className="font-headline text-headline-sm text-deep-forest-green">
              Tables, Feeds &amp; Settings Skeletons
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Realistic column proportions and row heights for orders, transactions, activity feeds,
              and profile settings.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <article className="flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface-container-low p-5 lg:col-span-7">
              <div className="flex items-center justify-between">
                <span className="rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                  TableSkeleton
                </span>
                <Skeleton
                  className="h-8 w-40 rounded-sm"
                  style={paused ? { animationPlayState: "paused" } : undefined}
                />
              </div>
              <TableSkeleton rows={3} cols={4} paused={paused} />
            </article>

            <article className="flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface-container-low p-5 lg:col-span-5">
              <span className="self-start rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                Profile, Settings &amp; Feed
              </span>
              <ProfileSettingsSkeleton paused={paused} />
            </article>
          </div>
        </section>
      </main>
    </div>
  );
}
