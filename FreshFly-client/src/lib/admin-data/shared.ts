/**
 * Shared Phase-1 mock data for the Admin screens (converted from the Stitch
 * HTML in /stitch). Per-domain slices live beside this file (overview.ts,
 * people.ts, catalogue.ts, orders.ts, support.ts, settings.ts) so swapping
 * in the REST API later touches only src/lib/admin-data/.
 * TODO(phase-2): replace with GET /api/admin/* — admin rights must be
 * enforced server-side; never trust a frontend role claim.
 */
import { formatPrice } from "../shop-data";

export { formatPrice };

export const ADMIN = {
  name: "Sarah Chen",
  role: "Super Admin",
  accountId: "ADM-001",
  email: "sarah.chen@freshfly.example",
  phone: "+880 1711-004821",
  memberSince: "12 March 2025",
} as const;

export interface AdminAlert {
  title: string;
  detail: string;
}

/** Topbar notifications — from freshfly_admin_dashboard_layout.html. */
export const ADMIN_ALERTS: AdminAlert[] = [
  { title: "4 store applications pending", detail: "Store Managers queue" },
  { title: "Daily payout batch ready", detail: "Transactions • Sample alert" },
];

/** Crumb label per admin route (Shell breadcrumb). */
export const ADMIN_CRUMBS: Record<string, string> = {
  "/admin": "Overview",
  "/admin/analytics": "Analytics",
  "/admin/users": "Users & Customers",
  "/admin/store-managers": "Store Managers",
  "/admin/stores": "Stores",
  "/admin/products": "Products",
  "/admin/orders": "Orders",
  "/admin/transactions": "Transactions & Payments",
  "/admin/help": "Help & Support",
  "/admin/settings": "Settings",
};

export function adminCrumbFor(pathname: string): string {
  if (ADMIN_CRUMBS[pathname]) return ADMIN_CRUMBS[pathname];
  return "Overview";
}
