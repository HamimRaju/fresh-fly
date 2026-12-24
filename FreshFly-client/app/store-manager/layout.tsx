import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ManagerShell } from "../../src/components/manager/ManagerShell";

/**
 * Store Manager segment layout — converted from
 * stitch/freshfly_store_manager_dashboard_layout.html.
 * Shared by Overview / My Store / Add Product / Products / Edit Product /
 * Orders / Order Fulfilment / Sales / Help / Settings so the sidebar +
 * topbar are built once. The root layout hides the public Navbar/Footer here.
 */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for layouts */
export const metadata: Metadata = {
  title: "Store Manager — Fresh Fly",
  description: "Manage your Fresh Fly store: overview, catalogue, orders, sales, and account settings.",
};

export default function StoreManagerLayout({ children }: { children: ReactNode }) {
  return <ManagerShell>{children}</ManagerShell>;
}
