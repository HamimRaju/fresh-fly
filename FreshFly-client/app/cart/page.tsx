import type { Metadata } from "next";
import { CartPage } from "../../src/views/CartPage";

/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = { title: "My Cart — Fresh Fly" };

export default function Page() {
  return <CartPage />;
}
