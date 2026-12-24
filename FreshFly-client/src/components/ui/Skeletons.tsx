import Image from "next/image";
import { Loader2 } from "lucide-react";
import { cx } from "../../lib/cx";
import { Skeleton } from "./Skeleton";

/**
 * Reusable zero-layout-shift loading & skeleton components converted from
 * Stitch "FreshFly — Global Loading & Skeleton Screens".
 */

function PulseBar({ className, paused = false }: { className?: string; paused?: boolean }) {
  return (
    <Skeleton
      className={cx("rounded-sm", className)}
      style={paused ? { animationPlayState: "paused" } : undefined}
    />
  );
}

/** Top slim route-transition progress indicator. */
export function RouteLoading({ paused = false, className }: { paused?: boolean; className?: string }) {
  return (
    <div aria-hidden="true" className={cx("h-1 w-full bg-surface-container", className)}>
      <div
        className="h-full w-2/5 bg-primary animate-pulse motion-reduce:animate-none"
        style={paused ? { animationPlayState: "paused" } : undefined}
      />
    </div>
  );
}

/** Minimal initial application shell loading screen. */
export function PageLoading({
  label = "Loading FreshFly marketplace...",
  paused = false,
  className,
}: {
  label?: string;
  paused?: boolean;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cx(
        "flex min-h-[16rem] w-full flex-col items-center justify-center gap-3 px-4 py-12",
        className,
      )}
    >
      <Image
        src="/images/freshfly-logo.png"
        alt="FreshFly"
        width={151}
        height={119}
        className="h-10 w-auto object-contain"
        priority
      />
      <div className="h-1.5 w-40 overflow-hidden rounded-sm bg-surface-container">
        <div
          className="h-full w-1/2 bg-primary animate-pulse motion-reduce:animate-none"
          style={paused ? { animationPlayState: "paused" } : undefined}
        />
      </div>
      <span className="font-body text-body-sm text-on-surface-variant">{label}</span>
    </div>
  );
}

/** Inline button loading state placeholder. */
export function ButtonLoading({
  label = "Loading...",
  variant = "primary",
  paused = false,
  className,
}: {
  label?: string;
  variant?: "primary" | "outline";
  paused?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      disabled
      aria-busy="true"
      className={cx(
        "inline-flex h-10 cursor-wait items-center gap-2 rounded-sm px-4 font-label text-label-sm",
        variant === "primary"
          ? "bg-deep-forest-green text-on-primary"
          : "border border-outline-variant bg-surface text-on-surface",
        className,
      )}
    >
      <Loader2
        className={cx(
          "size-4 animate-spin motion-reduce:animate-none",
          variant === "outline" && "text-primary",
        )}
        style={paused ? { animationPlayState: "paused" } : undefined}
        aria-hidden="true"
      />
      {label}
    </button>
  );
}

/** Generic modal, drawer, or auth card placeholder. */
export function SectionSkeleton({ paused = false, className }: { paused?: boolean; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cx(
        "flex flex-col gap-2.5 rounded-lg border border-outline-variant bg-surface p-4",
        className,
      )}
    >
      <div className="flex items-center justify-between">
        <PulseBar paused={paused} className="h-4 w-36" />
        <PulseBar paused={paused} className="size-5" />
      </div>
      <PulseBar paused={paused} className="h-3 w-full" />
      <PulseBar paused={paused} className="h-3 w-4/5" />
      <div className="grid grid-cols-2 gap-2 pt-2">
        <PulseBar paused={paused} className="h-9" />
        <PulseBar paused={paused} className="h-9 bg-surface-container-high" />
      </div>
    </div>
  );
}

/** Single product card placeholder matching Shop grid dimensions. */
export function ProductCardSkeleton({ paused = false, className }: { paused?: boolean; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cx(
        "flex flex-col gap-3 rounded-lg border border-outline-variant bg-surface p-4",
        className,
      )}
    >
      <PulseBar paused={paused} className="h-36 w-full" />
      <div className="flex justify-between gap-2">
        <PulseBar paused={paused} className="h-3 w-24" />
        <PulseBar paused={paused} className="h-3 w-14" />
      </div>
      <PulseBar paused={paused} className="h-4 w-3/4" />
      <div className="flex items-baseline gap-2">
        <PulseBar paused={paused} className="h-5 w-16 bg-surface-container-high" />
        <PulseBar paused={paused} className="h-3 w-12" />
      </div>
      <PulseBar paused={paused} className="mt-auto h-9 w-full bg-surface-container-high" />
    </div>
  );
}

