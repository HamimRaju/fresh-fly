import { Suspense } from "react";
import { ShopPage } from "../../src/views/ShopPage";
import { ShopPageSkeleton } from "../../src/components/ui/Skeletons";

// useSearchParams (URL-synced filters) requires a Suspense boundary in Next.js.
export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <ShopPageSkeleton cards={6} />
        </div>
      }
    >
      <ShopPage />
    </Suspense>
  );
}
