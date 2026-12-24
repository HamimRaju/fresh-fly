import type { Metadata } from "next";
import { AddProductPage } from "../../../../src/views/AddProductPage";

/** Add New Product — converted from stitch/freshfly_store_manager_add_new_product.html. */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = { title: "Add New Product — Fresh Fly Manager" };

export default function Page() {
  return <AddProductPage />;
}