/** Full Shop page skeleton: search, category pills, filter sidebar, card grid, pagination. */
export function ShopPageSkeleton({
  cards = 6,
  paused = false,
  className,
}: {
  cards?: number;
  paused?: boolean;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cx(
        "flex flex-col gap-4 rounded-xl border border-outline-variant bg-surface-container-low p-5",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant pb-3">
        <PulseBar paused={paused} className="h-6 w-36 bg-primary-container" />
        <PulseBar paused={paused} className="h-9 w-full sm:w-72" />
      </div>

      <div className="flex flex-wrap gap-2">
        {["w-20", "w-24", "w-28", "w-24", "w-20"].map((w, i) => (
          <PulseBar
            key={i}
            paused={paused}
            className={cx("h-8", w, i === 0 && "bg-surface-container-high")}
          />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex flex-col gap-3 rounded-lg border border-outline-variant bg-surface p-4 lg:col-span-3">
          <PulseBar paused={paused} className="h-4 w-24" />
          <PulseBar paused={paused} className="h-8 w-full" />
          <PulseBar paused={paused} className="mt-2 h-4 w-20" />
          <PulseBar paused={paused} className="h-4 w-32" />
          <PulseBar paused={paused} className="h-4 w-28" />
          <PulseBar paused={paused} className="h-4 w-36" />
        </div>

        <div className="flex flex-col gap-4 lg:col-span-9">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: cards }).map((_, i) => (
              <ProductCardSkeleton key={i} paused={paused} />
            ))}
          </div>
          <div className="flex items-center justify-between pt-2">
            <PulseBar paused={paused} className="h-4 w-32" />
            <div className="flex gap-1.5">
              <PulseBar paused={paused} className="size-8" />
              <PulseBar paused={paused} className="size-8 bg-surface-container-high" />
              <PulseBar paused={paused} className="size-8" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Product details page skeleton: gallery + thumbnails + product info + CTA. */
export function ProductDetailsSkeleton({ paused = false, className }: { paused?: boolean; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cx(
        "rounded-xl border border-outline-variant bg-surface-container-low p-5",
        className,
      )}
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-3 lg:col-span-6">
          <PulseBar paused={paused} className="h-64 w-full rounded-lg" />
          <div className="grid grid-cols-4 gap-2">
            <PulseBar paused={paused} className="h-16 bg-surface-container-high" />
            <PulseBar paused={paused} className="h-16" />
            <PulseBar paused={paused} className="h-16" />
            <PulseBar paused={paused} className="h-16" />
          </div>
        </div>
        <div className="flex flex-col gap-3 lg:col-span-6">
          <PulseBar paused={paused} className="h-3.5 w-32" />
          <PulseBar paused={paused} className="h-7 w-3/4 bg-surface-container-high" />
          <PulseBar paused={paused} className="h-6 w-28" />
          <PulseBar paused={paused} className="mt-2 h-4 w-full" />
          <PulseBar paused={paused} className="h-4 w-5/6" />
          <div className="flex items-center gap-3 pt-2">
            <PulseBar paused={paused} className="h-10 w-28" />
            <PulseBar paused={paused} className="h-10 flex-1 bg-surface-container-high" />
          </div>
          <div className="mt-2 flex flex-col gap-2 border-t border-outline-variant pt-3">
            <PulseBar paused={paused} className="h-4 w-40" />
            <PulseBar paused={paused} className="h-3 w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Analytics chart card placeholder. */
export function ChartSkeleton({
  titleWidth = "w-28",
  paused = false,
  className,
}: {
  titleWidth?: string;
  paused?: boolean;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cx(
        "flex flex-col gap-2 rounded-lg border border-outline-variant bg-surface p-3",
        className,
      )}
    >
      <PulseBar paused={paused} className={cx("h-3.5", titleWidth)} />
      <PulseBar paused={paused} className="h-24 w-full" />
    </div>
  );
}

/** Role-specific dashboard overview skeleton (Customer, Store Manager, Admin). */
export function DashboardOverviewSkeleton({
  role = "customer",
  paused = false,
  className,
}: {
  role?: "customer" | "manager" | "admin";
  paused?: boolean;
  className?: string;
}) {
  const label =
    role === "manager"
      ? "Store Manager Dashboard"
      : role === "admin"
        ? "Admin Dashboard"
        : "Customer Dashboard";

  return (
    <article
      aria-hidden="true"
      className={cx(
        "flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface-container-low p-4",
        className,
      )}
    >
      <span className="self-start rounded-sm bg-primary-container px-2 py-0.5 font-label text-label-sm text-deep-forest-green">
        {label}
      </span>

      {role === "customer" && (
        <div className="flex flex-col gap-2 rounded-lg border border-outline-variant bg-surface p-3">
          <PulseBar paused={paused} className="h-4 w-40 bg-surface-container-high" />
          <PulseBar paused={paused} className="h-3 w-56 max-w-full" />
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <div className="h-16 rounded-lg border border-outline-variant bg-surface p-3">
          <PulseBar paused={paused} className={cx("mb-2 h-3", role === "admin" ? "w-20" : "w-16")} />
          <PulseBar paused={paused} className="h-5 w-14 bg-surface-container-high" />
        </div>
        <div className="h-16 rounded-lg border border-outline-variant bg-surface p-3">
          <PulseBar paused={paused} className={cx("mb-2 h-3", role === "admin" ? "w-20" : "w-16")} />
          <PulseBar paused={paused} className="h-5 w-12 bg-surface-container-high" />
        </div>
      </div>

      {role !== "customer" && (
        <ChartSkeleton paused={paused} titleWidth={role === "admin" ? "w-32" : "w-28"} />
      )}

      <div className="flex flex-col gap-2 rounded-lg border border-outline-variant bg-surface p-3">
        <PulseBar paused={paused} className={cx("h-3.5", role === "admin" ? "w-32" : "w-28")} />
        <PulseBar paused={paused} className={cx("w-full", role === "customer" ? "h-8" : "h-7")} />
        {role === "customer" && <PulseBar paused={paused} className="h-8 w-full" />}
      </div>
    </article>
  );
}

/** Cart lines & summary skeleton. */
export function CartSkeleton({
  rows = 2,
  paused = false,
  className,
}: {
  rows?: number;
  paused?: boolean;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cx("flex flex-col gap-3", className)}
    >
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 rounded-lg border border-outline-variant bg-surface p-3"
        >
          <PulseBar paused={paused} className="size-12 shrink-0" />
          <div className="flex flex-1 flex-col gap-1.5">
            <PulseBar paused={paused} className="h-4 w-40 max-w-full" />
            <PulseBar paused={paused} className="h-3 w-24" />
          </div>
          <PulseBar paused={paused} className="h-8 w-20 shrink-0" />
        </div>
      ))}
      <div className="flex items-center justify-between rounded-lg border border-outline-variant bg-surface p-3">
        <PulseBar paused={paused} className="h-4 w-28" />
        <PulseBar paused={paused} className="h-9 w-32 bg-surface-container-high" />
      </div>
      <span className="sr-only">Loading your cart…</span>
    </div>
  );
}

/** Order timeline bar skeleton. */
export function OrderDetailsSkeleton({ paused = false, className }: { paused?: boolean; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cx(
        "flex items-center justify-between gap-2 rounded-lg border border-outline-variant bg-surface p-3",
        className,
      )}
    >
      <PulseBar paused={paused} className="h-3 w-16 bg-surface-container-high" />
      <PulseBar paused={paused} className="h-3 w-16" />
      <PulseBar paused={paused} className="h-3 w-16" />
      <PulseBar paused={paused} className="h-3 w-16" />
    </div>
  );
}

