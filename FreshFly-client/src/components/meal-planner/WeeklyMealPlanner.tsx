"use client";

import { PLANNER_DAYS, type MealsByDay, type PlannerDay } from "../../lib/ai-data";
import { cx } from "../../lib/cx";
import { CompactEmptyState } from "../ui/EmptyState";

interface WeeklyMealPlannerProps {
  mealsByDay: MealsByDay;
  activeDay: PlannerDay | "ALL";
  servingsDefault: string;
  onSelectDay: (day: PlannerDay | "ALL") => void;
  onAdjustServings: (day: PlannerDay, id: string, delta: number) => void;
  onReplaceMeal: (day: PlannerDay, id: string) => void;
  onRemoveMeal: (day: PlannerDay, id: string) => void;
  onConvertToList: () => void;
}

export function WeeklyMealPlanner({
  mealsByDay,
  activeDay,
  servingsDefault,
  onSelectDay,
  onAdjustServings,
  onReplaceMeal,
  onRemoveMeal,
  onConvertToList,
}: WeeklyMealPlannerProps) {
  const daysToRender: PlannerDay[] = activeDay === "ALL" ? [...PLANNER_DAYS] : [activeDay];
  const totalMeals = PLANNER_DAYS.reduce((sum, day) => sum + mealsByDay[day].length, 0);

  return (
    <section id="meal-planner-section" className="flex flex-col gap-4">
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-headline text-headline-sm text-deep-forest-green">
              Weekly Meal Plan
            </h2>
            <span className="rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green tabular-nums">
              Dec 21 – Dec 27
            </span>
          </div>
          <p className="mt-0.5 font-body text-body-sm text-on-surface-variant">
            {totalMeals} meals planned across 7 days · {servingsDefault} servings default · Ready to
            convert into grocery items.
          </p>
        </div>

        <button
          type="button"
          onClick={onConvertToList}
          className="h-9 self-start rounded-sm bg-primary px-3.5 font-label text-label-sm text-on-primary transition-colors hover:bg-deep-forest-green md:self-auto focus-visible:outline-2 focus-visible:outline-forest"
        >
          Generate Shopping List from Plan
        </button>
      </div>

      {/* Day Navigation Bar */}
      <div
        role="tablist"
        aria-label="Filter meal plan by day"
        className="flex flex-wrap items-center gap-1 self-start rounded-sm border border-outline-variant bg-surface-container p-1"
      >
        {PLANNER_DAYS.map((day) => {
          const active = activeDay === day;
          return (
            <button
              key={day}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectDay(day)}
              className={cx(
                "rounded-sm px-2.5 py-1 font-label text-label-sm transition-colors focus-visible:outline-2 focus-visible:outline-forest",
                active
                  ? "border border-outline-variant bg-surface-container-low text-deep-forest-green"
                  : "text-on-surface hover:text-deep-forest-green",
              )}
            >
              {day.slice(0, 3)}
            </button>
          );
        })}
        <button
          type="button"
          role="tab"
          aria-selected={activeDay === "ALL"}
          onClick={() => onSelectDay("ALL")}
          className={cx(
            "rounded-sm px-2.5 py-1 font-label text-label-sm transition-colors focus-visible:outline-2 focus-visible:outline-forest",
            activeDay === "ALL"
              ? "border border-outline-variant bg-surface-container-low text-deep-forest-green"
              : "text-on-surface hover:text-deep-forest-green",
          )}
        >
          All 7 Days
        </button>
      </div>

      {/* Meals Container */}
      <div className="flex flex-col gap-5">
        {daysToRender.map((day) => {
          const list = mealsByDay[day];
          return (
            <div
              key={day}
              className="flex flex-col gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4"
            >
              <div className="flex items-center justify-between gap-2 border-b border-outline-variant pb-2">
                <h3 className="font-headline text-title-md text-deep-forest-green">{day}</h3>
                <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
                  {list.length} {list.length === 1 ? "meal" : "meals"}
                </span>
              </div>

              {list.length === 0 ? (
                <CompactEmptyState message={`No meals planned for ${day}.`} />
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {list.map((meal) => (
                    <article
                      key={meal.id}
                      className="flex flex-col gap-2.5 rounded-md border border-outline-variant bg-surface p-3"
                    >
                      <div className="relative">
                        <img
                          src={meal.image}
                          alt={meal.name}
                          loading="lazy"
                          decoding="async"
                          className="h-32 w-full rounded-sm border border-outline-variant object-cover"
                        />
                        <span className="absolute top-2 left-2 rounded-sm border border-outline-variant bg-surface-container-low px-2 py-0.5 font-label text-label-sm text-deep-forest-green">
                          {meal.slot}
                        </span>
                      </div>
                      <div className="flex flex-col gap-1">
                        <h4 className="truncate font-headline text-title-md leading-snug text-deep-forest-green">
                          {meal.name}
                        </h4>
                        <p className="font-body text-body-sm text-on-surface-variant">
                          {meal.desc}
                        </p>
                        <p className="mt-0.5 font-label text-label-sm text-primary">
                          Ingredients: {meal.ingredients}
                        </p>
                      </div>
                      <div className="mt-auto flex items-center justify-between gap-2 border-t border-outline-variant pt-2">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-label={`Decrease servings for ${meal.name}`}
                            onClick={() => onAdjustServings(day, meal.id, -1)}
                            className="flex size-6 items-center justify-center rounded-sm border border-outline-variant bg-surface-container-low font-label text-label-sm text-on-surface hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-forest"
                          >
                            −
                          </button>
                          <span className="font-label text-label-sm text-on-surface tabular-nums">
                            {meal.servings} serv
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase servings for ${meal.name}`}
                            onClick={() => onAdjustServings(day, meal.id, 1)}
                            className="flex size-6 items-center justify-center rounded-sm border border-outline-variant bg-surface-container-low font-label text-label-sm text-on-surface hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-forest"
                          >
                            +
                          </button>
                        </div>
                        <div className="flex items-center gap-2 font-label text-label-sm">
                          <button
                            type="button"
                            onClick={() => onReplaceMeal(day, meal.id)}
                            className="text-primary hover:underline focus-visible:outline-2 focus-visible:outline-forest"
                          >
                            Replace
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveMeal(day, meal.id)}
                            className="text-on-surface-variant hover:text-error focus-visible:outline-2 focus-visible:outline-forest"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
