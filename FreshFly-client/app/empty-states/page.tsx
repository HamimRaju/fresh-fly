import type { Metadata } from "next";
import { EmptyStatesPage } from "../../src/views/EmptyStatesPage";

/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = {
  title: "Global Empty States System — Fresh Fly",
  description: "Reusable empty state variants and patterns across Fresh Fly modules.",
};

export default function Page() {
  return <EmptyStatesPage />;
}