/** Checkout delivery address, payment selector, and order timeline skeleton. */
export function CheckoutSkeleton({ paused = false, className }: { paused?: boolean; className?: string }) {
  return (
    <div aria-hidden="true" className={cx("flex flex-col gap-3", className)}>
      <div className="flex flex-col gap-2 rounded-lg border border-outline-variant bg-surface p-3">
        <PulseBar paused={paused} className="h-3.5 w-32" />
        <PulseBar paused={paused} className="h-9 w-full" />
      </div>
      <div className="flex flex-col gap-2 rounded-lg border border-outline-variant bg-surface p-3">
        <PulseBar paused={paused} className="h-3.5 w-36" />
        <div className="grid grid-cols-2 gap-2">
          <PulseBar paused={paused} className="h-10" />
          <PulseBar paused={paused} className="h-10" />
        </div>
      </div>
      <OrderDetailsSkeleton paused={paused} />
      <span className="sr-only">Loading checkout…</span>
    </div>
  );
}

/** Data table skeleton matching orders/transactions/inventory columns. */
export function TableSkeleton({
  rows = 3,
  cols = 4,
  paused = false,
  className,
}: {
  rows?: number;
  cols?: number;
  paused?: boolean;
  className?: string;
}) {
  return (
    <div aria-hidden="true" className={cx("flex flex-col gap-2", className)}>
      <div
        className="grid gap-3 border-b border-outline-variant pb-2"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: cols }).map((_, i) => (
          <PulseBar key={i} paused={paused} className="h-3.5 bg-surface-container-high" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div
          key={r}
          className="grid gap-3 py-1.5"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: cols }).map((_, c) => (
            <PulseBar key={c} paused={paused} className="h-4" />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Profile, settings, and activity feed skeleton. */
export function ProfileSettingsSkeleton({ paused = false, className }: { paused?: boolean; className?: string }) {
  return (
    <div aria-hidden="true" className={cx("flex flex-col gap-3", className)}>
      <div className="flex items-center gap-3 border-b border-outline-variant pb-3">
        <PulseBar paused={paused} className="size-11 shrink-0 rounded-full bg-surface-container-high" />
        <div className="flex flex-1 flex-col gap-1.5">
          <PulseBar paused={paused} className="h-4 w-32" />
          <PulseBar paused={paused} className="h-3 w-44 max-w-full" />
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <PulseBar paused={paused} className="h-3.5 w-full" />
        <PulseBar paused={paused} className="h-3.5 w-5/6" />
        <PulseBar paused={paused} className="h-3.5 w-3/4" />
      </div>
    </div>
  );
}
