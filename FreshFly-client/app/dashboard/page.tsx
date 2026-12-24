import type { Metadata } from "next";
import { CustomerDashboardPage } from "../../src/views/CustomerDashboardPage";

/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = { title: "Customer Dashboard — Fresh Fly" };

export default function Page() {
  return <CustomerDashboardPage />;
}
