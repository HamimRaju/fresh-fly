import type { Metadata } from "next";
import { AdminProductsPage } from "../../../src/views/AdminProductsPage";

/** Product Management (Admin) — converted from stitch/freshfly_admin_product_management.html. */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = { title: "Product Management — Fresh Fly Admin" };

export default function Page() {
  return <AdminProductsPage />;
}
