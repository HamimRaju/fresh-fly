"use client";

import { useState } from "react";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import {
  INITIAL_MEALS_BY_DAY,
  INITIAL_SAVED_LISTS,
  INITIAL_SHOPPING_ITEMS,
  isItemUnavailable,
  type MealsByDay,
  type PlanUiState,
  type PlannerDay,
  type SavedShoppingListRecord,
  type SmartShoppingItem,
} from "../lib/ai-data";
import { useCart } from "../lib/cart-context";
import { cx } from "../lib/cx";
import { MealPlanGenerator } from "../components/meal-planner/MealPlanGenerator";
import { WeeklyMealPlanner } from "../components/meal-planner/WeeklyMealPlanner";
import { SmartShoppingList } from "../components/meal-planner/SmartShoppingList";
import { ShoppingListSummary } from "../components/meal-planner/ShoppingListSummary";
import { SavedShoppingLists } from "../components/meal-planner/SavedShoppingLists";
import { PlannerStateBanners } from "../components/meal-planner/PlannerStateBanners";

const PLAN_STATE_TABS: { id: PlanUiState; label: string }[] = [
  { id: "success", label: "Successful Generation" },
  { id: "generating-plan", label: "Generating Plan" },
  { id: "generating-list", label: "Generating List" },
  { id: "empty-plan", label: "Empty Meal Plan" },
  { id: "no-match", label: "No Catalogue Match" },
  { id: "partial-unavailable", label: "Partially Unavailable" },
  { id: "price-changed", label: "Price Changed" },
  { id: "ai-error", label: "AI Service Error" },
  { id: "ai-limit", label: "AI Limit Reached" },
  { id: "list-saved", label: "List Saved" },
  { id: "added-to-cart", label: "Added to Cart" },
];

const WORKFLOW_STEPS = [
  { label: "Generate Plan", done: true },
  { label: "Edit Meals", done: true },
  { label: "Generate List", done: true },
  { label: "Match Catalogue", done: true },
  { label: "Review Quantities", done: false },
  { label: "Add to Cart", done: false },
];

/**
 * Stitch "FreshFly — AI Shopping Lists & Meal Planning".
 * Phase-1 interactive client demo connected directly to the shared CartProvider;
 * Phase-2 replaces mock data with REST endpoints on FreshFly-server.
 */
