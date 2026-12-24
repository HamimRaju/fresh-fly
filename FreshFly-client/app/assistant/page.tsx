import type { Metadata } from "next";
import { GroceryAssistantPage } from "../../src/views/GroceryAssistantPage";

/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = {
  title: "AI Grocery Shopping Assistant — Fresh Fly",
  description: "Plan meals, compare alternatives, and build smart grocery lists with Fresh Fly.",
};

export default function Page() {
  return <GroceryAssistantPage />;
}
