import type { Metadata } from "next";
import { CheckoutPage } from "../../src/views/CheckoutPage";

/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = { title: "Checkout — Fresh Fly" };

export default function Page() {
  return <CheckoutPage />;
}
