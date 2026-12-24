"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ChevronLeft, ChevronRight, LayoutGrid, LayoutList, Package, Search, SlidersHorizontal, X,
} from "lucide-react";
import type { ShopFilters, SortKey } from "../lib/shop-data";
import {
  categoryNameById, fetchCategories, fetchProducts, fetchStores, poishaToTaka,
  takaToPoisha, toCategoryPills, toProduct,
  type CategoryDto, type ProductDto, type StoreDto,
} from "../lib/catalogue";
import { ApiClientError } from "../lib/api-client";
import { ProductCard } from "../components/shop/ProductCard";
import { FilterPanel, MobileFilterDrawer } from "../components/shop/ShopFilters";
import { Container } from "../components/ui/Container";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorState } from "../components/ui/ErrorState";
import { ProductCardSkeleton } from "../components/ui/Skeletons";
import { Button } from "../components/ui/Button";
import { cx } from "../lib/cx";

/**
 * Shop page wired to the real catalogue API (Step 03A):
 *   GET /api/v1/categories, GET /api/v1/stores, GET /api/v1/products
 * Filters still live in the URL (?q=&category=<slug>&sort=&stores=<slug,slug>&min=&max=&sale=1,
 * prices in taka in the URL, converted to poisha for the API). Server does
 * filtering/sorting/pagination; this view only adapts DTOs for display.
 * Cart/wishlist actions on cards use the server CartProvider (Step 03B).
 */

const SORTS: SortKey[] = ["recommended", "price-asc", "price-desc", "newest", "discount"];
const PAGE_LIMIT = 100;

/** min/max 0 = unset (full range) until bounds are known; URL values clamp later. */
function filtersFromParams(params: URLSearchParams): ShopFilters {
  const sort = params.get("sort") as SortKey | null;
  const num = (key: string) => {
    const n = Number(params.get(key));
    return params.has(key) && Number.isFinite(n) && n > 0 ? n : 0;
  };
  return {
    query: params.get("q") ?? "",
    category: params.get("category") ?? "All",
    sort: sort && SORTS.includes(sort) ? sort : "recommended",
    minPrice: num("min"),
    maxPrice: num("max"),
    // Slugs are validated against the loaded store list once it arrives.
    stores: params.get("stores")?.split(",").map((s) => s.trim()).filter(Boolean) ?? [],
    onSaleOnly: params.get("sale") === "1",
  };
}

