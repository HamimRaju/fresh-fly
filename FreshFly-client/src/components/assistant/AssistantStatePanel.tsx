"use client";

import Link from "next/link";
import type { AssistantPreviewState } from "../../lib/ai-data";
import { EmptyState } from "../ui/EmptyState";
import { Search } from "lucide-react";
import {
  AssistantThinkingIndicator,
  EmptyConversationCard,
  UsageLimitNotice,
} from "./AssistantStates";

interface AssistantStatePanelProps {
  state: AssistantPreviewState;
  onRetry: () => void;
  onSelectPrompt?: (prompt: string) => void;
}

export function AssistantStatePanel({ state, onRetry, onSelectPrompt }: AssistantStatePanelProps) {
  if (state === "welcome") {
    return <EmptyConversationCard onPromptClick={onSelectPrompt} />;
  }

  if (state === "typing") {
    return (
      <AssistantThinkingIndicator
        label="FreshFly Assistant is checking live store listings..."
        className="self-start bg-surface-container-low"
      />
    );
  }

  if (state === "empty") {
    return (
      <EmptyState
        icon={<Search className="size-5" aria-hidden="true" />}
        title="No matching catalogue items found"
        description="Try naming a broader grocery category (such as vegetables, dairy, or fruits) or browse the live FreshFly shop directly."
        action={
          <Link
            href="/shop"
            className="inline-flex h-9 items-center rounded-sm bg-primary px-4 font-label text-label-md text-on-primary transition-colors hover:bg-deep-forest-green focus-visible:outline-2 focus-visible:outline-forest"
          >
            Browse FreshFly Shop
          </Link>
        }
      />
    );
  }

  if (state === "error") {
    return (
      <div
        role="alert"
        className="flex flex-col justify-between gap-4 rounded-lg border border-error/30 bg-surface-container-low p-5 sm:flex-row sm:items-center"
      >
        <div>
          <h2 className="font-headline text-title-md text-error">
            Unable to reach the shopping assistant
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant text-balance">
            A network or API error interrupted this response. Your cart and saved items are
            unaffected.
          </p>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="h-9 shrink-0 rounded-sm bg-deep-forest-green px-4 font-label text-label-md text-on-primary transition-colors hover:bg-primary focus-visible:outline-2 focus-visible:outline-forest"
        >
          Retry
        </button>
      </div>
    );
  }

  if (state === "limit") {
    return <UsageLimitNotice />;
  }

  if (state === "unavailable") {
    return (
      <div className="flex flex-col justify-between gap-4 rounded-lg border border-outline-variant bg-surface-container-low p-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-headline text-title-md text-deep-forest-green">
            Shopping Assistant is temporarily unavailable
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant text-balance">
            Live store browsing and checkout remain fully available while we restore assistant
            responses.
          </p>
        </div>
        <Link
          href="/shop"
          className="inline-flex h-9 shrink-0 items-center rounded-sm border border-outline-variant bg-surface px-4 font-label text-label-md text-deep-forest-green transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-forest"
        >
          Go to Shop
        </Link>
      </div>
    );
  }

  return null;
}
