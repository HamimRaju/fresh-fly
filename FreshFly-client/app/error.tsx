"use client";

import { useEffect } from "react";
import { GlobalErrorFallback } from "../src/components/errors/ErrorScreens";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log unexpected client/route errors without exposing internals to the UI.
    console.error("FreshFly route error:", error.digest ?? error.message);
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-gutter-md py-12 md:px-gutter-xl">
      <GlobalErrorFallback onRetry={reset} />
    </main>
  );
}