export function ShopPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [filters, setFilters] = useState<ShopFilters>(() =>
    filtersFromParams(new URLSearchParams(searchParams.toString())),
  );
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [storesCatalog, setStoresCatalog] = useState<StoreDto[]>([]);
  const [storeTotal, setStoreTotal] = useState<number | null>(null);
  const [priceBounds, setPriceBounds] = useState<{ min: number; max: number } | null>(null);
  const [catalogueTotal, setCatalogueTotal] = useState<number | null>(null);

  const [products, setProducts] = useState<ProductDto[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  // Deferred query keeps typing responsive while the server search runs.
  const deferredQuery = useDeferredValue(filters.query);

  const allStoreSlugs = useMemo(() => storesCatalog.map((s) => s.slug), [storesCatalog]);
  const storeOptions = useMemo(
    () => storesCatalog.map((s) => ({ slug: s.slug, name: s.name })),
    [storesCatalog],
  );
  const pills = useMemo(() => toCategoryPills(categories), [categories]);
  const namesById = useMemo(() => categoryNameById(categories), [categories]);
  const results = useMemo(() => products.map((dto) => toProduct(dto, namesById)), [products, namesById]);

  /* Load categories + verified stores once. */
  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      try {
        const [cats, stores] = await Promise.all([
          fetchCategories(controller.signal),
          fetchStores({ page: 1, limit: 100 }, controller.signal),
        ]);
        if (cancelled) return;
        setCategories(cats);
        setStoresCatalog(stores.items);
        setStoreTotal(stores.meta.total);
        // Resolve URL store slugs now that the real list is known; unknown
        // slugs (stale links) are dropped, empty selection means "all stores".
        setFilters((prev) => {
          const valid = prev.stores.filter((s) => stores.items.some((x) => x.slug === s));
          if (valid.length === prev.stores.length) return prev;
          return { ...prev, stores: valid };
        });
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        // Keep the page usable with whatever loaded; product fetch below also fails and shows ErrorState.
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, []);

  /* One unfiltered fetch to derive price bounds + catalogue totals. */
  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      try {
        const { items, meta } = await fetchProducts({ page: 1, limit: PAGE_LIMIT }, controller.signal);
        if (cancelled) return;
        setCatalogueTotal(meta.total);
        if (items.length > 0) {
          const prices = items.map((d) => poishaToTaka(d.pricePoisha));
          // eslint-disable-next-line react-hooks/set-state-in-effect -- bounds arrive asynchronously from the API
          setPriceBounds({ min: Math.floor(Math.min(...prices) / 10) * 10, max: Math.ceil(Math.max(...prices) / 10) * 10 });
        }
      } catch {
        /* bounds stay unknown; slider stays disabled and products fetch reports the error */
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, []);

  /* Apply bounds as defaults once known (only for unset URL prices). */
  useEffect(() => {
    if (!priceBounds) return;
    // oxlint-disable-next-line react/set-state-in-effect -- API bounds are an external system; applied once when they arrive
    setFilters((prev) => {
      if (prev.minPrice !== 0 || prev.maxPrice !== 0) {
        return {
          ...prev,
          minPrice: prev.minPrice ? Math.max(priceBounds.min, prev.minPrice) : priceBounds.min,
          maxPrice: prev.maxPrice ? Math.min(priceBounds.max, prev.maxPrice) : priceBounds.max,
        };
      }
      return { ...prev, minPrice: priceBounds.min, maxPrice: priceBounds.max };
    });
  }, [priceBounds]);

  /* Filtered products from the server. */
  useEffect(() => {
    const controller = new AbortController();
    // oxlint-disable-next-line react/set-state-in-effect -- loading flag for the async API fetch below
    setLoading(true);
    (async () => {
      try {
        const selectedStores =
          filters.stores.length > 0 && filters.stores.length < allStoreSlugs.length
            ? filters.stores
            : [];
        const { items, meta } = await fetchProducts(
          {
            q: deferredQuery.trim() || undefined,
            category: filters.category !== "All" ? filters.category : undefined,
            sort: filters.sort,
            min: priceBounds && filters.minPrice > priceBounds.min ? takaToPoisha(filters.minPrice) : undefined,
            max: priceBounds && filters.maxPrice < priceBounds.max ? takaToPoisha(filters.maxPrice) : undefined,
            stores: selectedStores.length ? selectedStores.join(",") : undefined,
            sale: filters.onSaleOnly ? "1" : undefined,
            page,
            limit: PAGE_LIMIT,
          },
          controller.signal,
        );
        setProducts(items);
        setTotal(meta.total);
        setError(null);
      } catch (err) {
        if (err instanceof ApiClientError && err.code === "ABORTED") return;
        setError(err instanceof Error ? err.message : "Could not load products.");
        setProducts([]);
        setTotal(0);
      } finally {
        setLoading(false);
      }
    })();
    return () => controller.abort();
    // allStoreSlugs participates only via its length changing when stores load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deferredQuery, filters.category, filters.sort, filters.minPrice, filters.maxPrice, filters.stores, filters.onSaleOnly, page, priceBounds, retryNonce]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  const paramsFromFilters = useCallback(
    (f: ShopFilters) => {
      const p: Record<string, string> = {};
      if (f.query) p.q = f.query;
      if (f.category !== "All") p.category = f.category;
      if (f.sort !== "recommended") p.sort = f.sort;
      if (priceBounds && f.minPrice > priceBounds.min) p.min = String(f.minPrice);
      if (priceBounds && f.maxPrice < priceBounds.max) p.max = String(f.maxPrice);
      if (f.stores.length > 0 && f.stores.length < allStoreSlugs.length) p.stores = f.stores.join(",");
      if (f.onSaleOnly) p.sale = "1";
      return p;
    },
    [priceBounds, allStoreSlugs.length],
  );

  const syncUrl = useCallback(
    (f: ShopFilters) => {
      const qs = new URLSearchParams(paramsFromFilters(f)).toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, paramsFromFilters],
  );

  // NOTE: never call syncUrl (router.replace) inside a setFilters updater.
  // Callers (FilterPanel included) already derive patches from current filters.
  const update = useCallback(
    (patch: Partial<ShopFilters>) => {
      const next = { ...filters, ...patch };
      setFilters(next);
      setPage(1);
      syncUrl(next);
    },
    [filters, syncUrl],
  );

  const clearAll = useCallback(() => {
    setFilters({
      query: "", category: "All", sort: "recommended",
      minPrice: priceBounds?.min ?? 0, maxPrice: priceBounds?.max ?? 0,
      stores: [], onSaleOnly: false,
    });
    setPage(1);
    router.replace(pathname, { scroll: false });
  }, [pathname, router, priceBounds]);

  const filterPanel = (
    <FilterPanel
      filters={filters}
      onChange={update}
      onClear={clearAll}
      stores={storeOptions}
      priceMin={priceBounds?.min ?? 0}
      priceMax={priceBounds?.max ?? 0}
    />
  );

  const toolbarBtn =
    "h-11 rounded border border-line bg-white font-medium text-forest hover:bg-cream focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none";

  const showingFrom = total === 0 ? 0 : (page - 1) * PAGE_LIMIT + 1;
  const showingTo = Math.min(total, page * PAGE_LIMIT);

  return (
    <main id="shop-top" className="flex-1">
      {/* Shop Page Header */}
      <section className="border-b border-line bg-cream py-8 md:py-12">
        <Container>
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="flex max-w-2xl flex-col items-start gap-3">
              <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-sm text-muted">
                <Link href="/" className="rounded-sm hover:text-brand focus-visible:outline-2 focus-visible:outline-forest">Home</Link>
                <ChevronRight className="size-4" aria-hidden="true" />
                <span className="text-forest" aria-current="page">Shop</span>
              </nav>

              <span role="status" className="inline-flex items-center gap-1.5 rounded-full bg-softlime px-3 py-1 text-xs font-semibold tracking-wide text-forest">
                <span className="size-2 rounded-full bg-brand" aria-hidden="true" />
                FRESHFLY MARKETPLACE
              </span>

              <h1 className="text-3xl font-bold tracking-tight text-balance text-forest md:text-4xl">
                Discover Freshness, Every Day.
              </h1>

              <p className="text-muted">
                Explore quality groceries, fresh produce, and everyday essentials from your favorite local stores.
              </p>
            </div>

            <div className="flex items-center gap-3 rounded-lg border border-line bg-white px-4 py-3 shadow-sm">
              <span className="flex size-10 items-center justify-center rounded-md bg-softlime text-brand">
                <Package className="size-5" aria-hidden="true" />
              </span>
              <div>
                <p className="font-semibold tabular-nums text-forest">
                  {catalogueTotal == null ? "… Products" : `${catalogueTotal} Products`}
                </p>
                <p className="text-sm text-muted">
                  From {storeTotal ?? "…"} verified local stores
                </p>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* Search & Filter Toolbar + Horizontal Category Navigation */}
      <section id="categories-bar" className="pt-8 pb-4" aria-label="Search and categories">
        <Container className="flex flex-col gap-4">
          <div className="flex flex-col items-stretch gap-4 rounded-lg border border-line bg-cream p-4 shadow-sm md:flex-row md:items-center">
            <div className="relative flex flex-1 items-center">
              <Search className="pointer-events-none absolute left-3.5 size-5 text-muted" aria-hidden="true" />
              <input
                ref={searchRef} type="search" value={filters.query}
                onChange={(e) => update({ query: e.target.value })}
                placeholder="Search fruits, vegetables, dairy..."
                aria-label="Search products"
                className="h-11 w-full rounded border border-line bg-white pr-10 pl-11 text-ink placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
              />
              {filters.query && (
                <button type="button" onClick={() => update({ query: "" })} aria-label="Clear search"
                  className="absolute right-3 text-muted hover:text-forest focus-visible:outline-2 focus-visible:outline-forest">
                  <X className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 md:justify-end">
              <button type="button" onClick={() => setDrawerOpen(true)}
                className={cx(toolbarBtn, "inline-flex items-center gap-1.5 px-4 lg:hidden")}>
                <SlidersHorizontal className="size-4" aria-hidden="true" /> Filters
                <span className="rounded-full bg-brand px-1.5 py-0.5 text-xs font-semibold text-white">
                  {filters.stores.length > 0 ? filters.stores.length : allStoreSlugs.length}
                </span>
              </button>

              <label htmlFor="sortSelect" className="sr-only">Sort products</label>
              <select id="sortSelect" value={filters.sort}
                onChange={(e) => update({ sort: e.target.value as SortKey })}
                className={cx(toolbarBtn, "pr-9 pl-3.5")}>
                <option value="recommended">Sort: Recommended</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="newest">Newest</option>
                <option value="discount">Highest Discount</option>
              </select>

              <div className="flex items-center rounded border border-line bg-white p-1" role="group" aria-label="View mode">
                {(["grid", "list"] as const).map((mode) => (
                  <button key={mode} type="button" onClick={() => setViewMode(mode)}
                    aria-label={`${mode} view`} aria-pressed={viewMode === mode}
                    className={cx("flex size-9 items-center justify-center rounded",
                      viewMode === mode ? "bg-cream text-forest shadow-sm" : "text-muted hover:text-forest")}>
                    {mode === "grid" ? <LayoutGrid className="size-4" aria-hidden="true" /> : <LayoutList className="size-4" aria-hidden="true" />}
                  </button>
                ))}
              </div>

              <button type="button" onClick={clearAll}
                className="h-11 rounded px-3 font-medium text-brand hover:bg-softlime/60 focus-visible:outline-2 focus-visible:outline-forest">Clear All</button>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Product categories">
            {pills.map((cat) => {
              const active = filters.category === cat.name;
              return (
                <button key={cat.name} type="button" role="tab" aria-selected={active}
                  onClick={() => update({ category: cat.name })}
                  className={cx("inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-forest",
                    active ? "bg-brand text-white shadow-sm" : "border border-line bg-cream text-forest hover:bg-softlime/60")}>
                  {cat.image ? (
                    <img src={cat.image} alt="" loading="lazy" decoding="async" className="size-5 rounded-full object-cover" />
                  ) : (
                    <LayoutGrid className="size-4" aria-hidden="true" />
                  )}
                  {cat.label}
                </button>
              );
            })}
          </div>
        </Container>
      </section>

      {/* Main Shop Layout: Sidebar + Product Grid */}
      <section id="product-grid" className="pb-16">
        <Container className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <aside className="sticky top-24 hidden rounded-lg border border-line bg-cream p-5 shadow-sm lg:col-span-3 lg:block" aria-label="Filters">
            {filterPanel}
            <div className="grid grid-cols-2 gap-2 pt-4">
              <button type="button" onClick={clearAll}
                className="h-10 rounded border border-line bg-white font-medium text-forest hover:bg-softlime/60 focus-visible:outline-2 focus-visible:outline-forest">
                Clear All
              </button>
              <a href="#product-grid"
                className="inline-flex h-10 items-center justify-center rounded bg-brand font-medium text-white shadow-sm hover:bg-forest focus-visible:outline-2 focus-visible:outline-forest">
                Apply Filters
              </a>
            </div>
          </aside>

          <div className="flex flex-col gap-5 lg:col-span-9">
            <p className="text-muted tabular-nums" role="status">
              Showing <strong className="text-forest">{showingFrom}–{showingTo}</strong> of{" "}
              <strong className="text-forest">{total}</strong> products
            </p>

            {loading ? (
              <div aria-busy="true" aria-label="Loading products" className={cx("grid items-stretch gap-4 md:gap-5",
                viewMode === "grid" ? "grid-cols-2 md:grid-cols-3 xl:grid-cols-4" : "grid-cols-1")}>
                {Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)}
              </div>
            ) : error ? (
              <ErrorState
                title="Couldn’t load products"
                message={error}
                onRetry={() => setRetryNonce((n) => n + 1)}
              />
            ) : results.length === 0 ? (
              <EmptyState
                title="No products found."
                description="Try adjusting your filters or searching for something else."
                action={<Button onClick={clearAll}>Clear Filters</Button>}
              />
            ) : (
              <>
                <div className={cx("grid items-stretch gap-4 md:gap-5",
                  viewMode === "grid" ? "grid-cols-2 md:grid-cols-3 xl:grid-cols-4" : "grid-cols-1")}>
                  {results.map((p) => (
                    <ProductCard key={p.id} product={p} layout={viewMode} />
                  ))}
                </div>

                <div className="flex flex-col items-center justify-between gap-4 border-t border-line pt-4 sm:flex-row">
                  <p className="text-sm text-muted tabular-nums">
                    Showing {showingFrom}–{showingTo} of {total} products
                  </p>
                  <nav aria-label="Pagination" className="flex items-center gap-1">
                    <button type="button" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex h-10 items-center gap-1 rounded border border-line bg-cream px-3 text-sm font-medium text-forest shadow-sm transition-colors enabled:hover:bg-white disabled:cursor-not-allowed disabled:opacity-60">
                      <ChevronLeft className="size-4" aria-hidden="true" /> Previous
                    </button>
                    <button type="button" aria-current="page" className="flex size-10 items-center justify-center rounded bg-brand text-sm font-medium text-white shadow-sm">
                      {page}
                    </button>
                    <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex h-10 items-center gap-1 rounded border border-line bg-cream px-3 text-sm font-medium text-forest shadow-sm transition-colors enabled:hover:bg-white disabled:cursor-not-allowed disabled:opacity-60">
                      Next <ChevronRight className="size-4" aria-hidden="true" />
                    </button>
                  </nav>
                </div>
              </>
            )}
          </div>
        </Container>
      </section>

      <MobileFilterDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)}>
        {filterPanel}
      </MobileFilterDrawer>
    </main>
  );
}
