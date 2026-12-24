"use client";

import type { SavedShoppingListRecord } from "../../lib/ai-data";
import { formatPrice } from "../../lib/shop-data";
import { EmptyState } from "../ui/EmptyState";
import { ListChecks } from "lucide-react";

interface SavedShoppingListsProps {
  lists: SavedShoppingListRecord[];
  showEmptyPreview: boolean;
  onToggleEmptyPreview: () => void;
  onOpen: () => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
}

export function SavedShoppingLists({
  lists,
  showEmptyPreview,
  onToggleEmptyPreview,
  onOpen,
  onDuplicate,
  onDelete,
}: SavedShoppingListsProps) {
  return (
    <section
      id="saved-lists-section"
      className="flex flex-col gap-4 rounded-lg border border-outline-variant bg-surface-container-low p-5"
    >
      <div className="flex flex-col justify-between gap-2 border-b border-outline-variant pb-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-headline text-headline-sm text-deep-forest-green">
            Saved Lists &amp; History
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Reopen, duplicate, or manage your saved weekly grocery lists.
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleEmptyPreview}
          className="self-start rounded-sm border border-outline-variant bg-surface px-3 py-1.5 font-label text-label-sm text-on-surface transition-colors hover:bg-surface-container sm:self-auto focus-visible:outline-2 focus-visible:outline-forest"
        >
          {showEmptyPreview ? "Show Saved Lists" : "Preview Empty Saved State"}
        </button>
      </div>

      {showEmptyPreview || lists.length === 0 ? (
        <EmptyState
          icon={<ListChecks className="size-5" aria-hidden="true" />}
          title="No saved shopping lists yet"
          description="Save your current weekly shopping list to reuse ingredients, compare budgets, or duplicate it next week."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {lists.map((list) => (
            <article
              key={list.id}
              className="flex flex-col gap-3 rounded-md border border-outline-variant bg-surface p-4"
            >
              <div>
                <h3 className="font-headline text-title-md text-deep-forest-green">{list.name}</h3>
                <p className="mt-0.5 font-body text-body-sm text-on-surface-variant">
                  Saved {list.date} · {list.items} items
                </p>
              </div>
              <div className="flex items-baseline justify-between border-t border-outline-variant pt-2">
                <span className="font-label text-label-sm text-on-surface-variant">
                  Est. matched subtotal
                </span>
                <span className="font-headline text-title-md text-deep-forest-green tabular-nums">
                  {formatPrice(list.subtotal)}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1 font-label text-label-sm">
                <button
                  type="button"
                  onClick={onOpen}
                  className="rounded-sm border border-outline-variant bg-surface-container-low px-2.5 py-1 text-deep-forest-green hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-forest"
                >
                  View
                </button>
                <button
                  type="button"
                  onClick={onOpen}
                  className="rounded-sm border border-outline-variant bg-surface-container-low px-2.5 py-1 text-on-surface hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-forest"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => onDuplicate(list.id)}
                  className="rounded-sm border border-outline-variant bg-surface-container-low px-2.5 py-1 text-on-surface hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-forest"
                >
                  Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(list.id)}
                  className="rounded-sm px-2.5 py-1 text-on-surface-variant hover:text-error focus-visible:outline-2 focus-visible:outline-forest"
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