export function MealPlannerPage() {
  const { count: cartCount, addItem } = useCart();

  const [mealsByDay, setMealsByDay] = useState<MealsByDay>(INITIAL_MEALS_BY_DAY);
  const [shoppingItems, setShoppingItems] = useState<SmartShoppingItem[]>(INITIAL_SHOPPING_ITEMS);
  const [savedLists, setSavedLists] = useState<SavedShoppingListRecord[]>(INITIAL_SAVED_LISTS);
  const [activeDay, setActiveDay] = useState<PlannerDay | "ALL">("Monday");
  const [planState, setPlanState] = useState<PlanUiState>("success");
  const [showEmptySaved, setShowEmptySaved] = useState(false);
  const [addedDetail, setAddedDetail] = useState(
    "Available matched FreshFly products were added to your cart. Unmatched manual items were not added.",
  );

  // Generator controls
  const [servings, setServings] = useState("2");
  const [budget, setBudget] = useState("4000");
  const [duration, setDuration] = useState("7");
  const [mealsPerDay, setMealsPerDay] = useState("3");

  function handleAdjustMealServings(day: PlannerDay, id: string, delta: number) {
    setMealsByDay((prev) => ({
      ...prev,
      [day]: prev[day].map((m) =>
        m.id === id ? { ...m, servings: Math.max(1, m.servings + delta) } : m,
      ),
    }));
  }

  function handleReplaceMeal(day: PlannerDay, id: string) {
    setMealsByDay((prev) => ({
      ...prev,
      [day]: prev[day].map((m) =>
        m.id === id
          ? {
              ...m,
              name: "Herb Omelette & Fresh Greens",
              desc: "Quick replacement meal matched to FreshFly produce.",
              ingredients: "Eggs, organic spinach, tomatoes",
            }
          : m,
      ),
    }));
  }

  function handleRemoveMeal(day: PlannerDay, id: string) {
    setMealsByDay((prev) => ({
      ...prev,
      [day]: prev[day].filter((m) => m.id !== id),
    }));
  }

  function handleTogglePurchased(id: string) {
    setShoppingItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, purchased: !it.purchased } : it)),
    );
  }

  function handleAdjustItemQty(id: string, delta: number) {
    setShoppingItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, qty: Math.max(1, it.qty + delta) } : it)),
    );
  }

  function handleRemoveShoppingItem(id: string) {
    setShoppingItems((prev) => prev.filter((it) => it.id !== id));
  }

  function handleAddSingleItem(item: SmartShoppingItem) {
    if (!item.productId) return;
    for (let i = 0; i < item.qty; i++) {
      addItem(item.productId);
    }
    setAddedDetail(`Added ${item.qty} × ${item.matchedName ?? item.ingredient} to your cart.`);
    setPlanState("added-to-cart");
  }

  function handleBulkAddToCart() {
    const forceNoMatch = planState === "no-match";
    let addedProducts = 0;
    for (const item of shoppingItems) {
      const unmatched = forceNoMatch || !item.productId || !item.matchedName;
      const unavailable = isItemUnavailable(item, planState);
      if (unmatched || unavailable || item.purchased) continue;
      for (let i = 0; i < item.qty; i++) {
        addItem(item.productId!);
      }
      addedProducts += 1;
    }
    setAddedDetail(
      addedProducts > 0
        ? `${addedProducts} matched FreshFly products were added to your cart. Unmatched manual items were not added.`
        : "No remaining available catalogue items to add.",
    );
    setPlanState("added-to-cart");
  }

  function handleDuplicateSaved(id: string) {
    const found = savedLists.find((l) => l.id === id);
    if (!found) return;
    setSavedLists((prev) => [
      { ...found, id: `sl-${Date.now()}`, name: `${found.name} (Copy)`, date: "21 Dec 2026" },
      ...prev,
    ]);
  }

  function handleDeleteSaved(id: string) {
    setSavedLists((prev) => prev.filter((l) => l.id !== id));
  }

  function scrollToList() {
    document.getElementById("shopping-list-section")?.scrollIntoView({ behavior: "smooth" });
  }

  const showMeals = planState !== "generating-plan" && planState !== "empty-plan";
  const showList =
    planState !== "generating-plan" &&
    planState !== "empty-plan" &&
    planState !== "generating-list";

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-gutter-lg px-gutter-md py-gutter-lg md:px-gutter-xl">
      {/* Page Header + Actions + Stepper + State Preview Bar */}
      <section className="flex flex-col gap-gutter-md border-b border-outline-variant pb-gutter-md">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-label text-label-md text-primary">FreshFly Smart Planning</span>
              <span className="rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green">
                Meal &amp; List Planner
              </span>
              <span className="rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                Catalogue-Matched
              </span>
            </div>
            <h1 className="font-headline text-headline-sm text-deep-forest-green text-balance md:text-headline-lg">
              Weekly Meal Planner &amp; Smart Shopping List
            </h1>
            <p className="font-body text-body-md text-on-surface-variant text-balance">
              Plan multi-day meals, convert ingredients into a categorized grocery list, and match
              available items to FreshFly store listings.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 self-start lg:self-auto">
            <button
              type="button"
              onClick={scrollToList}
              className="h-9 rounded-sm border border-outline-variant bg-surface-container-low px-3 font-label text-label-sm text-deep-forest-green transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-forest"
            >
              Jump to Shopping List
            </button>
            <button
              type="button"
              onClick={() => setPlanState("list-saved")}
              className="h-9 rounded-sm bg-deep-forest-green px-3 font-label text-label-sm text-on-primary transition-colors hover:bg-primary focus-visible:outline-2 focus-visible:outline-forest"
            >
              Save Current List
            </button>
            <Link
              href="/assistant"
              className="inline-flex h-9 items-center rounded-sm border border-outline-variant bg-surface px-3 font-label text-label-sm text-deep-forest-green transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-forest"
            >
              AI Assistant
            </Link>
            <Link
              href="/cart"
              aria-label={`View shopping cart, ${cartCount} items`}
              className="inline-flex h-9 items-center gap-2 rounded-sm bg-deep-forest-green px-3 font-label text-label-md text-on-primary transition-colors hover:bg-primary focus-visible:outline-2 focus-visible:outline-forest"
            >
              <ShoppingCart className="size-4" aria-hidden="true" />
              <span className="tabular-nums">{cartCount}</span>
            </Link>
          </div>
        </div>

        {/* 6-Step Meal-to-Cart Workflow Stepper */}
        <div className="overflow-x-auto rounded-lg border border-outline-variant bg-surface-container-low p-3">
          <ol className="flex min-w-max items-center gap-2 font-label text-label-sm text-on-surface-variant">
            {WORKFLOW_STEPS.map((step, i) => (
              <li key={step.label} className="inline-flex items-center gap-2">
                <span
                  className={cx(
                    "inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1",
                    step.done
                      ? "bg-primary-container text-deep-forest-green"
                      : "bg-surface-container text-on-surface",
                  )}
                >
                  <span className="font-semibold">{i + 1}.</span> {step.label}
                </span>
                {i < WORKFLOW_STEPS.length - 1 && <span aria-hidden="true">→</span>}
              </li>
            ))}
          </ol>
        </div>

        {/* 11 Planning & Resilience State Preview Tabs */}
        <div className="flex flex-col gap-1.5">
          <span className="font-label text-label-sm text-on-surface-variant">
            State Preview (11 Planning &amp; Resilience States)
          </span>
          <div
            role="tablist"
            aria-label="Meal planner UI state preview"
            className="flex flex-wrap items-center gap-1 self-start rounded-sm border border-outline-variant bg-surface-container p-1"
          >
            {PLAN_STATE_TABS.map((tab) => {
              const active = planState === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setPlanState(tab.id)}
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

      {/* Dynamic Status Banners & Placeholder States */}
      <PlannerStateBanners
        state={planState}
        addedDetail={addedDetail}
        onResetState={() => setPlanState("success")}
      />

      {/* Generator Panel */}
      <MealPlanGenerator
        servings={servings}
        budget={budget}
        duration={duration}
        mealsPerDay={mealsPerDay}
        onServingsChange={setServings}
        onBudgetChange={setBudget}
        onDurationChange={setDuration}
        onMealsPerDayChange={setMealsPerDay}
        onGenerate={() => setPlanState("success")}
      />

      {/* Weekly Meal Plan */}
      {showMeals && (
        <WeeklyMealPlanner
          mealsByDay={mealsByDay}
          activeDay={activeDay}
          servingsDefault={servings}
          onSelectDay={setActiveDay}
          onAdjustServings={handleAdjustMealServings}
          onReplaceMeal={handleReplaceMeal}
          onRemoveMeal={handleRemoveMeal}
          onConvertToList={scrollToList}
        />
      )}

      {/* Smart Grocery Shopping List + Sticky Summary */}
      {showList && (
        <section
          id="shopping-list-section"
          className="grid grid-cols-1 items-start gap-gutter-lg border-t border-outline-variant pt-4 lg:grid-cols-12"
        >
          <SmartShoppingList
            items={shoppingItems}
            planState={planState}
            onTogglePurchased={handleTogglePurchased}
            onAdjustQty={handleAdjustItemQty}
            onRemove={handleRemoveShoppingItem}
            onAddSingle={handleAddSingleItem}
          />
          <ShoppingListSummary
            items={shoppingItems}
            planState={planState}
            onBulkAdd={handleBulkAddToCart}
            onSaveList={() => setPlanState("list-saved")}
          />
        </section>
      )}

      {/* Saved Lists & History */}
      <SavedShoppingLists
        lists={savedLists}
        showEmptyPreview={showEmptySaved}
        onToggleEmptyPreview={() => setShowEmptySaved((v) => !v)}
        onOpen={() => setPlanState("success")}
        onDuplicate={handleDuplicateSaved}
        onDelete={handleDeleteSaved}
      />
    </main>
  );
}
