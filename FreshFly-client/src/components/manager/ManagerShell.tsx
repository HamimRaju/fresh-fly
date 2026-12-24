"use client";

import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  BadgePercent, Bell, ChevronDown, ChevronLeft, LayoutDashboard, LifeBuoy, Loader2, LogOut,
  Package, ReceiptText, Search, Settings, ShoppingBag, Store, X,
} from "lucide-react";
import { cx } from "../../lib/cx";
import { signOut, useSession } from "../../lib/auth-client";
import { fetchOwnStore } from "../../lib/manager-api";


interface NavItem {
  href?: string;
  label: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" }>;
  badge?: number;
  /** Not yet provided by a Stitch screen — rendered disabled, never a dead link. */
  soon?: boolean;
  activeOn: (p: string) => boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/store-manager", label: "Store Overview", icon: LayoutDashboard, activeOn: (p) => p === "/store-manager" },
  { href: "/store-manager/my-store", label: "My Store", icon: Store, activeOn: (p) => p.startsWith("/store-manager/my-store") },
  { href: "/store-manager/products", label: "Products", icon: Package, activeOn: (p) => p.startsWith("/store-manager/products") && !p.startsWith("/store-manager/products/new") },
  { href: "/store-manager/products/new", label: "Add Product", icon: ShoppingBag, activeOn: (p) => p.startsWith("/store-manager/products/new") },
  { href: "/store-manager/orders", label: "Manage Orders", icon: ReceiptText, activeOn: (p) => p.startsWith("/store-manager/orders") },
  { href: "/store-manager/sales", label: "Sales & Transactions", icon: BadgePercent, activeOn: (p) => p.startsWith("/store-manager/sales") },
  { href: "/store-manager/my-store", label: "Store Profile", icon: Store, activeOn: () => false },
  { href: "/store-manager/settings", label: "Settings", icon: Settings, activeOn: (p) => p.startsWith("/store-manager/settings") },
  { href: "/store-manager/help", label: "Help & Support", icon: LifeBuoy, activeOn: (p) => p.startsWith("/store-manager/help") },
];

const CRUMBS: Record<string, string> = {
  "/store-manager": "Store Overview",
  "/store-manager/my-store": "My Store",
  "/store-manager/products": "Products & Inventory",
  "/store-manager/products/new": "Add Product",
  "/store-manager/orders": "Manage Orders",
  "/store-manager/sales": "Sales & Transactions",
  "/store-manager/settings": "Account Settings",
  "/store-manager/help": "Help & Support",
};

function crumbFor(pathname: string): string {
  if (CRUMBS[pathname]) return CRUMBS[pathname];
  if (pathname.startsWith("/store-manager/products/") && pathname.endsWith("/edit")) return "Edit Product";
  if (pathname.startsWith("/store-manager/products/")) return "Products & Inventory";
  if (pathname.startsWith("/store-manager/orders/")) return "Order Details";
  if (pathname.startsWith("/store-manager/orders")) return "Manage Orders";
  return "Store Overview";
}

const itemClasses = (active: boolean, soon?: boolean) =>
  cx(
    "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-forest",
    active
      ? "border border-brand/20 bg-softlime text-forest"
      : soon
        ? "cursor-not-allowed text-muted/70"
        : "text-muted hover:bg-cream hover:text-forest",
  );

/**
 * Store Manager shell — converted from
 * stitch/freshfly_store_manager_dashboard_layout.html (shared by Overview,
 * My Store, and Add Product via app/store-manager/layout.tsx).
 * Deliberately NOT wrapped in CustomerShell: this is the full app shell
 * (sidebar + topbar) and the root layout hides the public Navbar/Footer
 * on /store-manager routes.
 * UX guard only: the API enforces store-manager role + store ownership server-side (403) regardless.
 */
