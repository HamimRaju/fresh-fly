"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, Loader2, LogOut, Menu, Search, ShoppingCart, X } from "lucide-react";
import { cx } from "../../lib/cx";
import { useCart } from "../../lib/cart-context";
import { signOut, useSession } from "../../lib/auth-client";
import { Container } from "../ui/Container";

/**
 * Approved FreshFly navbar (Stitch "premium navigation bar"), ported from
 * the Next.js shop page header to the shared App Router layout.
 */
const navItems = [
  { href: "/", label: "Home" },
  { href: "/shop", label: "Shop" },
  { href: "/#categories", label: "Categories" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

const linkClasses = (isActive: boolean) =>
  cx(
    "rounded px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-forest",
    isActive ? "bg-cream text-forest shadow-sm" : "text-muted hover:text-forest",
  );

export function Navbar() {
  const { count: cartCount, popKey } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  // Session header states (Authentication UI States spec, section E).
  const { data: session, isPending: sessionPending } = useSession();
  const user = session?.user;

  // Close the mobile/account menus on navigation (derived during render, no effect).
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setMobileOpen(false);
    setAccountOpen(false);
  }

  const initials = user?.name
    ? user.name
        .split(/\s+/)
        .map((part) => part[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "";

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
      setAccountOpen(false);
      router.push("/");
      router.refresh();
    }
  }

  const isActive = (href: string) =>
    href === "/"
      ? pathname === "/"
      : href === "/shop"
        ? pathname.startsWith("/shop")
        : pathname === href;

  const iconBtn =
    "flex size-10 items-center justify-center rounded border border-line bg-cream text-ink transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-forest";

  // The Store Manager and Admin segments have their own full app shells.
  if (pathname.startsWith("/store-manager") || pathname.startsWith("/admin")) return null;

  return (
    <header className="sticky top-0 z-50 w-full border-b border-line bg-cream/95 shadow-sm backdrop-blur-md">
      <Container>
        <div className="flex h-20 items-center justify-between gap-4">
          <Link href="/" className="shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-forest" aria-label="FreshFly Home">
            <Image
              src="/images/freshfly-logo.png"
              alt="FreshFly Logo"
              width={151}
              height={119}
              priority
              className="block h-12 w-auto object-contain"
            />
          </Link>

          <nav
            aria-label="Primary Navigation"
            className="hidden items-center gap-1 rounded-md border border-line bg-cream p-1 lg:flex"
          >
            {navItems.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={linkClasses(isActive(item.href))}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link href="/shop" aria-label="Search groceries" className={iconBtn}>
              <Search className="size-5" aria-hidden="true" />
            </Link>

            <Link
              href="/cart"
              aria-label={cartCount ? `Shopping cart, ${cartCount} items` : "Shopping cart"}
              className={cx(iconBtn, "relative")}
            >
              <ShoppingCart className="size-5" aria-hidden="true" />
              {cartCount > 0 && (
                <span
                  key={popKey}
                  role="status"
                  className="animate-badge-pop absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-cream bg-accent px-1 text-[11px] font-semibold text-forest"
                >
                  {cartCount}
                </span>
              )}
            </Link>

            <div className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden="true" />

            {sessionPending ? (
              <span className="hidden h-10 w-24 animate-pulse rounded bg-line sm:block" aria-hidden="true" />
            ) : user ? (
              <div className="relative">
                <button
                  type="button"
                  aria-expanded={accountOpen}
                  aria-haspopup="menu"
                  aria-label="Account menu"
                  onClick={() => setAccountOpen((v) => !v)}
                  className="flex items-center gap-2.5 rounded-md px-2 py-1 transition-colors hover:bg-cream focus-visible:outline-2 focus-visible:outline-forest"
                >
                  {user.image ? (
                    <Image
                      src={user.image}
                      alt=""
                      width={32}
                      height={32}
                      className="size-8 rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex size-8 items-center justify-center rounded-full bg-forest text-xs font-semibold text-white" aria-hidden="true">
                      {initials}
                    </span>
                  )}
                  <span className="hidden text-left md:block">
                    <span className="block max-w-32 truncate text-sm font-semibold text-forest">{user.name}</span>
                    <span className="block max-w-32 truncate text-xs text-muted">{user.email}</span>
                  </span>
                  <ChevronDown className="hidden size-4 text-muted md:block" aria-hidden="true" />
                </button>

                {accountOpen && (
                  <div
                    role="menu"
                    aria-label="Account"
                    className="absolute right-0 top-full z-50 mt-2 w-56 rounded-lg border border-line bg-white p-1.5 shadow-lg"
                  >
                    <div className="px-3 py-2">
                      <p className="truncate text-sm font-semibold text-forest">{user.name}</p>
                      <p className="truncate text-xs text-muted">{user.email}</p>
                    </div>
                    <Link role="menuitem" href="/dashboard" onClick={() => setAccountOpen(false)}
                      className="block rounded-md px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-cream focus-visible:outline-2 focus-visible:outline-forest">
                      Dashboard
                    </Link>
                    <Link role="menuitem" href="/cart" onClick={() => setAccountOpen(false)}
                      className="block rounded-md px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-cream focus-visible:outline-2 focus-visible:outline-forest">
                      My Cart
                    </Link>
                    <Link role="menuitem" href="/orders" onClick={() => setAccountOpen(false)}
                      className="block rounded-md px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-cream focus-visible:outline-2 focus-visible:outline-forest">
                      My Orders
                    </Link>
                    <Link role="menuitem" href="/wishlist" onClick={() => setAccountOpen(false)}
                      className="block rounded-md px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-cream focus-visible:outline-2 focus-visible:outline-forest">
                      My Wishlist
                    </Link>
                    <Link role="menuitem" href="/assistant" onClick={() => setAccountOpen(false)}
                      className="block rounded-md px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-cream focus-visible:outline-2 focus-visible:outline-forest">
                      AI Assistant
                    </Link>
                    <Link role="menuitem" href="/meal-planner" onClick={() => setAccountOpen(false)}
                      className="block rounded-md px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-cream focus-visible:outline-2 focus-visible:outline-forest">
                      Meal Planner
                    </Link>
                    <Link role="menuitem" href="/profile" onClick={() => setAccountOpen(false)}
                      className="block rounded-md px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-cream focus-visible:outline-2 focus-visible:outline-forest">
                      Profile Settings
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      disabled={signingOut}
                      onClick={() => void handleSignOut()}
                      className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-cream disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-forest"
                    >
                      {signingOut ? (
                        <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                      ) : (
                        <LogOut className="size-4" aria-hidden="true" />
                      )}
                      {signingOut ? "Signing out of FreshFly..." : "Sign out"}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Link
                  href="/login"
                  className="hidden items-center justify-center rounded bg-softlime px-4 py-2 text-sm font-medium text-forest transition-colors duration-state-change hover:bg-line focus-visible:outline-2 focus-visible:outline-forest sm:inline-flex"
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center justify-center gap-2 rounded bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-md transition-[transform,background-color] duration-state-change ease-state-change hover:-translate-y-0.5 hover:bg-forest active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
                >
                  Get Started
                </Link>
              </>
            )}

            <button
              type="button"
              className={cx(iconBtn, "lg:hidden")}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              onClick={() => setMobileOpen((v) => !v)}
            >
              {mobileOpen ? (
                <X className="size-5" aria-hidden="true" />
              ) : (
                <Menu className="size-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav id="mobile-nav" aria-label="Mobile" className="border-t border-line py-2 lg:hidden">
            {navItems.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={cx(linkClasses(isActive(item.href)), "block w-full")}
              >
                {item.label}
              </Link>
            ))}
            {!sessionPending &&
              (user ? (
                <>
                <Link href="/dashboard" className={cx(linkClasses(pathname === "/dashboard"), "block w-full")}>
                  Dashboard
                </Link>
                <Link href="/cart" className={cx(linkClasses(pathname === "/cart"), "block w-full")}>
                  My Cart
                </Link>
                <Link href="/assistant" className={cx(linkClasses(pathname.startsWith("/assistant")), "block w-full")}>
                  AI Assistant
                </Link>
                <Link href="/meal-planner" className={cx(linkClasses(pathname.startsWith("/meal-planner")), "block w-full")}>
                  Meal Planner
                </Link>
                <button
                  type="button"
                  disabled={signingOut}
                  onClick={() => void handleSignOut()}
                  className={cx(linkClasses(false), "flex w-full items-center gap-2 text-left disabled:opacity-60")}
                >
                  {signingOut ? (
                    <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  ) : (
                    <LogOut className="size-4" aria-hidden="true" />
                  )}
                  {signingOut ? "Signing out of FreshFly..." : "Sign out"}
                </button>
                </>
              ) : (
                <>
                  <Link href="/login" className={cx(linkClasses(pathname === "/login"), "block w-full")}>
                    Login
                  </Link>
                  <Link href="/register" className={cx(linkClasses(pathname === "/register"), "block w-full")}>
                    Get Started
                  </Link>
                </>
              ))}
          </nav>
        )}
      </Container>
    </header>
  );
}
