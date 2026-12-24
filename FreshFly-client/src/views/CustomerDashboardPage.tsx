"use client";

import { useMemo, type ComponentType } from "react";
import Link from "next/link";
import {
  ArrowRight, Heart, MapPin, Package, ReceiptText, ShoppingCart, Truck,
} from "lucide-react";
import { useCart } from "../lib/cart-context";
import { useSession } from "../lib/auth-client";
import {
  RECENT_ORDERS, TOTAL_ORDER_COUNT, orderRouteId,
} from "../lib/customer-data";
import { CATEGORIES, formatPrice } from "../lib/shop-data";
import { CustomerShell } from "../components/customer/CustomerSidebar";
import { Recommendations } from "../components/customer/Recommendations";
import { OrderStatusBadge } from "../components/customer/OrderBadges";
import { Badge } from "../components/ui/Badge";
import { buttonClasses } from "../lib/button-classes";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export function CustomerDashboardPage() {
  const { count: cartCount, wishlist } = useCart();
  const { data: session } = useSession();
  const user = session?.user;
  const wishlistCount = Object.values(wishlist).filter(Boolean).length;
  const activeCount = RECENT_ORDERS.filter((o) => ["Processing", "Confirmed", "Shipped"].includes(o.status)).length;

  const stats: { label: string; value: number; icon: ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" }> }[] = useMemo(
    () => [
      { label: "Total Orders", value: TOTAL_ORDER_COUNT, icon: ReceiptText },
      { label: "Active Orders", value: activeCount, icon: Truck },
      { label: "Cart Items", value: cartCount, icon: ShoppingCart },
      { label: "Wishlist Items", value: wishlistCount, icon: Heart },
    ],
    [cartCount, wishlistCount, activeCount],
  );

  const firstName = user?.name?.split(/\s+/)[0];

  return (
    <CustomerShell>
      <div className="flex flex-col gap-8">
        {/* Welcome + account (Profile Settings anchor) */}
        <section id="account" className="flex scroll-mt-28 flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-headline text-headline-lg-mobile text-forest md:text-headline-lg">
              {greeting()}{firstName ? `, ${firstName}!` : "!"}
            </h1>
            <p className="mt-1 text-muted">Here’s what’s happening with your grocery shopping.</p>
          </div>
          <Link href="/shop" className={buttonClasses("primary")}>
            Continue Shopping <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </section>

        {/* Summary metrics */}
        <section aria-label="Shopping summary" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {stats.map(({ label, value, icon: Icon }) => (
            <div key={label} className="flex items-center gap-3 rounded-lg border border-line bg-white p-4 shadow-sm">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-softlime text-brand">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-lg leading-tight font-bold text-forest tabular-nums">{value}</p>
                <p className="truncate text-xs text-muted">{label}</p>
              </div>
            </div>
          ))}
        </section>

        {/* Recent orders */}
        <section id="recent-orders" aria-label="Recent orders" className="scroll-mt-28 rounded-lg border border-line bg-white shadow-sm">
          <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
            <h2 className="font-headline text-headline-sm text-forest">Recent Orders</h2>
            <Link href="/orders" className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand hover:text-forest focus-visible:outline-2 focus-visible:outline-forest">
              View all orders <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          {/* Desktop/tablet table */}
          <div className="overflow-x-auto">
            <table className="hidden w-full min-w-[640px] text-left text-sm md:table">
              <thead>
                <tr className="border-b border-line text-xs tracking-wide text-muted uppercase">
                  <th scope="col" className="px-5 py-3 font-semibold">Order ID</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Date</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Items</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Total</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Payment</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Order Status</th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {RECENT_ORDERS.map((order) => (
                  <tr key={order.id} className="align-middle">
                    <td className="px-5 py-3.5 font-semibold text-forest">{order.id}</td>
                    <td className="px-3 py-3.5 text-muted">{order.date}</td>
                    <td className="px-3 py-3.5 text-muted tabular-nums">{order.itemCount} items</td>
                    <td className="px-3 py-3.5 font-medium text-forest tabular-nums">{formatPrice(order.total)}</td>
                    <td className="px-3 py-3.5 text-muted">{order.paymentMethod}</td>
                    <td className="px-3 py-3.5"><OrderStatusBadge status={order.status} /></td>
                    <td className="px-5 py-3.5 text-right">
                      <Link href={`/orders/${orderRouteId(order.id)}`}
                        className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:text-forest focus-visible:outline-2 focus-visible:outline-forest">
                        View details <ArrowRight className="size-4" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile order cards */}
          <ul className="divide-y divide-line md:hidden">
            {RECENT_ORDERS.map((order) => (
              <li key={order.id} className="flex flex-col gap-2 px-5 py-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-semibold text-forest">{order.id}</span>
                  <OrderStatusBadge status={order.status} />
                </div>
                <p className="text-sm text-muted">
                  {order.date} · {order.itemCount} items · {order.paymentMethod} · {formatPrice(order.total)}
                </p>
                <Link href={`/orders/${orderRouteId(order.id)}`}
                  className="inline-flex items-center gap-1 self-start text-sm font-semibold text-brand focus-visible:outline-2 focus-visible:outline-forest">
                  View details <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <Recommendations title="Picked for You" limit={4} />

        {/* Category shortcuts */}
        <section aria-label="Shop by category" className="flex flex-col gap-4">
          <div className="flex items-end justify-between gap-4">
            <h2 className="font-headline text-headline-sm text-forest">Shop by Category</h2>
            <Link href="/shop" className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand hover:text-forest focus-visible:outline-2 focus-visible:outline-forest">
              All categories <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
            {CATEGORIES.filter((c) => c.image).map((cat) => (
              <Link key={cat.name} href={`/shop?category=${encodeURIComponent(cat.name)}`}
                className="group flex flex-col items-center gap-2 rounded-lg border border-line bg-white p-3 text-center shadow-sm transition-[transform,box-shadow] duration-card-lift ease-card-lift hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-forest">
                <img src={cat.image!} alt="" loading="lazy" decoding="async"
                  className="size-12 rounded-full object-cover transition-transform duration-card-lift group-hover:scale-105" />
                <span className="text-sm font-medium text-forest">{cat.label}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* Weekly selection promo */}
        <section aria-label="Weekly selection" className="flex flex-col justify-between gap-4 rounded-xl bg-forest p-6 text-white sm:flex-row sm:items-center">
          <div>
            <Badge variant="success" className="mb-2 bg-softlime text-forest">Weekly Selection</Badge>
            <h2 className="font-headline text-headline-sm">Fresh picks for your kitchen</h2>
            <p className="mt-1 max-w-md text-sm text-white/80">
              Discover this week’s selected grocery deals on seasonal produce and everyday pantry staples.
            </p>
          </div>
          <Link href="/shop" className="inline-flex shrink-0 items-center gap-2 rounded-md bg-softlime px-5 py-2.5 text-sm font-semibold text-forest transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-white">
            <Package className="size-4" aria-hidden="true" /> Shop Offers
          </Link>
        </section>

        <p className="flex items-center gap-2 text-sm text-muted">
          <MapPin className="size-4 shrink-0 text-brand" aria-hidden="true" />
          Default delivery: House 12, Road 7, Dhanmondi, Dhaka 1205
        </p>
      </div>
    </CustomerShell>
  );
}
