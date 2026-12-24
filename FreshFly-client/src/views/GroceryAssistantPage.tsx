"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ChevronLeft, Plus, Send, ShoppingCart } from "lucide-react";
import {
  ALTERNATIVE_COMPARISON,
  ASSISTANT_SUGGESTED_PROMPTS,
  BREAKFAST_RECOMMENDATIONS,
  INITIAL_ASSISTANT_LIST,
  MEAL_SUGGESTION,
  buildMockAssistantReply,
  type AssistantListItem,
  type AssistantPreviewState,
  type UserChatEntry,
} from "../lib/ai-data";
import { useCart } from "../lib/cart-context";
import { formatPrice } from "../lib/shop-data";
import { cx } from "../lib/cx";
import { CustomerToast } from "../components/customer/CustomerToast";
import { ProductRecommendationGrid } from "../components/assistant/ProductRecommendationGrid";
import { AlternativeComparisonCard } from "../components/assistant/AlternativeComparisonCard";
import { AssistantShoppingListCard } from "../components/assistant/AssistantShoppingListCard";
import { MealSuggestionCard } from "../components/assistant/MealSuggestionCard";
import { AssistantStatePanel } from "../components/assistant/AssistantStatePanel";
import { AssistantSidebar } from "../components/assistant/AssistantSidebar";

const STATE_TABS: { id: AssistantPreviewState; label: string }[] = [
  { id: "rich", label: "Full Conversation" },
  { id: "welcome", label: "Welcome Screen" },
  { id: "typing", label: "AI Typing" },
  { id: "empty", label: "Empty Response" },
  { id: "error", label: "Network Error" },
  { id: "limit", label: "Usage Limit" },
  { id: "unavailable", label: "Unavailable" },
];

/**
 * Stitch "FreshFly — Your AI Grocery Shopping Assistant".
 * Phase-1 catalogue-grounded demo backed by CartProvider; Phase-2 swaps
 * `buildMockAssistantReply` for POST /api/ai/ask on FreshFly-server.
 */
