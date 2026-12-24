import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminShell } from "../../src/components/admin/AdminShell";

/**
 * Admin segment layout — converted from
 * stitch/freshfly_admin_dashboard_layout.html.
 * Shared by Overview / Analytics / Users & Customers / Store Managers /
 * Stores / Products / Orders / Transactions / Help / Settings so the
 * sidebar + topbar are built once. The root layout hides the public
 * Navbar/Footer here.
 */
/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for layouts */
export const metadata: Metadata = {
  title: "Admin — Fresh Fly",
  description: "Fresh Fly admin: marketplace overview, analytics, users, stores, products, orders, transactions, and settings.",
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
