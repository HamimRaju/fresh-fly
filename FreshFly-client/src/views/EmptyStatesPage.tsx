"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, ShoppingBag } from "lucide-react";
import { cx } from "../lib/cx";
import { CompactEmptyState, EmptyState, PageEmptyState } from "../components/ui/EmptyState";

type EmptyModule = "all" | "variants" | "public" | "customer" | "manager" | "admin" | "ai";

const MODULE_TABS: { id: EmptyModule; label: string }[] = [
  { id: "all", label: "All Modules" },
  { id: "variants", label: "3 Core Variants" },
  { id: "public", label: "Public & Shop" },
  { id: "customer", label: "Customer" },
  { id: "manager", label: "Store Manager" },
  { id: "admin", label: "Admin" },
  { id: "ai", label: "AI Assistant" },
];

const primarySm =
  "inline-flex h-8 items-center rounded-sm bg-deep-forest-green px-3 font-label text-label-sm text-on-primary transition-colors hover:bg-primary focus-visible:outline-2 focus-visible:outline-forest";
const outlineSm =
  "inline-flex h-8 items-center rounded-sm border border-outline-variant bg-surface px-3 font-label text-label-sm text-deep-forest-green transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-forest";

/**
 * Stitch "FreshFly — Global Empty States System".
 * Interactive catalogue of reusable EmptyState variants and patterns across
 * every FreshFly module, linked to live Next.js routes.
 */
