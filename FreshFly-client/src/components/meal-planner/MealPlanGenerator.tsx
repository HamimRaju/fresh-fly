"use client";

import { ChevronDown, Sparkles } from "lucide-react";

interface MealPlanGeneratorProps {
  servings: string;
  budget: string;
  duration: string;
  mealsPerDay: string;
  onServingsChange: (v: string) => void;
  onBudgetChange: (v: string) => void;
  onDurationChange: (v: string) => void;
  onMealsPerDayChange: (v: string) => void;
  onGenerate: () => void;
}

export function MealPlanGenerator({
  servings,
  budget,
  duration,
  mealsPerDay,
  onServingsChange,
  onBudgetChange,
  onDurationChange,
  onMealsPerDayChange,
  onGenerate,
}: MealPlanGeneratorProps) {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-outline-variant bg-surface-container-low p-5">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-headline text-headline-sm text-deep-forest-green">
            Generate AI Meal Plan
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Set servings, budget, and duration. Optional dietary or pantry preferences stay tucked
            away until needed.
          </p>
        </div>
        <button
          type="button"
          onClick={onGenerate}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-sm bg-deep-forest-green px-4 font-label text-label-md text-on-primary transition-colors hover:bg-primary focus-visible:outline-2 focus-visible:outline-forest"
        >
          <Sparkles className="size-4" aria-hidden="true" />
          Generate Weekly Plan
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">
            People / Servings
          </span>
          <select
            value={servings}
            onChange={(e) => onServingsChange(e.target.value)}
            className="h-10 rounded-sm border-outline-variant bg-surface px-3 font-body text-body-sm text-on-surface focus:border-primary focus:ring-primary"
          >
            <option value="1">1 person</option>
            <option value="2">2 people (default)</option>
            <option value="4">4 people (family)</option>
            <option value="6">6 people</option>
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">
            Weekly Budget (BDT)
          </span>
          <select
            value={budget}
            onChange={(e) => onBudgetChange(e.target.value)}
            className="h-10 rounded-sm border-outline-variant bg-surface px-3 font-body text-body-sm text-on-surface focus:border-primary focus:ring-primary"
          >
            <option value="2500">Up to ৳2,500</option>
            <option value="4000">Up to ৳4,000</option>
            <option value="6000">Up to ৳6,000</option>
            <option value="flexible">Flexible budget</option>
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">
            Planning Duration
          </span>
          <select
            value={duration}
            onChange={(e) => onDurationChange(e.target.value)}
            className="h-10 rounded-sm border-outline-variant bg-surface px-3 font-body text-body-sm text-on-surface focus:border-primary focus:ring-primary"
          >
            <option value="3">3 Days</option>
            <option value="5">5 Days (Weekdays)</option>
            <option value="7">7 Days (Mon–Sun)</option>
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">Meals per Day</span>
          <select
            value={mealsPerDay}
            onChange={(e) => onMealsPerDayChange(e.target.value)}
            className="h-10 rounded-sm border-outline-variant bg-surface px-3 font-body text-body-sm text-on-surface focus:border-primary focus:ring-primary"
          >
            <option value="2">2 meals (Lunch &amp; Dinner)</option>
            <option value="3">3 meals (Breakfast, Lunch, Dinner)</option>
            <option value="4">3 meals + Optional Snacks</option>
          </select>
        </label>
      </div>

      {/* Progressive Disclosure for Optional Preferences */}
      <details className="group pt-1">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 font-label text-label-sm text-primary hover:text-deep-forest-green">
          <span>Optional preferences (meal types, pantry items, dietary notes)</span>
          <ChevronDown
            className="size-4 transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <div className="mt-3 grid grid-cols-1 gap-3 border-t border-outline-variant pt-3 md:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">
              Preferred Meal Types
            </span>
            <div className="flex flex-wrap gap-2">
              {["Breakfast", "Lunch", "Dinner", "Snacks"].map((type) => (
                <label
                  key={type}
                  className="inline-flex items-center gap-1.5 rounded-sm border border-outline-variant bg-surface px-2.5 py-1 font-label text-label-sm"
                >
                  <input
                    type="checkbox"
                    defaultChecked
                    className="rounded-sm border-outline text-primary focus:ring-primary"
                  />
                  {type}
                </label>
              ))}
            </div>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-on-surface-variant">
              Already at Home (excluded if possible)
            </span>
            <input
              type="text"
              defaultValue="Basmati rice, olive oil, sea salt"
              placeholder="e.g., Rice, lentils, cooking oil"
              className="h-10 rounded-sm border-outline-variant bg-surface px-3 font-body text-body-sm text-on-surface focus:border-primary focus:ring-primary"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-on-surface-variant">
              User-Provided Dietary Preferences
            </span>
            <input
              type="text"
              defaultValue="Balanced home cooking, light dinners"
              placeholder="e.g., Vegetarian, no shellfish"
              className="h-10 rounded-sm border-outline-variant bg-surface px-3 font-body text-body-sm text-on-surface focus:border-primary focus:ring-primary"
            />
          </label>
        </div>
      </details>
    </section>
  );
}
