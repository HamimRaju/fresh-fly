"use client";

import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3, Bell, ChevronDown, ChevronLeft, LayoutGrid, LifeBuoy, Loader2, LogOut,
  Package, ReceiptText, Search, Settings, Store, Users, UserCog, X, Banknote, Database,
} from "lucide-react";
import { cx } from "../../lib/cx";
import { signOut, useSession } from "../../lib/auth-client";
import { adminCrumbFor } from "../../lib/admin-data/shared";

interface NavItem {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" }>;
  activeOn: (p: string) => boolean;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

/**
 * One Users & Customers screen serves both Stitch sidebar entries
 * ("User Management" + "Customers"), so it is a single nav item here.
 */
const NAV_GROUPS: NavGroup[] = [
  {
    label: "Core",
    items: [
      { href: "/admin", label: "Overview", icon: LayoutGrid, activeOn: (p) => p === "/admin" },
      { href: "/admin/analytics", label: "Analytics", icon: BarChart3, activeOn: (p) => p.startsWith("/admin/analytics") },
    ],
  },
  {
    label: "People",
    items: [
      { href: "/admin/users", label: "Users & Customers", icon: Users, activeOn: (p) => p.startsWith("/admin/users") },
      { href: "/admin/store-managers", label: "Store Managers", icon: UserCog, activeOn: (p) => p.startsWith("/admin/store-managers") },
    ],
  },
  {
    label: "Marketplace",
    items: [
      { href: "/admin/stores", label: "Stores", icon: Store, activeOn: (p) => p.startsWith("/admin/stores") },
      { href: "/admin/products", label: "Products", icon: Package, activeOn: (p) => p.startsWith("/admin/products") },
      { href: "/admin/orders", label: "Orders", icon: ReceiptText, activeOn: (p) => p.startsWith("/admin/orders") },
      { href: "/admin/transactions", label: "Transactions", icon: Banknote, activeOn: (p) => p.startsWith("/admin/transactions") },
    ],
  },
  {
    label: "System",
    items: [
      { href: "/admin/testing-data", label: "Test Data", icon: Database, activeOn: (p) => p.startsWith("/admin/testing-data") },
      { href: "/admin/settings", label: "Settings", icon: Settings, activeOn: (p) => p.startsWith("/admin/settings") },
      { href: "/admin/help", label: "Help & Support", icon: LifeBuoy, activeOn: (p) => p.startsWith("/admin/help") },
    ],
  },
];

const itemClasses = (active: boolean) =>
  cx(
    "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-forest",
    active
      ? "border border-brand/20 bg-softlime text-forest"
      : "text-muted hover:bg-cream hover:text-forest",
  );

/**
 * Admin shell — converted from stitch/freshfly_admin_dashboard_layout.html
 * (shared by Overview, Analytics, Users, Store Managers, Stores, Products,
 * Orders, Transactions, Help, Settings via app/admin/layout.tsx). The root
 * layout hides the public Navbar/Footer on /admin routes.
 * UX guard only: the API enforces admin role server-side (403) regardless.
 */
export function AdminShell({ children }: { children: ReactNode }) {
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
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const displayName = user?.name ?? "Admin";
  const initials = displayName.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  const crumb = adminCrumbFor(pathname);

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
        <Link href="/admin" className="min-w-0 rounded focus-visible:outline-2 focus-visible:outline-forest" aria-label="FreshFly Admin Home">
          <Image src="/images/freshfly-logo.png" alt="FreshFly" width={120} height={94} className="h-8 w-auto object-contain" />
        </Link>
        {!collapsed && (
          <span className="rounded bg-forest px-2 py-0.5 text-xs font-semibold tracking-wider text-white uppercase">
            Admin
          </span>
        )}
      </div>

      <nav aria-label="Admin Navigation" className="flex flex-1 flex-col gap-5 overflow-y-auto p-3">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="flex flex-col gap-1">
            {!collapsed && (
              <span className="px-3 text-xs font-semibold tracking-wider text-muted uppercase">{group.label}</span>
            )}
            {group.items.map((item) => {
              const active = item.activeOn(pathname);
              return (
                <Link
                  key={item.href} href={item.href} title={collapsed ? item.label : undefined}
                  aria-current={active ? "page" : undefined}
                  className={cx(itemClasses(active), collapsed && "md:justify-center md:px-2")}
                >
                  <item.icon className={cx("size-5 shrink-0", active && "text-brand")} aria-hidden="true" />
                  {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                </Link>
              );
            })}
          </div>
        ))}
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

  if (!sessionPending && userRole !== "admin") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface px-4">
        <div className="max-w-md rounded-lg border border-line bg-white p-6 text-center shadow-sm">
          <h1 className="font-headline text-headline-sm text-forest">Admin access required</h1>
          <p className="mt-2 text-sm text-muted">
            {user ? "This area is for admin accounts. The server also enforces this on every admin API call." : "Sign in with an admin account to continue."}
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
      {drawerOpen && (
        <div className="fixed inset-0 z-40 bg-forest/40 md:hidden" aria-hidden="true" onClick={() => setDrawerOpen(false)} />
      )}
      <aside
        aria-label="Admin Navigation"
        className={cx(
          "fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col bg-white transition-transform duration-300 ease-card-lift md:sticky md:top-0 md:h-screen md:translate-x-0",
          drawerOpen ? "translate-x-0" : "-translate-x-full",
          collapsed ? "md:w-20" : "md:border-r md:border-line",
        )}
      >
        <button type="button" onClick={() => setDrawerOpen(false)} aria-label="Close navigation menu"
          className="absolute top-3 right-3 rounded border border-line p-1.5 text-muted hover:text-forest focus-visible:outline-2 focus-visible:outline-forest md:hidden">
          <X className="size-4" aria-hidden="true" />
        </button>
        {navContent}
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-line bg-white">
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
              <span className="truncate text-muted">Admin</span>
              <span aria-hidden="true" className="text-muted">/</span>
              <span aria-current="page" className="truncate font-medium text-forest">{crumb}</span>
            </nav>

            <div className="ml-auto flex items-center gap-2">
              <label className="relative hidden lg:block">
                <span className="sr-only">Search users, stores, orders</span>
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                <input type="search" placeholder="Search users, stores, orders..."
                  className="h-9 w-64 rounded-md border border-line bg-surface pr-3 pl-9 text-sm text-ink placeholder:text-muted focus:border-brand focus:outline-2 focus:outline-brand/30 xl:w-72" />
              </label>

              <div className="relative" ref={notifRef}>
                <button type="button" onClick={() => { setNotifOpen((v) => !v); setProfileOpen(false); }}
                  aria-expanded={notifOpen} aria-haspopup="menu" aria-label="Platform alerts"
                  className="relative flex size-9 items-center justify-center rounded-md border border-line bg-white text-ink transition-colors hover:bg-cream focus-visible:outline-2 focus-visible:outline-forest">
                  <Bell className="size-5" aria-hidden="true" />
                </button>
                {notifOpen && (
                  <div role="menu" aria-label="Platform Alerts" className="absolute top-full right-0 z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-lg border border-line bg-white p-1.5 shadow-lg">
                    <div className="flex items-center justify-between px-3 py-2">
                      <p className="text-xs font-semibold tracking-wide text-muted uppercase">Platform Alerts</p>
                    </div>
                    <p className="px-3 py-2 text-sm text-muted">No platform alerts yet.</p>
                  </div>
                )}
              </div>

              <div className="relative" ref={profileRef}>
                <button type="button" onClick={() => { setProfileOpen((v) => !v); setNotifOpen(false); }}
                  aria-expanded={profileOpen} aria-haspopup="menu" aria-label="Admin account menu"
                  className="flex h-9 items-center gap-2 rounded-md border border-line bg-white pr-2.5 pl-1.5 transition-colors hover:bg-cream focus-visible:outline-2 focus-visible:outline-forest">
                  {user?.image ? (
                    <Image src={user.image} alt="" width={28} height={28} className="size-7 rounded-full object-cover" />
                  ) : (
                    <span className="flex size-7 items-center justify-center rounded-full bg-forest text-[11px] font-semibold text-white" aria-hidden="true">{initials}</span>
                  )}
                  <span className="hidden text-left md:block">
                    <span className="block max-w-28 truncate text-sm leading-tight font-semibold text-forest">{displayName}</span>
                    <span className="block max-w-28 truncate text-xs leading-tight text-muted">{user ? "Admin" : "Signed out"}</span>
                  </span>
                  <ChevronDown className="hidden size-4 text-muted md:block" aria-hidden="true" />
                </button>
                {profileOpen && (
                  <div role="menu" aria-label="Account" className="absolute top-full right-0 z-50 mt-2 w-56 rounded-lg border border-line bg-white p-1.5 shadow-lg">
                    <div className="border-b border-line px-3 py-2">
                      <p className="truncate text-sm font-semibold text-forest">{displayName}</p>
                      <p className="truncate text-xs text-muted">{user?.email ?? "FreshFly Admin"}</p>
                    </div>
                    <Link role="menuitem" href="/admin/settings" className="block rounded-md px-3 py-2 text-sm font-medium text-ink hover:bg-cream focus-visible:outline-2 focus-visible:outline-forest">Profile</Link>
                    <Link role="menuitem" href="/admin/settings" className="block rounded-md px-3 py-2 text-sm font-medium text-ink hover:bg-cream focus-visible:outline-2 focus-visible:outline-forest">Settings</Link>
                    <div className="my-1 border-t border-line" aria-hidden="true" />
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

        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>
    </div>
  );
}
