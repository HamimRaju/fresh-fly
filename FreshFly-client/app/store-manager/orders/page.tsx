import type { Metadata } from "next";
import { ManagerOrdersPage } from "../../../src/views/ManagerOrdersPage";

/** Manage Orders — converted from stitch/freshfly_store_manager_manage_orders.html. */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = { title: "Manage Orders — Fresh Fly Manager" };

export default function Page() {
  return <ManagerOrdersPage />;
}
