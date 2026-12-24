import type { Metadata } from "next";
import { AdminStoresPage } from "../../../src/views/AdminStoresPage";

/** Store Management — converted from stitch/freshfly_admin_store_management.html. */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = { title: "Stores — Fresh Fly Admin" };

export default function Page() {
  return <AdminStoresPage />;
}
