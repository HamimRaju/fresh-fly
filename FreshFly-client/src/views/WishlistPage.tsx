"use client";

/**
 * My Wishlist (Step 03B) — server-backed via GET /api/v1/wishlist.
 * Items, prices, and availability come from the wishlist DTO; the API has
 * no category/rating fields, so the previous mock-only category filter and
 * star ratings (from hard-coded WISHLIST_META) were removed rather than
 * fabricated. Guests are prompted to sign in (no guest wishlist merge
 * exists server-side); wishlist hearts elsewhere redirect to /login.
 */
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight, Check, Heart, LayoutGrid, List, Search, ShoppingCart, Trash2, X,
} from "lucide-react";
import { useAddedFeedback } from "../lib/use-added-feedback";
import { useCart } from "../lib/cart-context";
import { formatPrice } from "../lib/shop-data";
import { poishaToTaka, PRODUCT_IMAGE_FALLBACK } from "../lib/catalogue";
import type { WishlistItemDto } from "../lib/cart-api";
import { CustomerShell } from "../components/customer/CustomerSidebar";
import { CustomerToast } from "../components/customer/CustomerToast";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorState } from "../components/ui/ErrorState";
import { ProductCardSkeleton } from "../components/ui/Skeletons";
import { Modal } from "../components/ui/Modal";
import { Button } from "../components/ui/Button";
import { buttonClasses } from "../lib/button-classes";
import { cx } from "../lib/cx";

type SortKey = "recent" | "name" | "price-asc" | "price-desc";

const selectClasses =
  "h-10 w-full rounded-lg border border-line bg-white px-3 text-sm text-forest focus:outline-2 focus:outline-forest";

const REASON_LABELS: Record<string, string> = {
  not_found: "Unavailable",
  not_active: "Unavailable",
  store_suspended: "Store unavailable",
};

