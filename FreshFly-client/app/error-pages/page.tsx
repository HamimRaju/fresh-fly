import type { Metadata } from "next";
import { ErrorPagesShowcase } from "../../src/views/ErrorPagesShowcase";

/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = {
  title: "404 & Global Error Pages — Fresh Fly",
  description: "Reusable error, recovery, session, and offline screens for Fresh Fly.",
};

export default function Page() {
  return <ErrorPagesShowcase />;
}
