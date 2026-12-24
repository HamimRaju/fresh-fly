import type { Metadata } from "next";
import { AdminTransactionsPage } from "../../../src/views/AdminTransactionsPage";

/** Transactions & Payments (Admin) — converted from stitch/freshfly_admin_transactions_payments.html. */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = { title: "Transactions & Payments — Fresh Fly Admin" };

export default function Page() {
  return <AdminTransactionsPage />;
}
