"use client";

import { useState } from "react";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { useCart } from "../lib/cart-context";
import { cx } from "../lib/cx";
import {
  AssistantErrorCard,
  AssistantThinkingIndicator,
  CatalogueSearchLoader,
  EmptyConversationCard,
  RecommendationSkeleton,
  ShoppingListSkeleton,
  UsageLimitNotice,
} from "../components/assistant/AssistantStates";

type SimState =
  | "thinking"
  | "streaming"
  | "completed"
  | "interrupted"
  | "error"
  | "limit"
  | "clear";

const SIM_TABS: { id: SimState; label: string }[] = [
  { id: "thinking", label: "Thinking" },
  { id: "streaming", label: "Streaming" },
  { id: "completed", label: "Completed" },
  { id: "interrupted", label: "Interrupted" },
  { id: "error", label: "Error" },
  { id: "limit", label: "Usage Limit" },
  { id: "clear", label: "Clear Confirm" },
];

const ERROR_CARDS = [
  {
    badge: "AI Provider Unavailable",
    tone: "error" as const,
    title: "Assistant is temporarily unavailable",
    description:
      "Our shopping assistant service isn’t responding right now. Your message is saved—try again in a moment.",
    actionLabel: "Retry Request",
  },
  {
    badge: "Network Failure",
    tone: "error" as const,
    title: "Connection interrupted",
    description:
      "We lost connection while sending your request. Check your internet connection and retry.",
    actionLabel: "Retry",
  },
  {
    badge: "Request Timeout",
    tone: "error" as const,
    title: "This took longer than expected",
    description: "The assistant timed out before finishing. Try a shorter request or retry now.",
    actionLabel: "Try Again",
  },
  {
    badge: "Unsupported Request",
    tone: "accent" as const,
    title: "I can help with groceries and meals",
    description:
      "That request falls outside grocery shopping and meal planning. Ask about FreshFly products, recipes, or budgets instead.",
    actionLabel: "Use Sample Prompt",
  },
  {
    badge: "Catalogue Unavailable",
    tone: "accent" as const,
    title: "Store prices couldn’t be verified",
    description:
      "Live store inventory is temporarily unreachable, so we paused product matching rather than showing unverified prices.",
    actionLabel: "Recheck Catalogue",
  },
  {
    badge: "Shopping List Error",
    tone: "error" as const,
    title: "Couldn’t build shopping list",
    description:
      "Your meal plan is still saved, but converting ingredients failed. Retry to generate your categorized list.",
    actionLabel: "Retry List Generation",
  },
];

/**
 * Stitch "AI Assistant Loading, Error & Usage States" (Step 46).
 * Interactive simulator + reusable component catalogue.
 */
