import type { Metadata } from "next";
import { AdminStoreManagersPage } from "../../../src/views/AdminStoreManagersPage";

/** Store Manager Management — converted from stitch/freshfly_admin_store_manager_management.html. */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = { title: "Store Managers — Fresh Fly Admin" };

export default function Page() {
  return <AdminStoreManagersPage />;
}