export function GroceryAssistantPage() {
  const { count: cartCount, addItem } = useCart();
  const [previewState, setPreviewState] = useState<AssistantPreviewState>("rich");
  const [listItems, setListItems] = useState<AssistantListItem[]>(INITIAL_ASSISTANT_LIST);
  const [userEntries, setUserEntries] = useState<UserChatEntry[]>([]);
  const [composerValue, setComposerValue] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function showToast(msg: string) {
    setToast(msg);
  }

  function handleAddProduct(productId: string, name: string) {
    addItem(productId);
    showToast(`Added ${name} to cart`);
  }

  function handleToggleListItem(id: string) {
    setListItems((prev) => prev.map((it) => (it.id === id ? { ...it, checked: !it.checked } : it)));
  }

  function handleChangeListQty(id: string, delta: number) {
    setListItems((prev) =>
      prev.map((it) =>
        it.id === id ? { ...it, qty: Math.min(10, Math.max(1, it.qty + delta)) } : it,
      ),
    );
  }

  function handleAddSelectedList() {
    const selected = listItems.filter((it) => it.checked);
    for (const item of selected) {
      for (let i = 0; i < item.qty; i++) {
        addItem(item.product.id);
      }
    }
    showToast(`Added ${selected.length} shopping list items to cart`);
  }

  function handleAddMealIngredients(productIds: string[], title: string) {
    for (const id of productIds) {
      addItem(id);
    }
    showToast(`Added ${productIds.length} available ingredients for ${title}`);
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const prompt = composerValue.trim();
    if (!prompt) return;
    const entry = buildMockAssistantReply(prompt);
    setUserEntries((prev) => [...prev, entry]);
    setComposerValue("");
    setPreviewState("rich");
  }

  function handleNewChat() {
    setUserEntries([]);
    setPreviewState("welcome");
    inputRef.current?.focus();
  }

  const showThread = previewState === "rich" || previewState === "typing";

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-gutter-lg px-gutter-md py-gutter-lg pb-24 md:px-gutter-xl md:pb-gutter-xl">
      {/* Page Title + Actions + State Preview Bar */}
      <section className="flex flex-col gap-gutter-md border-b border-outline-variant pb-gutter-md">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-label text-label-md text-primary">FreshFly Assistant</span>
              <span className="rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green">
                AI-Powered Companion
              </span>
              <span className="rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                Catalogue-Grounded Demo
              </span>
            </div>
            <h1 className="font-headline text-headline-sm text-deep-forest-green md:text-headline-lg">
              Your FreshFly Shopping Assistant
            </h1>
            <p className="font-body text-body-md text-on-surface-variant text-balance">
              Get help planning meals, discovering groceries, and building smarter shopping lists.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 self-start lg:self-auto">
            <button
              type="button"
              onClick={handleNewChat}
              className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-outline-variant bg-surface px-3 font-label text-label-md text-deep-forest-green transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-forest"
            >
              <Plus className="size-4" aria-hidden="true" />
              New Chat
            </button>
            <Link
              href="/shop"
              className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-outline-variant bg-surface-container-low px-3 font-label text-label-md text-on-surface transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-forest"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
              Back to Shopping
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

        {toast && <CustomerToast message={toast} onDismiss={() => setToast(null)} />}

        {/* Conversation States Preview Bar */}
        <div
          role="tablist"
          aria-label="Assistant state preview"
          className="flex flex-wrap items-center gap-1 self-start rounded-sm border border-outline-variant bg-surface-container p-1"
        >
          {STATE_TABS.map((tab) => {
            const active = previewState === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setPreviewState(tab.id)}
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

      {/* Split Workspace: Conversation (8 cols) + Sidebar (4 cols) */}
      <div className="grid grid-cols-1 items-start gap-gutter-lg lg:grid-cols-12">
        <section
          aria-label="Shopping assistant conversation"
          className="flex flex-col gap-gutter-md lg:col-span-8"
        >
          {/* Suggested Prompts */}
          <div className="flex flex-col gap-2">
            <span className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
              Suggested Prompts
            </span>
            <div className="flex flex-wrap gap-2">
              {ASSISTANT_SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => {
                    setComposerValue(prompt);
                    inputRef.current?.focus();
                  }}
                  className="rounded-sm border border-outline-variant bg-surface-container-low px-3 py-1.5 text-left font-label text-label-sm text-deep-forest-green transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-forest"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          {!showThread && (
            <AssistantStatePanel state={previewState} onRetry={() => setPreviewState("rich")} />
          )}

          {showThread && (
            <div className="flex flex-col gap-gutter-md">
              {/* Exchange 1: Breakfast Recommendations */}
              <div className="flex justify-end">
                <div className="max-w-xl rounded-lg bg-deep-forest-green px-4 py-3 font-body text-body-md text-on-primary">
                  Suggest healthy breakfast groceries from FreshFly stores.
                </div>
              </div>

              <article className="flex flex-col gap-4 rounded-lg border border-outline-variant bg-surface-container-low p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-label text-label-md text-deep-forest-green">
                    FreshFly Assistant
                  </span>
                  <span className="rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green">
                    Verified Catalogue Matches
                  </span>
                </div>
                <p className="font-body text-body-md leading-relaxed text-on-surface">
                  Here are four fresh breakfast staples currently listed in the FreshFly catalogue.
                  Review store pricing and stock before adding them to your cart:
                </p>
                <ProductRecommendationGrid
                  items={BREAKFAST_RECOMMENDATIONS}
                  onAdd={handleAddProduct}
                />
              </article>

              {/* Exchange 2: Price & Unit Comparison */}
              <div className="flex justify-end">
                <div className="max-w-xl rounded-lg bg-deep-forest-green px-4 py-3 font-body text-body-md text-on-primary">
                  Find a cheaper alternative to imported avocados.
                </div>
              </div>
              <AlternativeComparisonCard
                comparison={ALTERNATIVE_COMPARISON}
                onAdd={handleAddProduct}
              />

              {/* Exchange 3: Weekly Family Shopping List */}
              <div className="flex justify-end">
                <div className="max-w-xl rounded-lg bg-deep-forest-green px-4 py-3 font-body text-body-md text-on-primary">
                  Build a weekly grocery list for my family within ৳2,000.
                </div>
              </div>
              <AssistantShoppingListCard
                items={listItems}
                budget={2000}
                onToggle={handleToggleListItem}
                onChangeQty={handleChangeListQty}
                onAddSelected={handleAddSelectedList}
              />

              {/* Exchange 4: Meal Suggestion + Unit Guide */}
              <MealSuggestionCard
                suggestion={MEAL_SUGGESTION}
                onAddIngredients={handleAddMealIngredients}
              />

              {/* User-submitted mock exchanges */}
              {userEntries.map((entry) => (
                <div key={entry.id} className="flex flex-col gap-3">
                  <div className="flex justify-end">
                    <div className="max-w-xl rounded-lg bg-deep-forest-green px-4 py-3 font-body text-body-md text-on-primary">
                      {entry.prompt}
                    </div>
                  </div>
                  <article className="flex flex-col gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-label text-label-md text-deep-forest-green">
                        FreshFly Assistant
                      </span>
                      <span className="rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
                        Demo Reply
                      </span>
                    </div>
                    <p className="font-body text-body-md text-on-surface">{entry.reply}</p>
                    {entry.matchedProducts.length > 0 && (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {entry.matchedProducts.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between gap-3 rounded-sm border border-outline-variant bg-surface p-3"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-medium text-body-sm text-deep-forest-green">
                                {p.name}
                              </p>
                              <p className="text-label-sm text-on-surface-variant tabular-nums">
                                {p.store} · {formatPrice(p.price)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleAddProduct(p.id, p.name)}
                              className="h-8 shrink-0 rounded-sm bg-primary px-2.5 font-label text-label-sm text-on-primary hover:bg-deep-forest-green focus-visible:outline-2 focus-visible:outline-forest"
                            >
                              Add
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                </div>
              ))}

              {previewState === "typing" && (
                <AssistantStatePanel state="typing" onRetry={() => setPreviewState("rich")} />
              )}
            </div>
          )}

          {/* Message Composer */}
          <form
            onSubmit={handleSubmit}
            className="sticky bottom-3 z-20 flex flex-col gap-2 rounded-lg border border-outline-variant bg-surface-container-low p-3 shadow-md"
          >
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={composerValue}
                onChange={(e) => setComposerValue(e.target.value)}
                aria-label="Ask FreshFly Shopping Assistant"
                placeholder="Ask for meal ideas, cheaper swaps, or a grocery list..."
                className="h-10 flex-1 rounded-sm border border-outline-variant bg-surface px-3 font-body text-body-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
              <button
                type="submit"
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-sm bg-primary px-4 font-label text-label-md text-on-primary transition-colors hover:bg-deep-forest-green focus-visible:outline-2 focus-visible:outline-forest"
              >
                <span>Send</span>
                <Send className="size-4" aria-hidden="true" />
              </button>
            </div>
            <p className="font-body text-label-sm text-on-surface-variant">
              AI suggestions are recommendations. Verify live price and stock in the FreshFly
              catalogue; avoid sharing personal details.
            </p>
          </form>
        </section>

        <AssistantSidebar />
      </div>
    </main>
  );
}
