"use client";

/**
 * Store Manager Products & Inventory (Step 03E):
 *   GET    /store-manager/products        (own store only, server-scoped)
 *   PATCH  /store-manager/products/bulk   (status / price for selected)
 *   DELETE /store-manager/products/:id    (archives server-side)
 *   POST   /store-manager/inventory/:productId/adjustments (audited stock delta)
 *   GET    /store-manager/inventory/:productId/adjustments (history in modal)
 * Prices shown are server poisha converted for display; stock changes go
 * through adjustments (reserved-aware server-side), never direct edits here.
 */
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  adjustStock, archiveManagerProduct, bulkUpdateManagerProducts, fetchInventory,
  fetchManagerProducts, fetchStockAdjustments, type InventoryItemDto, type ProductDto,
} from "../lib/manager-api";
import { fetchCategories, poishaToTaka, takaToPoisha, type CategoryDto } from "../lib/catalogue";
import { ApiClientError } from "../lib/api-client";
import { formatPrice } from "../lib/shop-data";
import { FeedbackBanner, ManagerPageHeader, StatCards, type Feedback } from "../components/manager/manager-ui";
import { AdminStatusBadge } from "../components/admin/admin-ui";
import { ErrorState } from "../components/ui/ErrorState";
import { SectionSkeleton } from "../components/ui/Skeletons";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Label } from "../components/ui/Label";
import { Modal } from "../components/ui/Modal";
import { cx } from "../lib/cx";
import { resolveProductImage } from "../lib/product-image-resolution";
import { ProductImage } from "../components/product/ProductImage";

const selectClasses =
  "h-10 rounded-lg border border-line bg-white px-3 text-sm text-forest focus:outline-2 focus:outline-forest";

const STATUS_LABELS: Record<string, string> = { active: "Active", draft: "Draft", archived: "Archived" };

