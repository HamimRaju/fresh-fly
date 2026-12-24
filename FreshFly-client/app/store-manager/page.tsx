import type { Metadata } from "next";
import { ManagerOverviewPage } from "../../src/views/ManagerOverviewPage";

/** Store Manager Overview — converted from stitch/freshfly_store_manager_dashboard_overview.html. */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = { title: "Store Overview — Fresh Fly Manager" };

export default function Page() {
  return <ManagerOverviewPage />;
}
