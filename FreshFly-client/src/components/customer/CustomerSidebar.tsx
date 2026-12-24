"use client";

import type { ComponentType, ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CalendarDays, Heart, LayoutDashboard, LifeBuoy, Loader2, LogOut, ReceiptText, Settings, ShoppingCart, Sparkles } from "lucide-react";
import { useCart } from "../../lib/cart-context";
import { signOut } from "../../lib/auth-client";
import { cx } from "../../lib/cx";
import { useState } from "react";

interface NavItem {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" }>;
  badge?: number;
  activeOn: (pathname: string) => boolean;
}

/**
 * Customer account navigation from the Stitch dashboard/cart shell,
 * adapted to this app's shared layout (global Navbar/Footer stay on top;
 * the sidebar becomes a sticky panel ≥md and a chip bar below it).
 * Routes: Overview /dashboard, Cart /cart, Orders /orders (+/[id]),
 * Wishlist /wishlist, Profile Settings /profile, Help & Support /support.
 */
export function CustomerSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { count, wishlist } = useCart();
  const [signingOut, setSigningOut] = useState(false);
  const wishlistCount = Object.values(wishlist).filter(Boolean).length;

  const items: NavItem[] = [
    { href: "/dashboard", label: "Overview", icon: LayoutDashboard, activeOn: (p) => p === "/dashboard" },
    { href: "/cart", label: "My Cart", icon: ShoppingCart, badge: count, activeOn: (p) => p === "/cart" },
    { href: "/orders", label: "My Orders", icon: ReceiptText, activeOn: (p) => p.startsWith("/orders") },
    { href: "/wishlist", label: "My Wishlist", icon: Heart, badge: wishlistCount, activeOn: (p) => p === "/wishlist" },
    { href: "/assistant", label: "AI Assistant", icon: Sparkles, activeOn: (p) => p.startsWith("/assistant") },
    { href: "/meal-planner", label: "Meal Planner", icon: CalendarDays, activeOn: (p) => p.startsWith("/meal-planner") },
    { href: "/profile", label: "Profile Settings", icon: Settings, activeOn: (p) => p === "/profile" },
    { href: "/support", label: "Help & Support", icon: LifeBuoy, activeOn: (p) => p === "/support" },
  ];

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
      router.push("/");
      router.refresh();
    }
  }

  const itemClasses = (active: boolean) =>
    cx(
      "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-forest",
      active ? "bg-softlime text-forest" : "text-muted hover:bg-cream hover:text-forest",
    );

  return (
    <>
      {/* ≥md: sticky sidebar panel */}
      <aside aria-label="Customer Navigation"
        className="sticky top-24 hidden h-fit rounded-xl border border-line bg-white p-3 shadow-sm md:block">
        <nav aria-label="Account Sections" className="flex flex-col gap-1">
          {items.map((item) => (
            <Link key={item.label} href={item.href} aria-current={item.activeOn(pathname) ? "page" : undefined}
              className={itemClasses(item.activeOn(pathname))}>
              <item.icon className="size-5 shrink-0" aria-hidden="true" />
              <span className="flex-1">{item.label}</span>
              {!!item.badge && (
                <span className="rounded-full bg-cream px-2 py-0.5 text-xs font-semibold text-forest tabular-nums">
                  {item.badge}
                </span>
              )}
            </Link>
          ))}
        </nav>
        <div className="mt-3 flex flex-col gap-1 border-t border-line pt-3">
          <button type="button" onClick={() => void handleSignOut()} disabled={signingOut}
            className={cx(itemClasses(false), "w-full text-left hover:text-error disabled:opacity-60")}>
            {signingOut
              ? <Loader2 className="size-5 shrink-0 animate-spin" aria-hidden="true" />
              : <LogOut className="size-5 shrink-0" aria-hidden="true" />}
            {signingOut ? "Signing out…" : "Logout"}
          </button>
        </div>
      </aside>

      {/* <md: horizontal chip bar (replaces the Stitch bottom nav under the shared layout) */}
      <nav aria-label="Customer Navigation"
        className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:hidden">
        {items.map((item) => (
          <Link key={item.label} href={item.href} aria-current={item.activeOn(pathname) ? "page" : undefined}
            className={cx("inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-forest",
              item.activeOn(pathname) ? "bg-forest text-white" : "border border-line bg-white text-forest")}>
            <item.icon className="size-4" aria-hidden="true" /> {item.label}
            {!!item.badge && <span className="tabular-nums">({item.badge})</span>}
          </Link>
        ))}
      </nav>
    </>
  );
}

/** Two-column account shell: sidebar + content (used by Dashboard & Cart). */
export function CustomerShell({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto grid w-full max-w-7xl grid-cols-1 items-start gap-6 px-4 py-8 sm:px-6 md:grid-cols-[220px_minmax(0,1fr)] lg:px-8">
      <CustomerSidebar />
      <div className="min-w-0 pb-4 md:pb-0">{children}</div>
    </div>
  );
}
