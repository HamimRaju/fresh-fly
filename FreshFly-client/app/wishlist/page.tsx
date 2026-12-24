import type { Metadata } from "next";
import { WishlistPage } from "../../src/views/WishlistPage";

/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for pages */
export const metadata: Metadata = { title: "My Wishlist — Fresh Fly" };

export default function Page() {
  return <WishlistPage />;
}