export function AssistantStatesPage() {
  const { count: cartCount } = useCart();
  const [simState, setSimState] = useState<SimState>("thinking");
  const [copied, setCopied] = useState(false);

  const inputDisabled = simState === "thinking" || simState === "streaming" || simState === "limit";
  const showStop = simState === "thinking" || simState === "streaming";

  function handleCopy() {
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-gutter-xl px-gutter-md py-gutter-lg md:px-gutter-xl">
      {/* Page Intro */}
      <section className="flex flex-col justify-between gap-4 border-b border-outline-variant pb-gutter-md sm:flex-row sm:items-end">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-label text-label-md text-primary">
              Step 46 · Reusable State Components
            </span>
            <span className="rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green">
              Assistant State System
            </span>
            <span className="rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
              Reduced-Motion Ready
            </span>
          </div>
          <h1 className="font-headline text-headline-sm text-deep-forest-green text-balance md:text-headline-lg">
            AI Assistant Loading, Error &amp; Usage States
          </h1>
          <p className="max-w-3xl font-body text-body-md text-on-surface-variant text-balance">
            Cohesive loading skeletons, error recovery messages, usage-limit notices, and
            conversation states designed to sit naturally inside the FreshFly Shopping Assistant.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 self-start sm:self-auto">
          <Link
            href="/assistant"
            className="inline-flex h-9 items-center rounded-sm border border-outline-variant bg-surface px-3 font-label text-label-md text-deep-forest-green transition-colors hover:bg-primary-container"
          >
            Live Assistant
          </Link>
          <Link
            href="/recommendations"
            className="inline-flex h-9 items-center rounded-sm border border-outline-variant bg-surface px-3 font-label text-label-md text-deep-forest-green transition-colors hover:bg-primary-container"
          >
            Recommendations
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
      </section>

      {/* Interactive Chat State Simulator */}
      <section
        aria-label="Interactive chat state simulator"
        className="flex flex-col gap-4 rounded-xl border border-outline-variant bg-surface-container-low p-5"
      >
        <div className="flex flex-col justify-between gap-3 border-b border-outline-variant pb-3 md:flex-row md:items-center">
          <div>
            <h2 className="font-headline text-title-md text-deep-forest-green sm:text-headline-sm">
              Interactive Chat State Simulator
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Switch states to preview how the conversation thread and message composer behave
              during processing, streaming, errors, and limits.
            </p>
          </div>
          <div
            role="tablist"
            aria-label="Simulator state"
            className="flex flex-wrap items-center gap-1 self-start rounded-sm border border-outline-variant bg-surface-container p-1"
          >
            {SIM_TABS.map((tab) => {
              const active = simState === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSimState(tab.id)}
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

        <div className="flex flex-col gap-4 rounded-lg border border-outline-variant bg-surface p-4">
          <div className="flex justify-end">
            <div className="max-w-lg rounded-lg bg-deep-forest-green px-4 py-2.5 font-body text-body-sm text-on-primary">
              Find affordable breakfast groceries under ৳800 with eggs and fresh fruit.
            </div>
          </div>

          <div className="flex flex-col gap-3">
            {simState === "thinking" && (
              <AssistantThinkingIndicator className="self-start bg-surface-container-low" />
            )}

            {simState === "streaming" && (
              <div className="flex max-w-2xl flex-col gap-2 rounded-lg border border-outline-variant bg-surface-container-low p-4">
                <span className="font-label text-label-sm text-primary">
                  FreshFly Assistant · Streaming
                </span>
                <p className="font-body text-body-sm text-on-surface">
                  Here are 3 breakfast staples from FreshFly under ৳800 total: Premium Eggs (12
                  pcs, ৳150), Brown Bread (৳75), and Sweet Strawberries (500 g, ৳220)...
                  <span
                    className="ml-1 inline-block h-4 w-1.5 animate-pulse bg-primary align-middle motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                </p>
              </div>
            )}

            {simState === "completed" && (
              <div className="flex max-w-2xl flex-col gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
                <span className="font-label text-label-sm text-primary">FreshFly Assistant</span>
                <p className="font-body text-body-sm text-on-surface">
                  I matched 3 in-stock breakfast items under ৳800: Premium Eggs (৳150), Brown Bread
                  (৳75), and Sweet Strawberries (৳220) — ৳445 total.
                </p>
                <div className="flex flex-wrap items-center gap-2 border-t border-outline-variant pt-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="rounded-sm border border-outline-variant bg-surface px-2.5 py-1 font-label text-label-sm text-on-surface hover:bg-primary-container"
                  >
                    {copied ? "Copied" : "Copy"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimState("thinking")}
                    className="rounded-sm border border-outline-variant bg-surface px-2.5 py-1 font-label text-label-sm text-on-surface hover:bg-surface-container"
                  >
                    Retry
                  </button>
                  <span className="ml-auto font-label text-label-sm text-on-surface-variant">
                    Helpful?
                  </span>
                  <button
                    type="button"
                    className="rounded-sm border border-outline-variant bg-surface px-2 py-1 font-label text-label-sm text-on-surface"
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    className="rounded-sm border border-outline-variant bg-surface px-2 py-1 font-label text-label-sm text-on-surface"
                  >
                    No
                  </button>
                </div>
              </div>
            )}

            {simState === "interrupted" && (
              <div className="flex max-w-2xl flex-col gap-2 rounded-lg border border-outline-variant bg-surface-container-low p-4">
                <span className="self-start rounded-sm bg-accent/25 px-2 py-0.5 font-label text-label-sm text-on-accent">
                  Response Interrupted
                </span>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Generation was stopped before finishing. You can retry this prompt or send a new
                  message below.
                </p>
                <button
                  type="button"
                  onClick={() => setSimState("streaming")}
                  className="h-8 self-start rounded-sm bg-deep-forest-green px-3 font-label text-label-sm text-on-primary hover:bg-primary"
                >
                  Retry Response
                </button>
              </div>
            )}

            {simState === "error" && (
              <div className="flex max-w-2xl flex-col gap-2 rounded-lg border border-error/40 bg-surface-container-low p-4">
                <span className="self-start rounded-sm bg-error/10 px-2 py-0.5 font-label text-label-sm text-error">
                  Network Connection Failure
                </span>
                <p className="font-body text-body-sm text-on-surface">
                  We couldn’t reach the assistant right now. Your previous message is
                  preserved—retry when ready.
                </p>
                <button
                  type="button"
                  onClick={() => setSimState("completed")}
                  className="h-8 self-start rounded-sm bg-deep-forest-green px-3 font-label text-label-sm text-on-primary hover:bg-primary"
                >
                  Retry
                </button>
              </div>
            )}

            {simState === "limit" && (
              <div className="flex max-w-2xl flex-col gap-2 rounded-lg border border-outline-variant bg-surface-container-low p-4">
                <span className="self-start rounded-sm bg-accent/25 px-2 py-0.5 font-label text-label-sm text-on-accent">
                  AI Requests Exhausted
                </span>
                <p className="font-body text-body-sm text-on-surface">
                  AI requests are temporarily exhausted. Continue browsing FreshFly’s live
                  catalogue directly.
                </p>
                <Link
                  href="/shop"
                  className="inline-flex h-8 items-center self-start rounded-sm bg-deep-forest-green px-3 font-label text-label-sm text-on-primary hover:bg-primary"
                >
                  Browse Catalogue
                </Link>
              </div>
            )}

            {simState === "clear" && (
              <div className="flex max-w-2xl flex-wrap items-center justify-between gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
                <span className="font-body text-body-sm text-on-surface">
                  Clear this conversation and start fresh?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSimState("completed")}
                    className="h-8 rounded-sm border border-outline-variant bg-surface px-3 font-label text-label-sm text-on-surface"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimState("thinking")}
                    className="h-8 rounded-sm bg-error px-3 font-label text-label-sm text-on-error"
                  >
                    Clear Chat
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2 border-t border-outline-variant pt-3">
            <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
              <input
                type="text"
                placeholder="Ask FreshFly Assistant for meals, swaps, or shopping lists..."
                aria-label="Simulated assistant composer"
                className="h-10 w-full min-w-0 rounded-sm border border-outline-variant bg-surface-container-low px-3 font-body text-body-sm text-on-surface focus:border-primary focus:ring-primary sm:w-auto sm:flex-1"
              />
              {showStop && (
                <button
                  type="button"
                  onClick={() => setSimState("interrupted")}
                  className="h-10 shrink-0 rounded-sm border border-outline-variant bg-surface-container-low px-3.5 font-label text-label-sm text-deep-forest-green hover:bg-primary-container"
                >
                  Stop Generating
                </button>
              )}
              <button
                type="button"
                disabled={inputDisabled}
                className={cx(
                  "h-10 shrink-0 rounded-sm px-4 font-label text-label-sm",
                  inputDisabled
                    ? "cursor-not-allowed bg-surface-container text-on-surface-variant"
                    : "bg-deep-forest-green text-on-primary hover:bg-primary",
                )}
              >
                Send
              </button>
            </div>
            <p className="font-body text-body-sm text-on-surface-variant">
              Product prices and availability come from the FreshFly catalogue. AI suggestions are
              recommendations—verify product details before checkout.
            </p>
          </div>
        </div>
      </section>

      {/* Loading States */}
      <section className="flex flex-col gap-4">
        <div>
          <h2 className="font-headline text-headline-sm text-deep-forest-green">Loading States</h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Distinct indicators separating AI thinking from live FreshFly catalogue search,
            recommendations, and shopping list aggregation.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="flex flex-col gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
            <span className="self-start rounded-sm bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface">
              AssistantThinkingIndicator
            </span>
            <AssistantThinkingIndicator className="self-start" />
          </div>
          <CatalogueSearchLoader />
          <RecommendationSkeleton />
          <ShoppingListSkeleton />
        </div>
      </section>

      {/* Error States */}
      <section className="flex flex-col gap-4">
        <div>
          <h2 className="font-headline text-headline-sm text-deep-forest-green">Error States</h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Calm, human-readable recovery cards that preserve the user’s prompt and avoid exposing
            technical stack traces.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {ERROR_CARDS.map((card) => (
            <AssistantErrorCard
              key={card.badge}
              {...card}
              onAction={() => setSimState("thinking")}
            />
          ))}
        </div>
      </section>

      {/* Usage Limit Notice + Empty & Clear Conversation */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <UsageLimitNotice />
        <EmptyConversationCard
          showClearConfirm
          onClearCancel={() => setSimState("completed")}
          onClearConfirm={() => setSimState("thinking")}
        />
      </section>
    </div>
  );
}
