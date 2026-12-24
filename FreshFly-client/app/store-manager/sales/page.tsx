import type { Metadata } from "next";
import { ManagerSalesPage } from "../../../src/views/ManagerSalesPage";

/** Sales & Transactions — converted from stitch/freshfly_store_manager_sales_transactions.html. */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = { title: "Sales & Transactions — Fresh Fly Manager" };

export default function Page() {
  return <ManagerSalesPage />;
}
