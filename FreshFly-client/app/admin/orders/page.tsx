import type { Metadata } from "next";
import { AdminOrdersPage } from "../../../src/views/AdminOrdersPage";

/** Marketplace Orders (Admin) — converted from stitch/freshfly_admin_marketplace_orders.html. */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = { title: "Marketplace Orders — Fresh Fly Admin" };

export default function Page() {
  return <AdminOrdersPage />;
}
