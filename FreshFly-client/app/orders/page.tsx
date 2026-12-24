import type { Metadata } from "next";
import { CustomerOrdersPage } from "../../src/views/CustomerOrdersPage";

/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = { title: "My Orders — Fresh Fly" };

export default function Page() {
  return <CustomerOrdersPage />;
}
