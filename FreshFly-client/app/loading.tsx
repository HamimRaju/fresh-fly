import { PageLoading, RouteLoading } from "../src/components/ui/Skeletons";

export default function Loading() {
  return (
    <div className="flex min-h-[50vh] flex-col">
      <RouteLoading />
      <PageLoading className="flex-1" />
    </div>
  );
}