export function ManagerShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, isPending: sessionPending } = useSession();
  const user = session?.user;
  const userRole = user && typeof user === "object" ? (user as Record<string, unknown>).role : undefined;
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [storeName, setStoreName] = useState("Store Manager");
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const displayName = user?.name ?? "Store Manager";
  const initials = displayName.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  const crumb = crumbFor(pathname);

  useEffect(() => {
    if (sessionPending || userRole !== "store_manager") return;
    const controller = new AbortController();
    void fetchOwnStore(controller.signal)
      .then((store) => setStoreName(store.name))
      .catch(() => {
        if (!controller.signal.aborted) setStoreName("Store Manager");
      });
    return () => controller.abort();
  }, [sessionPending, userRole]);

  // Close menus on navigation / outside click / Escape.
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setDrawerOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
  }
  useEffect(() => {
    function onPointerDown(e: PointerEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") { setNotifOpen(false); setProfileOpen(false); setDrawerOpen(false); }
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
      router.push("/login");
      router.refresh();
    }
  }

  const navContent = (
    <>
      <div className={cx("flex items-center gap-2.5 border-b border-line px-4 py-4", collapsed && "md:justify-center md:px-2")}>
        <Link href="/store-manager" className="min-w-0 rounded focus-visible:outline-2 focus-visible:outline-forest" aria-label="FreshFly Store Manager Home">
          <Image src="/images/freshfly-logo.png" alt="FreshFly" width={120} height={94} className="h-8 w-auto object-contain" />
        </Link>
        {!collapsed && (
          <span className="rounded border border-line bg-cream px-2 py-0.5 text-xs font-semibold tracking-wider text-forest uppercase">
            Manager
          </span>
        )}
      </div>

      <nav aria-label="Store Manager Navigation" className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
        {NAV_ITEMS.map((item) => {
          const active = item.activeOn(pathname);
          const inner = (
            <>
              <item.icon className={cx("size-5 shrink-0", active && "text-brand")} aria-hidden="true" />
              {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
              {!collapsed && !!item.badge && (
                <span className="rounded-full bg-cream px-2 py-0.5 text-xs font-semibold text-forest tabular-nums">{item.badge}</span>
              )}
              {!collapsed && item.soon && <span className="text-[10px] font-semibold tracking-wide text-muted uppercase">Soon</span>}
            </>
          );
          const title = item.soon ? `${item.label} — coming in a later step` : item.label;
          return item.href ? (
            <Link key={item.label} href={item.href} title={collapsed ? title : undefined}
              aria-current={active ? "page" : undefined} className={cx(itemClasses(active), collapsed && "md:justify-center md:px-2")}>
              {inner}
            </Link>
          ) : (
            <span key={item.label} title={title} aria-disabled="true" className={cx(itemClasses(false, true), collapsed && "md:justify-center md:px-2")}>
              {inner}
            </span>
          );
        })}
      </nav>

      <div className="border-t border-line p-3">
        {user ? (
          <button type="button" onClick={() => void handleSignOut()} disabled={signingOut}
            title={collapsed ? "Logout" : undefined}
            className={cx(itemClasses(false), "w-full hover:text-error disabled:opacity-60", collapsed && "md:justify-center md:px-2")}>
            {signingOut
              ? <Loader2 className="size-5 shrink-0 animate-spin" aria-hidden="true" />
              : <LogOut className="size-5 shrink-0" aria-hidden="true" />}
            {!collapsed && <span className="flex-1">{signingOut ? "Signing out…" : "Logout"}</span>}
          </button>
        ) : (
          <Link href="/login" title={collapsed ? "Logout" : undefined}
            className={cx(itemClasses(false), "hover:text-error", collapsed && "md:justify-center md:px-2")}>
            <LogOut className="size-5 shrink-0" aria-hidden="true" />
            {!collapsed && <span className="flex-1">Logout</span>}
          </Link>
        )}
      </div>
    </>
  );

  if (!sessionPending && userRole !== "store_manager") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface px-4">
        <div className="max-w-md rounded-lg border border-line bg-white p-6 text-center shadow-sm">
          <h1 className="font-headline text-headline-sm text-forest">Store Manager access required</h1>
          <p className="mt-2 text-sm text-muted">
            {user ? "This area is for store-manager accounts. The server also scopes every call to your assigned store." : "Sign in with a store-manager account to continue."}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Link href="/login" className="inline-flex h-10 items-center rounded-md bg-brand px-4 text-sm font-semibold text-white hover:bg-forest">Sign In</Link>
            <Link href="/" className="inline-flex h-10 items-center rounded-md border border-line px-4 text-sm font-medium text-forest hover:bg-cream">Home</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-surface">
      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 bg-forest/40 md:hidden" aria-hidden="true" onClick={() => setDrawerOpen(false)} />
      )}
      <aside
        aria-label="Store Manager Navigation"
        className={cx(
          "fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col border-r border-line bg-white transition-transform duration-300 ease-card-lift md:sticky md:top-0 md:h-screen md:translate-x-0",
          drawerOpen ? "translate-x-0" : "-translate-x-full",
          collapsed && "md:w-20",
        )}
      >
        <button type="button" onClick={() => setDrawerOpen(false)} aria-label="Close navigation menu"
          className="absolute top-3 right-3 rounded border border-line p-1.5 text-muted hover:text-forest focus-visible:outline-2 focus-visible:outline-forest md:hidden">
          <X className="size-4" aria-hidden="true" />
        </button>
        {navContent}
      </aside>

      <div className="min-w-0 flex-1">
        {/* Topbar */}
        <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
            <button type="button" onClick={() => setDrawerOpen(true)} aria-label="Open navigation menu"
              className="rounded border border-line bg-white p-2 text-forest focus-visible:outline-2 focus-visible:outline-forest md:hidden">
              <span className="block size-5" aria-hidden="true">
                <span className="mt-1 block h-0.5 w-5 bg-current" /><span className="mt-1.5 block h-0.5 w-5 bg-current" /><span className="mt-1.5 block h-0.5 w-5 bg-current" />
              </span>
            </button>
            <button type="button" onClick={() => setCollapsed((v) => !v)} aria-expanded={!collapsed} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden rounded border border-line bg-white p-2 text-muted hover:text-forest focus-visible:outline-2 focus-visible:outline-forest md:inline-flex">
              <ChevronLeft className={cx("size-4 transition-transform", collapsed && "rotate-180")} aria-hidden="true" />
            </button>

            <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-sm sm:flex">
              <span className="truncate font-medium text-forest">My Store</span>
              <span aria-hidden="true" className="text-muted">/</span>
              <span aria-current="page" className="truncate text-muted">{crumb}</span>
            </nav>

            <div className="ml-auto flex items-center gap-2">
              <label className="relative hidden lg:block">
                <span className="sr-only">Search store catalogue or SKUs</span>
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                <input type="search" placeholder="Search products or SKUs…"
                  className="h-9 w-64 rounded-md border border-line bg-white pr-3 pl-9 text-sm text-ink placeholder:text-muted focus:border-brand focus:outline-2 focus:outline-brand/30 xl:w-72" />
              </label>


              <div className="relative" ref={notifRef}>
                <button type="button" onClick={() => { setNotifOpen((v) => !v); setProfileOpen(false); }}
                  aria-expanded={notifOpen} aria-haspopup="menu" aria-label="Store alerts"
                  className="relative flex size-9 items-center justify-center rounded-md border border-line bg-white text-ink transition-colors hover:bg-cream focus-visible:outline-2 focus-visible:outline-forest">
                  <Bell className="size-5" aria-hidden="true" />
                </button>
                {notifOpen && (
                  <div role="menu" aria-label="Store Alerts" className="absolute right-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-lg border border-line bg-white p-1.5 shadow-lg">
                    <p className="px-3 py-2 text-xs font-semibold tracking-wide text-muted uppercase">
                      Store Alerts
                    </p>
                    <p className="px-3 py-2 text-sm text-muted">No store alerts yet.</p>
                  </div>
                )}
              </div>

              <div className="relative" ref={profileRef}>
                <button type="button" onClick={() => { setProfileOpen((v) => !v); setNotifOpen(false); }}
                  aria-expanded={profileOpen} aria-haspopup="menu" aria-label="Store manager account menu"
                  className="flex h-9 items-center gap-2 rounded-md border border-line bg-white pr-2.5 pl-1.5 transition-colors hover:bg-cream focus-visible:outline-2 focus-visible:outline-forest">
                  {user?.image ? (
                    <Image src={user.image} alt="" width={28} height={28} className="size-7 rounded-full object-cover" />
                  ) : (
                    <span className="flex size-7 items-center justify-center rounded-full bg-forest text-[11px] font-semibold text-white" aria-hidden="true">{initials}</span>
                  )}
                  <span className="hidden text-left md:block">
                    <span className="block max-w-28 truncate text-sm leading-tight font-semibold text-forest">{displayName}</span>
                    <span className="block max-w-28 truncate text-xs leading-tight text-muted">{storeName}</span>
                  </span>
                  <ChevronDown className="hidden size-4 text-muted md:block" aria-hidden="true" />
                </button>
                {profileOpen && (
                  <div role="menu" aria-label="Account" className="absolute right-0 top-full z-50 mt-2 w-56 rounded-lg border border-line bg-white p-1.5 shadow-lg">
                    <div className="px-3 py-2">
                      <p className="truncate text-sm font-semibold text-forest">{displayName}</p>
                      <p className="truncate text-xs text-muted">{user?.email ?? "Store Manager"}</p>
                    </div>
                    <Link role="menuitem" href="/store-manager/my-store" className="block rounded-md px-3 py-2 text-sm font-medium text-ink hover:bg-cream focus-visible:outline-2 focus-visible:outline-forest">Store Profile</Link>
                    <Link role="menuitem" href="/store-manager/settings" className="block rounded-md px-3 py-2 text-sm font-medium text-ink hover:bg-cream focus-visible:outline-2 focus-visible:outline-forest">Account Settings</Link>
                    <Link role="menuitem" href="/store-manager/help" className="block rounded-md px-3 py-2 text-sm font-medium text-ink hover:bg-cream focus-visible:outline-2 focus-visible:outline-forest">Help &amp; Support</Link>
                    {user ? (
                      <button type="button" role="menuitem" disabled={signingOut} onClick={() => void handleSignOut()}
                        className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-medium text-error hover:bg-cream disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-forest">
                        {signingOut ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <LogOut className="size-4" aria-hidden="true" />}
                        {signingOut ? "Signing out…" : "Logout"}
                      </button>
                    ) : (
                      <Link role="menuitem" href="/login" className="block rounded-md px-3 py-2 text-sm font-medium text-error hover:bg-cream focus-visible:outline-2 focus-visible:outline-forest">Logout</Link>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>
    </div>
  );
}
