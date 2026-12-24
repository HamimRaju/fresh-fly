import type { Metadata } from "next";
import { ManagerProductsPage } from "../../../src/views/ManagerProductsPage";

/** Products & Inventory — converted from stitch/freshfly_store_manager_products_inventory.html. */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = { title: "Products & Inventory — Fresh Fly Manager" };

export default function Page() {
  return <ManagerProductsPage />;
}
