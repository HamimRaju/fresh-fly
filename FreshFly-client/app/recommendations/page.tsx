import type { Metadata } from "next";
import { RecommendationsPage } from "../../src/views/RecommendationsPage";

/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = {
  title: "Product Recommendations & Alternatives — Fresh Fly",
  description:
    "Compare similar products, budget alternatives, frequently bought together bundles, and meal-based suggestions.",
};

export default function Page() {
  return <RecommendationsPage />;
}
