import type { Metadata } from "next";
import { MealPlannerPage } from "../../src/views/MealPlannerPage";

/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = {
  title: "AI Shopping Lists & Meal Planning — Fresh Fly",
  description:
    "Plan weekly meals, convert ingredients to a smart shopping list, and add matched groceries to your Fresh Fly cart.",
};

export default function Page() {
  return <MealPlannerPage />;
}
