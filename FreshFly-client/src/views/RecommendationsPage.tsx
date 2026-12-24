"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { RefreshCw, ShoppingCart } from "lucide-react";
import {
  DEFAULT_COMPARE_IDS,
  RECOMMENDATION_CONTEXT_COPY,
  RECOMMENDATION_ITEMS,
  type RecommendationContext,
  type RecommendationItem,
  type RecommendationSectionKey,
  type RecommendationUiState,
} from "../lib/ai-data";
import { useCart } from "../lib/cart-context";
import { formatPrice, PRODUCTS } from "../lib/shop-data";
import { cx } from "../lib/cx";
import { CustomerToast } from "../components/customer/CustomerToast";
import { RecommendationControls } from "../components/recommendations/RecommendationControls";
import { ProductComparisonPanel } from "../components/recommendations/ProductComparisonPanel";
import { RecommendationCard } from "../components/recommendations/RecommendationCard";
import { RecommendationStateViews } from "../components/recommendations/RecommendationStateViews";

const CONTEXT_TABS: { id: RecommendationContext; label: string }[] = [
  { id: "pdp", label: "Product Details" },
  { id: "shop", label: "Shop Page" },
  { id: "assistant", label: "AI Assistant" },
];

const UI_STATE_TABS: { id: RecommendationUiState; label: string }[] = [
  { id: "available", label: "Available" },
  { id: "loading", label: "Loading" },
  { id: "empty", label: "No Recommendations" },
  { id: "catalogue-unavailable", label: "Catalogue Unavailable" },
  { id: "error", label: "Service Error" },
  { id: "limit", label: "AI Limit Reached" },
  { id: "out-of-stock", label: "Out of Stock" },
  { id: "price-changed", label: "Price Changed" },
  { id: "cart-feedback", label: "Cart Success / Error" },
];

const SECTIONS: {
  key: RecommendationSectionKey;
  title: string;
  subtitle: string;
  badge?: string;
}[] = [
  {
    key: "similar",
    title: "Similar Products",
    subtitle:
      "Matched by category and produce type to Organic Hass Avocados across FreshFly stores.",
  },
  {
    key: "budget",
    title: "Budget-Friendly Alternatives",
    subtitle: "Lower-priced listings from verified stores with clear savings compared to ৳290.",
  },
  {
    key: "together",
    title: "Frequently Bought Together",
    subtitle: "Complementary groceries commonly paired in recent FreshFly orders.",
  },
  {
    key: "meal",
    title: "Meal-Based Suggestions",
    badge: "Avocado & Egg Breakfast",
    subtitle: "Catalogue-verified ingredients that pair with avocados for a quick morning meal.",
  },
];

/**
 * Stitch "FreshFly — Product Recommendations & Alternatives".
 * Phase-1 interactive recommendation & comparison workspace backed by CartProvider.
 */
