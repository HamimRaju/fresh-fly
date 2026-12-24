import type { Metadata } from "next";
import { AssistantStatesPage } from "../../../src/views/AssistantStatesPage";

/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = {
  title: "AI Assistant Loading, Error & Usage States — Fresh Fly",
  description: "Reusable loading, streaming, error recovery, and usage-limit states for the Fresh Fly assistant.",
};

export default function Page() {
  return <AssistantStatesPage />;
}