export function WishlistPage() {
  const {
    addItem, toggleWishlist, wishlistItems, wishlistLoading, wishlistError,
    hydrated, isCustomer, retryCart, actionError,
  } = useCart();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("recent");
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [lastRemoved, setLastRemoved] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const items = useMemo(() => {
    let list = [...wishlistItems];
    const q = query.trim().toLowerCase();
    if (q) list = list.filter((p) => `${p.name} ${p.unit}`.toLowerCase().includes(q));
    switch (sort) {
      case "name": list.sort((a, b) => a.name.localeCompare(b.name)); break;
      case "price-asc": list.sort((a, b) => a.pricePoisha - b.pricePoisha); break;
      case "price-desc": list.sort((a, b) => b.pricePoisha - a.pricePoisha); break;
      default: break; // recent = server saved order
    }
    return list;
  }, [wishlistItems, query, sort]);

  const available = wishlistItems.filter((p) => p.inStock);
  const estValue = available.reduce((s, p) => s + poishaToTaka(p.pricePoisha), 0);

  async function removeItems(ids: string[]) {
    if (ids.length === 0 || busy) return;
    setBusy(true);
    let removedAny = false;
    for (const id of ids) {
      if (await toggleWishlist(id)) removedAny = true;
    }
    setBusy(false);
    if (!removedAny) return;
    setSelected((prev) => new Set([...prev].filter((id) => !ids.includes(id))));
    setLastRemoved(ids);
    setToast(ids.length === 1 ? "Removed from your wishlist." : `${ids.length} items removed from your wishlist.`);
  }

  async function undoRemove() {
    setBusy(true);
    for (const id of lastRemoved) await toggleWishlist(id);
    setBusy(false);
    setLastRemoved([]);
    setToast(null);
  }

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const allVisibleSelected = items.length > 0 && items.every((p) => selected.has(p.productId));

  return (
    <CustomerShell>
      <div className="flex flex-col gap-6">
        <section className="flex flex-col justify-between gap-3 border-b border-line pb-5 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-headline text-headline-lg-mobile text-forest md:text-headline-lg">My Wishlist</h1>
            <p className="mt-1 text-muted">
              {wishlistItems.length} saved item{wishlistItems.length === 1 ? "" : "s"} — keep the products you love close at hand.
            </p>
          </div>
        </section>

        {toast && (
          <CustomerToast
            message={toast}
            onDismiss={() => { setToast(null); setLastRemoved([]); }}
            actionLabel={lastRemoved.length > 0 ? "Undo" : undefined}
            onAction={lastRemoved.length > 0 ? () => { void undoRemove(); } : undefined}
          />
        )}

        {actionError && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-error">
            {actionError}
          </p>
        )}

        {!hydrated || (isCustomer && wishlistLoading) ? (
          <div aria-busy="true" aria-label="Loading wishlist" className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => <ProductCardSkeleton key={i} />)}
          </div>
        ) : !isCustomer ? (
          <EmptyState
            icon={<Heart className="size-10" />}
            title="Sign in to see your wishlist"
            description="Your wishlist is saved to your FreshFly account, so it stays in sync across devices."
            action={
              <Link href="/login" className={buttonClasses("primary")}>
                Sign In <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            }
            secondaryAction={<Link href="/shop" className={buttonClasses("outline")}>Continue Shopping</Link>}
          />
        ) : wishlistError ? (
          <ErrorState title="Couldn’t load your wishlist" message={wishlistError} onRetry={retryCart} />
        ) : wishlistItems.length === 0 ? (
          <EmptyState
            icon={<Heart className="size-10" />}
            title="Your wishlist is waiting for something fresh."
            description="Save seasonal fruits, crisp vegetables, and daily pantry staples to build your next grocery order effortlessly."
            action={
              <Link href="/shop" className={buttonClasses("primary")}>
                Explore Products <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            }
          />
        ) : (
          <>
            <section aria-label="Wishlist summary" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {[
                { label: "Total Saved", value: `${wishlistItems.length} items` },
                { label: "Available Now", value: `${available.length} items` },
                { label: "Out of Stock / Unavailable", value: `${wishlistItems.length - available.length} items` },
                { label: "Est. Value (Available)", value: formatPrice(estValue) },
              ].map((s) => (
                <div key={s.label} className="rounded-md border border-line bg-white px-4 py-3 shadow-sm">
                  <p className="text-lg font-bold text-forest tabular-nums">{s.value}</p>
                  <p className="text-xs text-muted">{s.label}</p>
                </div>
              ))}
            </section>

            <section
              aria-label="Wishlist filters"
              className="flex flex-col gap-3 rounded-md border border-line bg-white p-4 shadow-sm lg:flex-row lg:items-center"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search your wishlist…"
                  aria-label="Search wishlist"
                  className="h-10 w-full rounded-lg border border-line bg-white pr-3 pl-9 text-sm text-forest placeholder:text-neutral-400 focus:outline-2 focus:outline-forest"
                />
              </div>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                aria-label="Sort wishlist"
                className={cx(selectClasses, "lg:w-48")}
              >
                <option value="recent">Recently Added</option>
                <option value="name">Name (A–Z)</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>
            </section>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-forest">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={() =>
                      setSelected(allVisibleSelected ? new Set() : new Set(items.map((p) => p.productId)))
                    }
                    className="size-4 rounded border-line accent-forest"
                  />
                  Select all
                </label>
                <Button
                  variant="danger"
                  size="sm"
                  disabled={selected.size === 0 || busy}
                  onClick={() => setConfirmOpen(true)}
                >
                  <Trash2 className="size-4" aria-hidden="true" /> Remove ({selected.size})
                </Button>
              </div>
              <div role="group" aria-label="Layout" className="inline-flex rounded-md border border-line bg-white p-0.5">
                {([
                  { value: "grid", label: "Grid view", icon: LayoutGrid },
                  { value: "list", label: "List view", icon: List },
                ] as const).map(({ value, label, icon: Icon }) => (
                  <button
                    key={value}
                    type="button"
                    aria-label={label}
                    aria-pressed={layout === value}
                    onClick={() => setLayout(value)}
                    className={cx(
                      "flex size-8 items-center justify-center rounded transition-colors focus-visible:outline-2 focus-visible:outline-forest",
                      layout === value ? "bg-forest text-white" : "text-muted hover:text-forest",
                    )}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>

            {items.length === 0 ? (
              <EmptyState
                icon={<Search className="size-10" />}
                title="No matching saved items"
                description="Try adjusting your search."
                action={
                  <Button variant="outline" onClick={() => setQuery("")}>
                    Clear Filters
                  </Button>
                }
              />
            ) : (
              <section
                aria-label="Wishlist items"
                className={cx(
                  layout === "grid"
                    ? "grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4"
                    : "flex flex-col gap-3",
                )}
              >
                {items.map((item) => (
                  <WishlistCard
                    key={item.productId}
                    item={item}
                    layout={layout}
                    selected={selected.has(item.productId)}
                    onSelect={() => toggleSelect(item.productId)}
                    onRemove={() => { void removeItems([item.productId]); }}
                    onAdd={() => {
                      void addItem(item.productId).then((ok) => {
                        if (ok) {
                          setToast(`${item.name} added to your cart.`);
                          setLastRemoved([]);
                        }
                      });
                    }}
                  />
                ))}
              </section>
            )}
          </>
        )}
      </div>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Remove selected items?"
        description="Are you sure you want to remove the selected products from your wishlist?"
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>Cancel</Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => {
                void removeItems([...selected]);
                setConfirmOpen(false);
              }}
            >
              Remove Items
            </Button>
          </>
        }
      />
    </CustomerShell>
  );
}

