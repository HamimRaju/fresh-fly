import type { Metadata } from "next";
import { AdminOverviewPage } from "../../src/views/AdminOverviewPage";

/** Marketplace Overview — converted from stitch/freshfly_admin_marketplace_overview.html. */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = { title: "Marketplace Overview — Fresh Fly Admin" };

export default function Page() {
  return <AdminOverviewPage />;
}
