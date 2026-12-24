import type { Metadata } from "next";
import { AdminUsersPage } from "../../../src/views/AdminUsersPage";

/** Users & Customers — converted from stitch/freshfly_admin_users_customers.html. */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = { title: "Users & Customers — Fresh Fly Admin" };

export default function Page() {
  return <AdminUsersPage />;
}