function WishlistCard({
  item,
  layout,
  selected,
  onSelect,
  onRemove,
  onAdd,
}: {
  item: WishlistItemDto;
  layout: "grid" | "list";
  selected: boolean;
  onSelect: () => void;
  onRemove: () => void;
  onAdd: () => void;
}) {
  const list = layout === "list";
  const unavailableLabel = item.unavailable
    ? REASON_LABELS[item.unavailableReason ?? ""] ?? "Unavailable"
    : "Out of Stock";
  const price = poishaToTaka(item.pricePoisha);
  const { added, flash } = useAddedFeedback();

  return (
    <article
      className={cx(
        "group flex flex-col rounded-md border border-line bg-white shadow-sm transition-[transform,box-shadow] duration-card-lift ease-card-lift hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        list && "sm:flex-row sm:items-center",
        !item.inStock && "opacity-90",
      )}
    >
      <div className={cx("relative overflow-hidden rounded-t-md bg-cream", list && "sm:rounded-t-none sm:rounded-l-md sm:shrink-0")}>
        <div className={cx("relative aspect-[4/3]", list && "sm:aspect-square sm:w-44")}>
          {item.slug ? (
            <Link
              href={`/shop/${item.slug}`}
              aria-label={`View ${item.name} details`}
              className="block size-full focus-visible:outline-2 focus-visible:outline-forest"
            >
              <img
                src={item.image ?? PRODUCT_IMAGE_FALLBACK}
                alt={item.name}
                loading="lazy"
                decoding="async"
                className={cx(
                  "size-full object-cover transition-transform duration-card-lift group-hover:scale-105 motion-reduce:transition-none",
                  !item.inStock && "grayscale-[35%]",
                )}
              />
            </Link>
          ) : (
            <img
              src={item.image ?? PRODUCT_IMAGE_FALLBACK}
              alt={item.name}
              loading="lazy"
              decoding="async"
              className={cx("size-full object-cover", !item.inStock && "grayscale-[35%]")}
            />
          )}
        </div>
        {!item.inStock && (
          <span className="absolute top-2.5 left-2.5 rounded-full bg-neutral-800/85 px-2.5 py-0.5 text-xs font-semibold text-white">
            {unavailableLabel}
          </span>
        )}
        <label className="absolute top-2.5 right-10 flex size-7 cursor-pointer items-center justify-center rounded-full border border-line bg-white/95 shadow-sm">
          <span className="sr-only">Select {item.name}</span>
          <input type="checkbox" checked={selected} onChange={onSelect} className="size-4 accent-forest" />
        </label>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${item.name} from wishlist`}
          className="absolute top-2.5 right-2.5 flex size-7 items-center justify-center rounded-full border border-line bg-white/95 text-muted shadow-sm transition-colors hover:text-error focus-visible:outline-2 focus-visible:outline-forest"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div className={cx("flex flex-1 flex-col gap-1 p-4", list && "sm:justify-center")}>
        <p className="text-xs text-muted">{item.unit}</p>
        <h2 className="font-headline text-title-md text-forest">
          {item.slug ? (
            <Link href={`/shop/${item.slug}`} className="rounded-sm hover:text-brand focus-visible:outline-2 focus-visible:outline-forest">
              {item.name}
            </Link>
          ) : (
            item.name
          )}
        </h2>
        <p className="flex flex-wrap items-baseline gap-2 tabular-nums">
          <span className="text-lg font-semibold text-forest">{formatPrice(price)}</span>
          <span className="text-sm text-muted">/ {item.unit}</span>
        </p>
        <p className={cx("text-xs font-medium", item.inStock ? "text-brand" : "text-muted")}>
          {item.inStock ? "In Stock" : unavailableLabel}
        </p>
        <div className="pt-2">
          {item.inStock ? (
            <button
              type="button"
              onClick={() => {
                onAdd();
                flash();
              }}
              className={cx(
                "inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded px-3 text-sm font-medium text-white shadow-sm transition-[transform,background-color] duration-state-change ease-state-change hover:bg-forest active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest",
                added ? "bg-forest" : "bg-brand",
              )}
            >
              {added ? (
                <>
                  <Check className="animate-cart-added size-4" aria-hidden="true" /> Added to Cart
                </>
              ) : (
                <>
                  <ShoppingCart className="size-4" aria-hidden="true" /> Add to Cart
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex h-10 w-full cursor-not-allowed items-center justify-center gap-1.5 rounded bg-neutral-200 px-3 text-sm font-medium text-neutral-500"
            >
              {unavailableLabel}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