export function RecommendationsPage() {
  const { count: cartCount, addItem } = useCart();

  const [context, setContext] = useState<RecommendationContext>("pdp");
  const [uiState, setUiState] = useState<RecommendationUiState>("available");
  const [budget, setBudget] = useState("all");
  const [category, setCategory] = useState("all");
  const [store, setStore] = useState("all");
  const [inStockOnly, setInStockOnly] = useState(true);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => new Set());
  const [lastDismissedId, setLastDismissedId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>(DEFAULT_COMPARE_IDS);
  const [banner, setBanner] = useState<{ msg: string; canUndo: boolean } | null>(null);

  const anchorImage = PRODUCTS.find((p) => p.id === "avocado")?.image ?? "/stitch/cat-fruits.jpg";

  const filteredItems = useMemo(() => {
    return RECOMMENDATION_ITEMS.filter((item) => {
      if (dismissedIds.has(item.id)) return false;
      if (budget !== "all" && item.price > Number(budget)) return false;
      if (category !== "all" && item.category !== category) return false;
      if (store !== "all" && item.store !== store) return false;
      if (inStockOnly && uiState !== "out-of-stock" && item.outOfStock) return false;
      return true;
    });
  }, [dismissedIds, budget, category, store, inStockOnly, uiState]);

  const compareItems = useMemo(
    () => RECOMMENDATION_ITEMS.filter((p) => compareIds.includes(p.id)),
    [compareIds],
  );

  const togetherItems = useMemo(
    () => RECOMMENDATION_ITEMS.filter((p) => p.section === "together"),
    [],
  );
  const togetherTotal = togetherItems.reduce((sum, item) => sum + item.price, 0);

  function handleUiStateChange(next: RecommendationUiState) {
    setUiState(next);
    if (next === "out-of-stock") {
      setInStockOnly(false);
    }
  }

  function handleQuickAdd(item: RecommendationItem) {
    if (uiState === "out-of-stock" && item.outOfStock) return;
    addItem(item.productId);
    setBanner({
      msg: "Added to your FreshFly cart.",
      canUndo: false,
    });
  }

  function handleAddTogetherBundle() {
    for (const item of togetherItems) {
      addItem(item.productId);
    }
    setBanner({
      msg: `Added ${togetherItems.length} Frequently Bought Together items (${formatPrice(togetherTotal)}) to your cart.`,
      canUndo: false,
    });
  }

  function handleDismiss(item: RecommendationItem) {
    setDismissedIds((prev) => new Set(prev).add(item.id));
    setLastDismissedId(item.id);
    setBanner({
      msg: `Hidden "${item.name}" from recommendations.`,
      canUndo: true,
    });
  }

  function handleUndoDismiss() {
    if (!lastDismissedId) return;
    setDismissedIds((prev) => {
      const next = new Set(prev);
      next.delete(lastDismissedId);
      return next;
    });
    setLastDismissedId(null);
    setBanner(null);
  }

  function handleToggleCompare(id: string) {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      const next = prev.length >= 3 ? prev.slice(1) : prev;
      return [...next, id];
    });
  }

  function handleResetFilters() {
    setBudget("all");
    setCategory("all");
    setStore("all");
    setInStockOnly(true);
    setDismissedIds(new Set());
    setUiState("available");
  }

  const showWorkspace =
    (uiState === "available" && filteredItems.length > 0) ||
    uiState === "out-of-stock" ||
    uiState === "price-changed" ||
    uiState === "cart-feedback";

  const showControls = !["loading", "catalogue-unavailable", "error", "limit"].includes(uiState);
  const ctxCopy = RECOMMENDATION_CONTEXT_COPY[context];

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-gutter-lg px-gutter-md py-gutter-lg md:px-gutter-xl">
      {/* Page Intro & Context Switcher */}
      <section className="flex flex-col gap-gutter-md border-b border-outline-variant pb-gutter-md">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-label text-label-md text-primary">
                Reusable Recommendation System
              </span>
              <span className="rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green">
                Smart Recommendations
              </span>
              <span className="rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                Catalogue-Verified
              </span>
            </div>
            <h1 className="font-headline text-headline-sm text-deep-forest-green md:text-headline-lg">
              Product Recommendations &amp; Alternatives
            </h1>
            <p className="font-body text-body-md text-on-surface-variant text-balance">
              Modular recommendation sections, side-by-side comparison panels, and resilient states
              designed for Shop, Product Details, and the AI Shopping Assistant.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-3 self-start lg:self-auto">
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">
                Placement Context
              </span>
              <div
                role="tablist"
                aria-label="Placement context"
                className="flex flex-wrap items-center gap-1 rounded-sm border border-outline-variant bg-surface-container p-1"
              >
                {CONTEXT_TABS.map((tab) => {
                  const active = context === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setContext(tab.id)}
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
            </div>

            <Link
              href="/assistant"
              className="inline-flex h-9 items-center rounded-sm border border-outline-variant bg-surface px-3 font-label text-label-md text-deep-forest-green transition-colors hover:bg-primary-container"
            >
              AI Assistant
            </Link>
            <Link
              href="/shop"
              className="inline-flex h-9 items-center rounded-sm border border-outline-variant bg-surface-container-low px-3 font-label text-label-md text-on-surface transition-colors hover:bg-surface"
            >
              Back to Shop
            </Link>
            <Link
              href="/cart"
              aria-label={`View shopping cart, ${cartCount} items`}
              className="inline-flex h-9 items-center gap-2 rounded-sm bg-deep-forest-green px-3 font-label text-label-md text-on-primary transition-colors hover:bg-primary"
            >
              <ShoppingCart className="size-4" aria-hidden="true" />
              <span className="tabular-nums">{cartCount}</span>
            </Link>
          </div>
        </div>

        {/* Anchor Item Banner */}
        <div className="flex flex-col justify-between gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src={anchorImage}
              alt="Organic Hass Avocados"
              className="size-12 shrink-0 rounded-sm border border-outline-variant object-cover"
            />
            <div className="min-w-0">
              <p className="font-label text-label-sm text-primary">{ctxCopy.eyebrow}</p>
              <p className="truncate font-headline text-title-md text-deep-forest-green">
                {ctxCopy.title}
              </p>
            </div>
          </div>
          <Link
            href="/shop/avocado"
            className="shrink-0 self-start rounded-sm border border-outline-variant bg-surface px-3 py-1.5 font-label text-label-sm text-deep-forest-green transition-colors hover:bg-primary-container sm:self-auto"
          >
            Open Product Page
          </Link>
        </div>

        {/* 9 Interaction & Resilience State Preview Tabs */}
        <div className="flex flex-col gap-1.5">
          <span className="font-label text-label-sm text-on-surface-variant">
            State Preview (9 Interaction &amp; Resilience States)
          </span>
          <div
            role="tablist"
            aria-label="Recommendation UI state preview"
            className="flex flex-wrap items-center gap-1 self-start rounded-sm border border-outline-variant bg-surface-container p-1"
          >
            {UI_STATE_TABS.map((tab) => {
              const active = uiState === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleUiStateChange(tab.id)}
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
        </div>
      </section>

      {banner && (
        <CustomerToast
          message={banner.msg}
          onDismiss={() => setBanner(null)}
          actionLabel={banner.canUndo ? "Undo" : undefined}
          onAction={banner.canUndo ? handleUndoDismiss : undefined}
        />
      )}

      {showControls && (
        <RecommendationControls
          budget={budget}
          category={category}
          store={store}
          inStockOnly={inStockOnly}
          onBudgetChange={setBudget}
          onCategoryChange={setCategory}
          onStoreChange={setStore}
          onInStockChange={setInStockOnly}
          onReset={handleResetFilters}
          onRefreshAll={() =>
            setBanner({
              msg: "Refreshed recommendations against live FreshFly store inventory.",
              canUndo: false,
            })
          }
        />
      )}

      <RecommendationStateViews
        uiState={uiState}
        hasFilteredItems={filteredItems.length > 0}
        onResetFilters={handleResetFilters}
        onResetState={() => setUiState("available")}
      />

      {showWorkspace && (
        <div className="flex flex-col gap-gutter-xl">
          <ProductComparisonPanel
            items={compareItems}
            uiState={uiState}
            onRemove={handleToggleCompare}
            onQuickAdd={handleQuickAdd}
            onResetDefault={() => setCompareIds(DEFAULT_COMPARE_IDS)}
          />

          {SECTIONS.map((sec) => {
            const list = filteredItems.filter((p) => p.section === sec.key);
            return (
              <section key={sec.key} className="flex flex-col gap-3">
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-headline text-headline-sm text-deep-forest-green">
                        {sec.title}
                      </h2>
                      {sec.badge && (
                        <span className="rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green">
                          {sec.badge}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 font-body text-body-sm text-on-surface-variant">
                      {sec.subtitle}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-auto">
                    {sec.key === "together" && (
                      <button
                        type="button"
                        onClick={handleAddTogetherBundle}
                        className="rounded-sm bg-primary px-3 py-1.5 font-label text-label-sm text-on-primary transition-colors hover:bg-deep-forest-green focus-visible:outline-2 focus-visible:outline-forest"
                      >
                        Add All {togetherItems.length} ({formatPrice(togetherTotal)})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setBanner({
                          msg: `${sec.title} refreshed from verified FreshFly catalogue.`,
                          canUndo: false,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-sm border border-outline-variant bg-surface-container-low px-3 py-1.5 font-label text-label-sm text-deep-forest-green transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-forest"
                    >
                      <RefreshCw className="size-3.5" aria-hidden="true" />
                      Refresh
                    </button>
                  </div>
                </div>

                {list.length === 0 ? (
                  <div className="rounded-sm border border-outline-variant bg-surface-container-low p-4 font-body text-body-sm text-on-surface-variant">
                    No items in this category match your active filters.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {list.map((item) => (
                      <RecommendationCard
                        key={item.id}
                        item={item}
                        uiState={uiState}
                        isCompared={compareIds.includes(item.id)}
                        onDismiss={handleDismiss}
                        onToggleCompare={handleToggleCompare}
                        onQuickAdd={handleQuickAdd}
                      />
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