export function EmptyStatesPage() {
  const [activeMod, setActiveMod] = useState<EmptyModule>("all");
  const show = (mod: Exclude<EmptyModule, "all">) => activeMod === "all" || activeMod === mod;

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-gutter-xl px-gutter-md py-gutter-lg md:px-gutter-xl">
      {/* Page Intro & Module Filter */}
      <section className="flex flex-col gap-4 border-b border-outline-variant pb-gutter-md">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-label text-label-md text-primary">
                Step 48 · Global Empty States
              </span>
              <span className="rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                3 Reusable Variants
              </span>
            </div>
            <h1 className="font-headline text-headline-sm text-deep-forest-green text-balance md:text-headline-lg">
              Global Empty States Design
            </h1>
            <p className="max-w-3xl font-body text-body-md text-on-surface-variant text-balance">
              Purposeful empty states across FreshFly’s storefront, customer dashboard, store
              manager portal, admin console, and AI assistant—guiding users to the right next step
              without error-screen alarm.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link href="/loading-states" className={outlineSm}>
              Loading System
            </Link>
            <Link href="/shop" className={primarySm}>
              Back to Shop
            </Link>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Filter empty states by module"
          className="flex flex-wrap items-center gap-1 self-start rounded-sm border border-outline-variant bg-surface-container p-1"
        >
          {MODULE_TABS.map((tab) => {
            const active = activeMod === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveMod(tab.id)}
                className={cx(
                  "rounded-sm px-2.5 py-1 font-label text-label-sm transition-colors focus-visible:outline-2 focus-visible:outline-forest",
                  active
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

      {/* Three Core Visual Variants */}
      {show("variants") && (
        <section className="flex flex-col gap-4">
          <div>
            <h2 className="font-headline text-title-md text-deep-forest-green sm:text-headline-sm">
              Three Core Empty State Variants
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Compact for tables and inline sections, Standard for carts and lists, and Full-Page
              for major first-time experiences.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <article className="flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface-container-low p-4 lg:col-span-4">
              <span className="self-start rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                CompactEmptyState
              </span>
              <CompactEmptyState
                className="my-auto"
                icon={<Search className="size-4" aria-hidden="true" />}
                message="No matching items in this section."
                action={
                  <button
                    type="button"
                    className="font-label text-label-sm text-primary hover:underline"
                  >
                    Reset
                  </button>
                }
              />
            </article>

            <div className="lg:col-span-4">
              <EmptyState
                className="h-full border-solid"
                badge="EmptyState (Standard)"
                icon={<ShoppingBag className="size-5" aria-hidden="true" />}
                title="Your cart is empty"
                description="Browse fresh produce, dairy, and pantry staples from local FreshFly stores."
                action={
                  <Link href="/shop" className={primarySm}>
                    Start Shopping
                  </Link>
                }
                secondaryAction={
                  <Link href="/assistant" className={outlineSm}>
                    Ask Assistant
                  </Link>
                }
              />
            </div>

            <div className="lg:col-span-4">
              <PageEmptyState
                className="h-full"
                badge="PageEmptyState (Full-Page)"
                image="/stitch/promo-basket.jpg"
                imageAlt="Fresh grocery basket"
                title="Set up your FreshFly store"
                description="Add your store profile, delivery hours, and opening inventory to start receiving local orders."
                action={
                  <Link href="/store-manager/my-store" className={primarySm}>
                    Set Up Your Store
                  </Link>
                }
              />
            </div>
          </div>
        </section>
      )}

      {/* Public Website Empty States */}
      {show("public") && (
        <section className="flex flex-col gap-4">
          <div>
            <h2 className="font-headline text-title-md text-deep-forest-green sm:text-headline-sm">
              Public Website &amp; Shop Empty States
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Search, category, filter, product review, and temporary catalogue unavailability
              states.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <article className="flex flex-col justify-between gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
              <div>
                <span className="rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                  Shop Search
                </span>
                <h3 className="mt-2 font-headline text-title-md text-deep-forest-green">
                  No products found for “truffle oil”
                </h3>
                <p className="mt-1 font-body text-body-sm text-on-surface-variant">
                  Try checking the spelling or clearing your search term to browse all available
                  groceries.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href="/shop" className={primarySm}>
                  Clear Search
                </Link>
                <Link href="/shop" className={outlineSm}>
                  Browse All Products
                </Link>
              </div>
            </article>

            <article className="flex flex-col justify-between gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
              <div>
                <span className="rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                  Active Filters / Category
                </span>
                <h3 className="mt-2 font-headline text-title-md text-deep-forest-green">
                  No products match your filters
                </h3>
                <p className="mt-1 font-body text-body-sm text-on-surface-variant">
                  This category or price filter currently has no matching store listings.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href="/shop" className={primarySm}>
                  Clear Filters
                </Link>
                <Link href="/#categories" className={outlineSm}>
                  Explore Categories
                </Link>
              </div>
            </article>

            <article className="flex flex-col justify-between gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
              <div>
                <span className="rounded-sm bg-accent/25 px-2 py-0.5 font-label text-label-sm text-on-accent">
                  Catalogue Temporarily Unavailable
                </span>
                <h3 className="mt-2 font-headline text-title-md text-deep-forest-green">
                  Live catalogue is refreshing
                </h3>
                <p className="mt-1 font-body text-body-sm text-on-surface-variant">
                  Store inventory is temporarily unavailable. Retry in a moment to view live prices.
                </p>
              </div>
              <button type="button" className={cx(outlineSm, "self-start")}>
                Retry
              </button>
            </article>

            <article className="flex flex-col justify-between gap-2 rounded-lg border border-outline-variant bg-surface-container-low p-4 md:col-span-2 lg:col-span-3">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <span className="rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                    Product Details · Reviews &amp; Related
                  </span>
                  <p className="mt-1.5 font-body text-body-sm text-on-surface">
                    <strong>No customer reviews yet</strong> — Verified buyers can share a review
                    after delivery. &nbsp;|&nbsp; <strong>No related products available</strong> in
                    this store.
                  </p>
                </div>
                <Link href="/shop" className={cx(outlineSm, "shrink-0 self-start sm:self-auto")}>
                  Browse Shop
                </Link>
              </div>
            </article>
          </div>
        </section>
      )}

      {/* Customer Dashboard Empty States */}
      {show("customer") && (
        <section className="flex flex-col gap-4">
          <div>
            <h2 className="font-headline text-title-md text-deep-forest-green sm:text-headline-sm">
              Customer Dashboard Empty States
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Cart, Orders, Wishlist, Support, and Shopping Lists with helpful next actions.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <article className="flex flex-col justify-between gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
              <div>
                <span className="rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green">
                  Cart · Empty / Post-Checkout
                </span>
                <h3 className="mt-2 font-headline text-title-md text-deep-forest-green">
                  No items in your cart
                </h3>
                <p className="mt-1 font-body text-body-sm text-on-surface-variant text-balance">
                  Whether you just completed checkout or haven’t added groceries yet, explore fresh
                  local listings to begin.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href="/shop" className={primarySm}>
                  Start Shopping
                </Link>
                <Link href="/orders" className={outlineSm}>
                  View Orders
                </Link>
              </div>
            </article>

            <article className="flex flex-col justify-between gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
              <div>
                <span className="rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                  Orders · First-Time or Filtered
                </span>
                <h3 className="mt-2 font-headline text-title-md text-deep-forest-green">
                  No orders found
                </h3>
                <p className="mt-1 font-body text-body-sm text-on-surface-variant">
                  You haven’t placed an order matching this filter yet. Clear filters or start your
                  first grocery order.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href="/orders" className={outlineSm}>
                  Clear Filters
                </Link>
                <Link href="/shop" className={primarySm}>
                  Explore Products
                </Link>
              </div>
            </article>

            <article className="flex flex-col justify-between gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
              <div>
                <span className="rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                  Wishlist &amp; Support &amp; Lists
                </span>
                <h3 className="mt-2 font-headline text-title-md text-deep-forest-green">
                  No saved products or lists yet
                </h3>
                <p className="mt-1 font-body text-body-sm text-on-surface-variant">
                  Save favourite groceries to your wishlist, create a weekly shopping list, or open
                  a support ticket if you need help.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href="/meal-planner" className={primarySm}>
                  Create Shopping List
                </Link>
                <Link href="/support" className={outlineSm}>
                  Contact Support
                </Link>
              </div>
            </article>
          </div>
        </section>
      )}

      {/* Store Manager Empty States */}
      {show("manager") && (
        <section className="flex flex-col gap-4">
          <div>
            <h2 className="font-headline text-title-md text-deep-forest-green sm:text-headline-sm">
              Store Manager Empty States
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Store setup, product catalogue, low-stock alerts, orders, transactions, and support
              states with role-appropriate actions.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <article className="flex flex-col justify-between gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
              <div>
                <span className="rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green">
                  Store Inventory
                </span>
                <h3 className="mt-2 font-headline text-title-md text-deep-forest-green">
                  Your store has no products yet
                </h3>
                <p className="mt-1 font-body text-body-sm text-on-surface-variant">
                  Add your first grocery listing with pricing, stock quantity, and unit size to
                  appear in FreshFly search.
                </p>
              </div>
              <Link href="/store-manager/products/new" className={cx(primarySm, "self-start")}>
                Add Your First Product
              </Link>
            </article>

            <article className="flex flex-col justify-between gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
              <div>
                <span className="rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                  Low-Stock &amp; Search
                </span>
                <h3 className="mt-2 font-headline text-title-md text-deep-forest-green">
                  No low-stock products
                </h3>
                <p className="mt-1 font-body text-body-sm text-on-surface-variant">
                  All active items in your store are stocked above the alert threshold, or no items
                  matched your search.
                </p>
              </div>
              <Link href="/store-manager/products" className={cx(outlineSm, "self-start")}>
                View All Products
              </Link>
            </article>

            <article className="flex flex-col justify-between gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
              <div>
                <span className="rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                  Orders, Sales &amp; Tickets
                </span>
                <h3 className="mt-2 font-headline text-title-md text-deep-forest-green">
                  No orders or payouts recorded
                </h3>
                <p className="mt-1 font-body text-body-sm text-on-surface-variant">
                  New customer orders, sales transactions, and support tickets will appear here once
                  your store is active.
                </p>
              </div>
              <Link href="/store-manager/my-store" className={cx(outlineSm, "self-start")}>
                Review Store Status
              </Link>
            </article>
          </div>
        </section>
      )}

      {/* Admin Dashboard Empty States */}
      {show("admin") && (
        <section className="flex flex-col gap-4">
          <div>
            <h2 className="font-headline text-title-md text-deep-forest-green sm:text-headline-sm">
              Admin Dashboard Empty States
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant text-balance">
              Clearly distinguishing empty datasets, zero search results, empty date ranges, and
              temporarily unavailable data.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <article className="flex flex-col justify-between gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
              <div>
                <span className="rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                  Empty Dataset
                </span>
                <h3 className="mt-2 font-headline text-title-md text-deep-forest-green">
                  No stores registered yet
                </h3>
                <p className="mt-1 font-body text-body-sm text-on-surface-variant">
                  No stores, managers, or customer accounts exist in this environment yet.
                </p>
              </div>
              <Link href="/admin/stores" className={cx(primarySm, "self-start")}>
                Review Onboarding
              </Link>
            </article>

            <article className="flex flex-col justify-between gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
              <div>
                <span className="rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                  No Search Results
                </span>
                <h3 className="mt-2 font-headline text-title-md text-deep-forest-green">
                  No matching records
                </h3>
                <p className="mt-1 font-body text-body-sm text-on-surface-variant">
                  No customers, orders, or support tickets matched your current query.
                </p>
              </div>
              <button type="button" className={cx(outlineSm, "self-start")}>
                Clear Search
              </button>
            </article>

            <article className="flex flex-col justify-between gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
              <div>
                <span className="rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                  Empty Date Range
                </span>
                <h3 className="mt-2 font-headline text-title-md text-deep-forest-green">
                  No data for selected period
                </h3>
                <p className="mt-1 font-body text-body-sm text-on-surface-variant">
                  No transactions or analytics events were recorded between these dates.
                </p>
              </div>
              <button type="button" className={cx(outlineSm, "self-start")}>
                Reset Date Range
              </button>
            </article>

            <article className="flex flex-col justify-between gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
              <div>
                <span className="rounded-sm bg-accent/25 px-2 py-0.5 font-label text-label-sm text-on-accent">
                  Temporarily Unavailable
                </span>
                <h3 className="mt-2 font-headline text-title-md text-deep-forest-green">
                  Reporting feed paused
                </h3>
                <p className="mt-1 font-body text-body-sm text-on-surface-variant">
                  Marketplace analytics are temporarily unavailable. This is not an empty dataset.
                </p>
              </div>
              <button type="button" className={cx(outlineSm, "self-start")}>
                Retry Sync
              </button>
            </article>
          </div>
        </section>
      )}

      {/* AI Assistant Empty States */}
      {show("ai") && (
        <section className="flex flex-col gap-4">
          <div>
            <h2 className="font-headline text-title-md text-deep-forest-green sm:text-headline-sm">
              AI Assistant Empty States
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              First-time chat, empty meal plans, ungenerated shopping lists, and unmatched
              ingredients (<code className="rounded-sm bg-surface-container px-1 py-0.5 text-xs">NoCatalogueMatch</code>).
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <article className="flex flex-col justify-between gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
              <div>
                <span className="rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green">
                  First-Time Chat
                </span>
                <h3 className="mt-2 font-headline text-title-md text-deep-forest-green">
                  What are you shopping for today?
                </h3>
                <p className="mt-1 font-body text-body-sm text-on-surface-variant">
                  Start with a prompt to discover FreshFly groceries or plan meals.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Link
                  href="/assistant"
                  className="rounded-sm border border-outline-variant bg-surface px-2.5 py-1 font-label text-label-sm text-deep-forest-green hover:bg-primary-container"
                >
                  Healthy breakfast ideas
                </Link>
                <Link
                  href="/assistant"
                  className="rounded-sm border border-outline-variant bg-surface px-2.5 py-1 font-label text-label-sm text-deep-forest-green hover:bg-primary-container"
                >
                  Groceries under ৳2,000
                </Link>
              </div>
            </article>

            <article className="flex flex-col justify-between gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
              <div>
                <span className="rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                  Meal Plan &amp; Lists
                </span>
                <h3 className="mt-2 font-headline text-title-md text-deep-forest-green">
                  No meal plan or saved lists
                </h3>
                <p className="mt-1 font-body text-body-sm text-on-surface-variant">
                  Generate a multi-day meal plan or convert ingredients into a saved shopping list.
                </p>
              </div>
              <Link href="/meal-planner" className={cx(primarySm, "self-start")}>
                Open Meal Planner
              </Link>
            </article>

            <article className="flex flex-col justify-between gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
              <div>
                <span className="rounded-sm bg-accent/25 px-2 py-0.5 font-label text-label-sm text-on-accent">
                  NoCatalogueMatch
                </span>
                <h3 className="mt-2 font-headline text-title-md text-deep-forest-green">
                  No FreshFly listing matched
                </h3>
                <p className="mt-1 font-body text-body-sm text-on-surface-variant">
                  This recipe ingredient has no exact store match. Select a substitute manually in
                  the shop.
                </p>
              </div>
              <Link href="/shop" className={cx(outlineSm, "self-start")}>
                Select Manually
              </Link>
            </article>
          </div>
        </section>
      )}
    </main>
  );
}