function fmtDateTime(value: string | undefined) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function ManagerProductsPage() {
  const [products, setProducts] = useState<ProductDto[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkPriceTaka, setBulkPriceTaka] = useState("");
  const [busy, setBusy] = useState(false);
  const [stockProduct, setStockProduct] = useState<ProductDto | null>(null);
  const [stockDelta, setStockDelta] = useState("");
  const [stockReason, setStockReason] = useState("");
  const [adjustments, setAdjustments] = useState<Array<{ id: string; delta: number; previousQty: number; newQty: number; reason: string; createdAt: string }> | null>(null);
  const PAGE_LIMIT = 20;

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      try {
        const fetcher = lowStockOnly
          ? fetchInventory({ q: query.trim() || undefined, status: "active", lowStock: "true", page, limit: PAGE_LIMIT }, controller.signal)
          : fetchManagerProducts({ q: query.trim() || undefined, status: status || undefined, page, limit: PAGE_LIMIT }, controller.signal);
        const [result, cats] = await Promise.all([
          fetcher,
          fetchCategories(controller.signal).catch(() => [] as CategoryDto[]),
        ]);
        if (cancelled) return;
        const items = result.items as Array<ProductDto | InventoryItemDto>;
        setProducts(items);
        setTotal(result.meta.total);
        if (cats.length) setCategories(cats);
        setError(null);
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        setProducts([]); setError(err instanceof Error ? err.message : "Couldn’t load products.");
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [query, status, lowStockOnly, page, retryNonce]);

  const categoryName = (id: string) => categories.find((c) => c.id === id)?.name ?? "—";
  const activeCount = (products ?? []).filter((p) => p.status === "active").length;
  const lowStockCount = (products ?? []).filter((p) => p.availableQty <= 5 && p.status === "active").length;

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  async function applyBulk(patch: { pricePoisha?: number; status?: "active" | "draft" | "archived" }, label: string) {
    if (selected.size === 0) return;
    setBusy(true);
    try {
      const updated = await bulkUpdateManagerProducts(
        [...selected].map((id) => ({ id, ...patch })),
      );
      const byId = new Map(updated.map((p) => [p.id, p]));
      setProducts((prev) => (prev ?? []).map((p) => byId.get(p.id) ?? p));
      setSelected(new Set());
      setBulkPriceTaka("");
      setFeedback({ kind: "success", text: `${label} applied to ${updated.length} product${updated.length === 1 ? "" : "s"}.` });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Bulk update failed." });
    } finally {
      setBusy(false);
    }
  }

  async function archiveProduct(p: ProductDto) {
    setBusy(true);
    try {
      const updated = await archiveManagerProduct(p.id);
      setProducts((prev) => (prev ?? []).map((x) => (x.id === updated.id ? updated : x)));
      setFeedback({ kind: "success", text: `${updated.name} archived.` });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Couldn’t archive this product." });
    } finally {
      setBusy(false);
    }
  }

  async function openStock(p: ProductDto) {
    setStockProduct(p);
    setStockDelta("");
    setStockReason("");
    setAdjustments(null);
    fetchStockAdjustments(p.id)
      .then(({ items }) => setAdjustments(items as typeof adjustments))
      .catch(() => setAdjustments([]));
  }

  async function onAdjust(e: FormEvent) {
    e.preventDefault();
    if (!stockProduct) return;
    const delta = Number(stockDelta);
    if (!Number.isInteger(delta) || delta === 0) {
      setFeedback({ kind: "error", text: "Enter a non-zero whole-number stock change." });
      return;
    }
    if (stockReason.trim().length < 3) {
      setFeedback({ kind: "error", text: "Give a reason of at least 3 characters (recorded in the audit trail)." });
      return;
    }
    setBusy(true);
    try {
      const { product } = await adjustStock(stockProduct.id, { delta, reason: stockReason.trim() });
      setProducts((prev) => (prev ?? []).map((x) => (x.id === product.id ? product : x)));
      setStockProduct(product);
      setStockDelta("");
      setStockReason("");
      const { items } = await fetchStockAdjustments(product.id);
      setAdjustments(items as typeof adjustments);
      setFeedback({ kind: "success", text: `Stock for ${product.name} is now ${product.availableQty} available.` });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Couldn’t adjust stock." });
    } finally {
      setBusy(false);
    }
  }

  const pageCount = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  return (
    <div className="flex flex-col gap-6">
      <ManagerPageHeader
        crumbs={[{ label: "Store Manager" }, { label: "Products & Inventory" }]}
        title="Products & Inventory"
        description="Your assigned store’s catalogue only. Stock changes are audited adjustments, never direct edits."
        actions={<Link href="/store-manager/products/new" className="inline-flex h-10 items-center rounded-md bg-brand px-4 text-sm font-semibold text-white hover:bg-forest">Add Product</Link>}
      />
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <StatCards stats={[
        { label: "Products on Page", value: String(products?.length ?? "…"), hint: `${total} total` },
        { label: "Active on Page", value: String(activeCount) },
        { label: "Low Stock on Page", value: String(lowStockCount), hint: "Available ≤ 5" },
      ]} />

      <section aria-label="Search and filter products" className="flex flex-col gap-3 rounded-md border border-line bg-white p-4 shadow-sm lg:flex-row lg:items-center">
        <input
          type="search" value={query} aria-label="Search products by name or SKU"
          onChange={(e) => { setQuery(e.target.value); setPage(1); }}
          placeholder="Search name or SKU…"
          className="h-10 flex-1 rounded-lg border border-line bg-white px-3 text-sm text-forest placeholder:text-neutral-400 focus:outline-2 focus:outline-forest"
        />
        <select value={status} aria-label="Filter by status" className={cx(selectClasses, "lg:w-44")} disabled={lowStockOnly}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-forest">
          <input type="checkbox" checked={lowStockOnly}
            onChange={(e) => { setLowStockOnly(e.target.checked); setPage(1); }}
            className="size-4 rounded border-line accent-forest" />
          Low stock only
        </label>
      </section>

      {selected.size > 0 && (
        <section aria-label="Bulk actions" className="flex flex-wrap items-end gap-2 rounded-md border border-line bg-cream p-4">
          <p className="w-full text-sm font-medium text-forest">{selected.size} selected</p>
          <div className="w-40">
            <Label htmlFor="bulk-price">New Price (৳)</Label>
            <Input id="bulk-price" inputMode="decimal" value={bulkPriceTaka}
              onChange={(e) => setBulkPriceTaka(e.target.value)} placeholder="Price for all" />
          </div>
          <Button variant="outline" size="sm" disabled={busy || !bulkPriceTaka.trim()}
            onClick={() => { void applyBulk({ pricePoisha: takaToPoisha(Number(bulkPriceTaka)) }, "Price update"); }}>
            Apply Price
          </Button>
          {(["active", "draft", "archived"] as const).map((s) => (
            <Button key={s} variant="outline" size="sm" disabled={busy}
              onClick={() => { void applyBulk({ status: s }, `Set ${STATUS_LABELS[s]}`); }}>
              Set {STATUS_LABELS[s]}
            </Button>
          ))}
          <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>Clear</Button>
        </section>
      )}

      {error ? (
        <ErrorState title="Couldn’t load products" message={error} onRetry={() => setRetryNonce((n) => n + 1)} />
      ) : products == null ? (
        <div aria-busy="true" aria-label="Loading products" className="flex flex-col gap-3"><SectionSkeleton /><SectionSkeleton /></div>
      ) : products.length === 0 ? (
        <p className="rounded-md border border-dashed border-line bg-white px-4 py-10 text-center text-muted">
          No products match these filters.{" "}
          <Link href="/store-manager/products/new" className="font-semibold text-brand hover:underline">Add a product</Link>
        </p>
      ) : (
        <>
          <section aria-label="Products" className="overflow-x-auto rounded-lg border border-line bg-white shadow-sm">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs tracking-wider text-muted uppercase">
                  <th className="px-4 py-3 font-semibold"><span className="sr-only">Select</span></th>
                  <th className="px-4 py-3 font-semibold">Product</th>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Price</th>
                  <th className="px-4 py-3 font-semibold">Stock</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-cream">
                    <td className="px-4 py-3">
                      <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggleSelect(p.id)}
                        aria-label={`Select ${p.name}`} className="size-4 rounded border-line accent-forest" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <ProductImage src={resolveProductImage(p)} alt={p.name} className="size-10 shrink-0 rounded-md bg-cream object-cover" />
                        <div>
                          <p className="font-medium text-forest">{p.name}</p>
                          <p className="text-xs text-muted">{p.sku ? `SKU ${p.sku} · ` : ""}{p.unit}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted">{categoryName(p.categoryId)}</td>
                    <td className="px-4 py-3 tabular-nums text-forest">
                      {formatPrice(poishaToTaka(p.pricePoisha))}
                      {p.compareAtPoisha != null && (
                        <span className="ml-1 text-xs text-muted line-through">{formatPrice(poishaToTaka(p.compareAtPoisha))}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      <span className={p.availableQty <= 5 && p.status === "active" ? "font-semibold text-amber-700" : "text-muted"}>
                        {p.availableQty} available
                      </span>
                      <span className="block text-xs text-muted">{p.stockQty} in stock · {p.reservedQty} reserved</span>
                    </td>
                    <td className="px-4 py-3"><AdminStatusBadge value={STATUS_LABELS[p.status] ?? p.status} /></td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <Link href={`/store-manager/products/${p.id}/edit`}
                          className="inline-flex h-8 items-center rounded-md border border-line px-2.5 text-xs font-semibold text-forest hover:bg-cream">
                          Edit
                        </Link>
                        <Button variant="outline" size="sm" onClick={() => { void openStock(p); }}>Stock</Button>
                        {p.status !== "archived" && (
                          <Button variant="ghost" size="sm" disabled={busy} onClick={() => { void archiveProduct(p); }}>Archive</Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <nav aria-label="Products pagination" className="flex items-center justify-between gap-3">
            <button type="button" disabled={page <= 1} onClick={() => setPage((x) => Math.max(1, x - 1))}
              className="inline-flex h-9 items-center rounded-md border border-line bg-white px-3 text-sm font-medium hover:bg-cream disabled:opacity-50">
              Previous
            </button>
            <span className="text-sm text-muted tabular-nums">Page {page} of {pageCount}</span>
            <button type="button" disabled={page >= pageCount} onClick={() => setPage((x) => Math.min(pageCount, x + 1))}
              className="inline-flex h-9 items-center rounded-md border border-line bg-white px-3 text-sm font-medium hover:bg-cream disabled:opacity-50">
              Next
            </button>
          </nav>
        </>
      )}

      <Modal open={stockProduct !== null} onClose={() => setStockProduct(null)} title={stockProduct ? `Stock — ${stockProduct.name}` : "Stock"}>
        {stockProduct && (
          <form onSubmit={onAdjust} noValidate className="flex flex-col gap-4">
            <p className="text-sm text-muted tabular-nums">
              Stock {stockProduct.stockQty} · Reserved {stockProduct.reservedQty} · Available {stockProduct.availableQty}
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label="Change (delta)" required inputMode="numeric" value={stockDelta}
                onChange={(e) => setStockDelta(e.target.value)} placeholder="e.g. +10 or -3" />
              <Input label="Reason (required)" required value={stockReason}
                onChange={(e) => setStockReason(e.target.value)} placeholder="e.g. Restock delivery" />
            </div>
            <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
              <Button variant="outline" onClick={() => setStockProduct(null)} disabled={busy}>Close</Button>
              <Button type="submit" variant="primary" disabled={busy} aria-busy={busy}>
                {busy ? "Adjusting…" : "Adjust Stock"}
              </Button>
            </div>

            <div className="border-t border-line pt-4">
              <h3 className="text-sm font-semibold text-forest">Recent Adjustments</h3>
              {adjustments == null ? (
                <SectionSkeleton />
              ) : adjustments.length === 0 ? (
                <p className="mt-2 text-sm text-muted">No adjustments recorded yet.</p>
              ) : (
                <ul className="mt-2 flex flex-col gap-1.5 text-sm">
                  {adjustments.map((a) => (
                    <li key={a.id} className="flex flex-wrap justify-between gap-2 rounded-md border border-line bg-cream px-3 py-2">
                      <span className="tabular-nums text-forest">{a.delta > 0 ? `+${a.delta}` : a.delta} · {a.previousQty} → {a.newQty}</span>
                      <span className="text-muted">{a.reason} · {fmtDateTime(a.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
