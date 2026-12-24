import { Suspense } from "react";
import type { Metadata } from "next";
import { OrderConfirmationPage } from "../../src/views/OrderConfirmationPage";
import { OrderDetailsSkeleton } from "../../src/components/ui/Skeletons";
import { Skeleton } from "../../src/components/ui/Skeleton";

/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = { title: "Payment & Order Confirmation — Fresh Fly" };

// useSearchParams (status/method) requires a Suspense boundary (Next.js 16).
export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-12 sm:px-6">
          <Skeleton className="h-48 w-full rounded-xl" />
          <OrderDetailsSkeleton />
        </div>
      }
    >
      <OrderConfirmationPage />
    </Suspense>
  );
}
