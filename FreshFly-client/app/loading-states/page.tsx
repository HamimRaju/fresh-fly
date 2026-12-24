import type { Metadata } from "next";
import { LoadingSystemPage } from "../../src/views/LoadingSystemPage";

/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = {
  title: "Global Loading & Skeleton Screens — Fresh Fly",
  description: "Reusable zero-layout-shift loading and skeleton patterns across Fresh Fly.",
};

export default function Page() {
  return <LoadingSystemPage />;
}
