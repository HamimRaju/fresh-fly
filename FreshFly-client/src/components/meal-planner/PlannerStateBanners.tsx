"use client";

import Link from "next/link";
import { AlertCircle, Check } from "lucide-react";
import type { PlanUiState } from "../../lib/ai-data";
import { Skeleton } from "../ui/Skeleton";

interface PlannerStateBannersProps {
  state: PlanUiState;
  addedDetail: string;
  onResetState: () => void;
}

export function PlannerStateBanners({
  state,
  addedDetail,
  onResetState,
}: PlannerStateBannersProps) {
  return (
    <>
      {state === "list-saved" && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary-container p-4 text-deep-forest-green"
        >
          <div className="flex items-center gap-2.5">
            <Check className="size-5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <p className="font-headline text-title-md text-deep-forest-green">
                Shopping list saved
              </p>
              <p className="font-body text-body-sm text-deep-forest-green">
                “Week of Dec 21 — Family Plan” was saved to your Saved Lists below.
              </p>
            </div>
          </div>
          <a
            href="#saved-lists-section"
            className="rounded-sm border border-outline-variant bg-surface-container-low px-3 py-1.5 font-label text-label-sm text-deep-forest-green"
          >
            View Saved Lists
          </a>
        </div>
      )}

      {state === "added-to-cart" && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary-container p-4 text-deep-forest-green"
        >
          <div className="flex items-center gap-2.5">
            <Check className="size-5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <p className="font-headline text-title-md text-deep-forest-green">
                Available items added to Cart
              </p>
              <p className="font-body text-body-sm text-deep-forest-green">{addedDetail}</p>
            </div>
          </div>
          <Link
            href="/cart"
            className="rounded-sm bg-deep-forest-green px-3 py-1.5 font-label text-label-sm text-on-primary hover:bg-primary"
          >
            Open Cart
          </Link>
        </div>
      )}

      {state === "ai-error" && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-error/40 bg-surface-container-low p-4"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 size-5 shrink-0 text-error" aria-hidden="true" />
            <div>
              <p className="font-headline text-title-md text-error">
                AI planning service temporarily unavailable
              </p>
              <p className="font-body text-body-sm text-on-surface-variant">
                We couldn’t generate a new meal plan right now. Your existing meals and saved lists
                remain intact.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onResetState}
            className="rounded-sm bg-deep-forest-green px-3 py-1.5 font-label text-label-sm text-on-primary hover:bg-primary"
          >
            Retry Generation
          </button>
        </div>
      )}

      {state === "ai-limit" && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-accent/25 p-4 text-on-accent"
        >
          <div>
            <p className="font-headline text-title-md text-on-accent">
              Daily AI meal generation limit reached
            </p>
            <p className="font-body text-body-sm text-on-accent">
              You can still edit meals manually, adjust shopping list quantities, and add matched
              FreshFly products to your cart.
            </p>
          </div>
          <button
            type="button"
            onClick={onResetState}
            className="rounded-sm border border-outline-variant bg-surface-container-low px-3 py-1.5 font-label text-label-sm text-deep-forest-green"
          >
            Continue Editing
          </button>
        </div>
      )}

      {state === "generating-plan" && (
        <section className="flex flex-col gap-4 rounded-lg border border-outline-variant bg-surface-container-low p-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-sm bg-primary-container px-2.5 py-0.5 font-label text-label-sm text-deep-forest-green">
              Generating Meal Plan
            </span>
            <span className="font-body text-body-sm text-on-surface-variant">
              Drafting 7 days of balanced meals within your budget...
            </span>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-48 rounded-sm" />
            <Skeleton className="h-48 rounded-sm" />
            <Skeleton className="hidden h-48 rounded-sm sm:block" />
            <Skeleton className="hidden h-48 rounded-sm lg:block" />
          </div>
        </section>
      )}

      {state === "empty-plan" && (
        <section className="flex flex-col items-start gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-8">
          <span className="rounded-sm bg-surface-container px-2.5 py-0.5 font-label text-label-sm text-on-surface">
            Empty Plan
          </span>
          <h2 className="font-headline text-headline-sm text-deep-forest-green">
            No meals planned for this week yet
          </h2>
          <p className="max-w-2xl font-body text-body-sm text-on-surface-variant">
            Use the generator above to draft a 3-to-7 day meal plan tailored to your servings and
            budget, then convert its ingredients into a FreshFly shopping list.
          </p>
          <button
            type="button"
            onClick={onResetState}
            className="rounded-sm bg-deep-forest-green px-4 py-2 font-label text-label-md text-on-primary transition-colors hover:bg-primary"
          >
            Generate Sample 7-Day Plan
          </button>
        </section>
      )}

      {state === "generating-list" && (
        <section className="flex flex-col gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-sm bg-primary-container px-2.5 py-0.5 font-label text-label-sm text-deep-forest-green">
              Generating Shopping List
            </span>
            <span className="font-body text-body-sm text-on-surface-variant">
              Aggregating meal ingredients and matching against live FreshFly store listings...
            </span>
          </div>
          <Skeleton className="h-12 rounded-sm" />
          <Skeleton className="h-12 rounded-sm" />
          <Skeleton className="h-12 rounded-sm" />
        </section>
      )}
    </>
  );
}
