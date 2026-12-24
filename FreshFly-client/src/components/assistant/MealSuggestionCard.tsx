"use client";

import type { MealSuggestionInfo } from "../../lib/ai-data";

interface MealSuggestionCardProps {
  suggestion: MealSuggestionInfo;
  onAddIngredients: (productIds: string[], label: string) => void;
}

export function MealSuggestionCard({ suggestion, onAddIngredients }: MealSuggestionCardProps) {
  return (
    <article className="flex flex-col gap-4 rounded-lg border border-outline-variant bg-surface-container-low p-5">
      <div className="flex flex-col justify-between gap-2 border-b border-outline-variant pb-3 sm:flex-row sm:items-center">
        <div>
          <span className="font-label text-label-sm uppercase tracking-wider text-primary">
            Meal Suggestion
          </span>
          <h2 className="font-headline text-title-md text-deep-forest-green">{suggestion.title}</h2>
          <p className="font-body text-body-sm text-on-surface-variant text-balance">
            {suggestion.subtitle}
          </p>
        </div>
        <span className="self-start rounded-sm bg-surface-container px-2.5 py-1 font-label text-label-sm text-on-surface sm:self-auto">
          {suggestion.prepTime}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 text-body-sm sm:grid-cols-2">
        <div>
          <h3 className="mb-1.5 font-label text-label-md text-deep-forest-green">
            Ingredients &amp; Quantities
          </h3>
          <ul className="space-y-1 text-on-surface">
            {suggestion.ingredients.map((line) => (
              <li key={line}>• {line}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="mb-1.5 font-label text-label-md text-deep-forest-green">
            Unit &amp; Quantity Quick Guide
          </h3>
          <ul className="space-y-1 text-on-surface-variant">
            {suggestion.unitGuide.map((item) => (
              <li key={item.term}>
                • <strong className="text-deep-forest-green">{item.term}</strong> {item.detail}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex justify-end border-t border-outline-variant pt-2">
        <button
          type="button"
          onClick={() => onAddIngredients(suggestion.productIds, suggestion.title)}
          className="h-9 rounded-sm border border-primary/30 bg-primary-container px-4 font-label text-label-md text-deep-forest-green transition-colors hover:bg-primary hover:text-on-primary focus-visible:outline-2 focus-visible:outline-forest"
        >
          {suggestion.bundleLabel}
        </button>
      </div>
    </article>
  );
}
