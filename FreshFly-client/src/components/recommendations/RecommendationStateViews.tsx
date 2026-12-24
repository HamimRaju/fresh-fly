"use client";

import Link from "next/link";
import { AlertCircle, Check } from "lucide-react";
import type { RecommendationUiState } from "../../lib/ai-data";
import { Skeleton } from "../ui/Skeleton";
import { ProductCardSkeleton } from "../ui/Skeletons";

interface RecommendationStateViewsProps {
  uiState: RecommendationUiState;
  hasFilteredItems: boolean;
  onResetFilters: () => void;
  onResetState: () => void;
}

export function RecommendationStateViews({
  uiState,
  hasFilteredItems,
  onResetFilters,
  onResetState,
}: RecommendationStateViewsProps) {
  if (uiState === "cart-feedback") {
    return (
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex items-start justify-between gap-3 rounded-lg border border-primary/30 bg-primary-container p-4">
          <div className="flex items-start gap-2.5">
            <Check className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <p className="font-headline text-title-md text-deep-forest-green">Added to Cart</p>
              <p className="mt-0.5 font-body text-body-sm text-deep-forest-green">
                Local Ripened Avocados (500g pack) from Dhaka Fresh Market added at ৳225.
              </p>
            </div>
          </div>
          <Link
            href="/cart"
            className="shrink-0 rounded-sm bg-deep-forest-green px-3 py-1.5 font-label text-label-sm text-on-primary"
          >
            View Cart
          </Link>
        </div>

        <div className="flex items-start justify-between gap-3 rounded-lg border border-error/40 bg-surface-container-low p-4">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 size-5 shrink-0 text-error" aria-hidden="true" />
            <div>
              <p className="font-headline text-title-md text-error">Could not add to Cart</p>
              <p className="mt-0.5 font-body text-body-sm text-on-surface-variant">
                Farm Fresh Free-Range Eggs (6 pcs) just sold out at Sunrise Organic Mart. Try another
                store below.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onResetState}
            className="shrink-0 rounded-sm border border-outline-variant bg-surface px-3 py-1.5 font-label text-label-sm text-on-surface"
          >
            Retry
          </button>
        </div>
      </section>
    );
  }

  if (uiState === "loading") {
    return (
      <section className="flex flex-col gap-gutter-lg" aria-label="Loading recommendations">
        <div className="flex flex-col gap-3">
          <Skeleton className="h-5 w-48 rounded-sm" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <ProductCardSkeleton />
            <ProductCardSkeleton />
            <ProductCardSkeleton className="hidden lg:flex" />
          </div>
        </div>
      </section>
    );
  }

  if (uiState === "empty" || (uiState === "available" && !hasFilteredItems)) {
    return (
      <section className="flex flex-col items-start gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-8">
        <span className="rounded-sm bg-surface-container px-2.5 py-0.5 font-label text-label-sm text-on-surface">
          No Matches
        </span>
        <h2 className="font-headline text-headline-sm text-deep-forest-green">
          No relevant recommendations match your filters
        </h2>
        <p className="max-w-2xl font-body text-body-md text-on-surface-variant">
          No verified FreshFly products matched the selected budget, category, or store
          availability. Clear your filters to view all catalogue-matched alternatives.
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="rounded-sm bg-deep-forest-green px-4 py-2 font-label text-label-md text-on-primary transition-colors hover:bg-primary"
        >
          Clear Filters &amp; Show All
        </button>
      </section>
    );
  }

  if (uiState === "catalogue-unavailable") {
    return (
      <section className="flex flex-col items-start gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-8">
        <span className="rounded-sm bg-accent/25 px-2.5 py-0.5 font-label text-label-sm text-on-accent">
          Store Sync Paused
        </span>
        <h2 className="font-headline text-headline-sm text-deep-forest-green">
          Live store catalogue is temporarily unavailable
        </h2>
        <p className="max-w-2xl font-body text-body-md text-on-surface-variant">
          We only show recommendations backed by verified store pricing and stock. Live inventory
          sync is currently refreshing; check back in a moment.
        </p>
        <button
          type="button"
          onClick={onResetState}
          className="rounded-sm border border-outline-variant bg-surface px-4 py-2 font-label text-label-md text-deep-forest-green transition-colors hover:bg-primary-container"
        >
          Check Catalogue Again
        </button>
      </section>
    );
  }

  if (uiState === "error") {
    return (
      <section className="flex flex-col items-start gap-3 rounded-lg border border-error/40 bg-surface-container-low p-8">
        <span className="rounded-sm bg-error/10 px-2.5 py-0.5 font-label text-label-sm text-error">
          Service Error
        </span>
        <h2 className="font-headline text-headline-sm text-deep-forest-green">
          We couldn’t load product recommendations right now
        </h2>
        <p className="max-w-2xl font-body text-body-md text-on-surface-variant">
          A temporary connection issue prevented the recommendation service from responding. Your
          cart and current page remain unaffected.
        </p>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onResetState}
            className="rounded-sm bg-deep-forest-green px-4 py-2 font-label text-label-md text-on-primary transition-colors hover:bg-primary"
          >
            Retry Recommendations
          </button>
          <Link
            href="/shop"
            className="rounded-sm border border-outline-variant bg-surface px-4 py-2 font-label text-label-md text-on-surface transition-colors hover:bg-surface-container"
          >
            Browse Shop Catalogue
          </Link>
        </div>
      </section>
    );
  }

  if (uiState === "limit") {
    return (
      <section className="flex flex-col items-start gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-8">
        <span className="rounded-sm bg-accent/25 px-2.5 py-0.5 font-label text-label-sm text-on-accent">
          Daily AI Limit Reached
        </span>
        <h2 className="font-headline text-headline-sm text-deep-forest-green">
          Personalized AI recommendations are paused for today
        </h2>
        <p className="max-w-2xl font-body text-body-md text-on-surface-variant">
          You’ve reached your daily smart recommendation refresh limit. Standard category browsing,
          store filters, and product comparison remain available.
        </p>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/shop"
            className="rounded-sm bg-deep-forest-green px-4 py-2 font-label text-label-md text-on-primary transition-colors hover:bg-primary"
          >
            Browse Standard Catalogue
          </Link>
          <button
            type="button"
            onClick={onResetState}
            className="rounded-sm border border-outline-variant bg-surface px-4 py-2 font-label text-label-md text-on-surface transition-colors hover:bg-surface-container"
          >
            Return to Preview
          </button>
        </div>
      </section>
    );
  }

  return null;
}
