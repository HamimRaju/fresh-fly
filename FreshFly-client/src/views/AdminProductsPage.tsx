"use client";

/**
 * Admin Products + Categories (Step 03E).
 * Products: GET /admin/products (status/store filters) and PATCH moderation
 * to active|draft|archived only — creation/deletion are manager-owned.
 * Categories: GET/POST/PATCH/DELETE /admin/categories (slug is immutable
 * server-side; deletion is refused while products reference the category).
 */
import { useEffect, useState, type FormEvent } from "react";
import {
  createAdminCategory, deleteAdminCategory, fetchAdminCategories, fetchAdminProducts,
  fetchAdminStores, setAdminProductStatus, updateAdminCategory,
  type CategoryDto, type ProductDto, type StoreDto,
} from "../lib/admin-api";
import { ApiClientError } from "../lib/api-client";
import { poishaToTaka } from "../lib/catalogue";
import { formatPrice } from "../lib/shop-data";
import {
  AdminPageHeader, AdminStatusBadge, ConfirmDialog, FeedbackBanner, Pagination, type Feedback,
} from "../components/admin/admin-ui";
import { ErrorState } from "../components/ui/ErrorState";
import { SectionSkeleton } from "../components/ui/Skeletons";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";

const selectClasses =
  "h-10 rounded-lg border border-line bg-white px-3 text-sm text-forest focus:outline-2 focus:outline-forest";

const STATUS_LABELS: Record<string, string> = { active: "Active", draft: "Draft", archived: "Archived" };

function statusLabel(s: string) { return STATUS_LABELS[s] ?? s; }

export function AdminProductsPage() {
  const [products, setProducts] = useState<ProductDto[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [storeFilter, setStoreFilter] = useState("");
  const [stores, setStores] = useState<StoreDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [confirmStatus, setConfirmStatus] = useState<{ product: ProductDto; status: "active" | "draft" | "archived" } | null>(null);
  const [confirmCategory, setConfirmCategory] = useState<CategoryDto | null>(null);
  const [newCategory, setNewCategory] = useState({ name: "", image: "", sortOrder: "" });
  const [busyCategory, setBusyCategory] = useState(false);
  const PAGE_LIMIT = 20;

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      try {
        const [prod, cats, storeList] = await Promise.all([
          fetchAdminProducts({ status: statusFilter || undefined, storeId: storeFilter || undefined, page, limit: PAGE_LIMIT }, controller.signal),
          fetchAdminCategories({ page: 1, limit: 100 }, controller.signal),
          fetchAdminStores({ page: 1, limit: 100 }, controller.signal),
        ]);
        if (cancelled) return;
        setProducts(prod.items); setTotal(prod.meta.total);
        setCategories(cats.items);
        setStores(storeList.items);
        setError(null);
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        setProducts([]); setError(err instanceof Error ? err.message : "Couldn’t load products.");
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [statusFilter, storeFilter, page, retryNonce]);

  async function applyProductStatus() {
    if (!confirmStatus) return;
    const { product, status } = confirmStatus;
    setConfirmStatus(null);
    try {
      const updated = await setAdminProductStatus(product.id, status);
      setProducts((prev) => (prev ?? []).map((p) => (p.id === updated.id ? updated : p)));
      setFeedback({ kind: "success", text: `${updated.name} is now ${statusLabel(updated.status)}.` });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Couldn’t update this product." });
    }
  }

  async function onCreateCategory(e: FormEvent) {
    e.preventDefault();
    setBusyCategory(true);
    try {
      const created = await createAdminCategory({
        name: newCategory.name.trim(),
        ...(newCategory.image.trim() ? { image: newCategory.image.trim() } : {}),
        ...(newCategory.sortOrder.trim() ? { sortOrder: Number(newCategory.sortOrder) } : {}),
      });
      setCategories((prev) => [...(prev ?? []), created].sort((a, b) => a.sortOrder - b.sortOrder));
      setNewCategory({ name: "", image: "", sortOrder: "" });
      setFeedback({ kind: "success", text: `Category ${created.name} created.` });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Couldn’t create this category." });
    } finally {
      setBusyCategory(false);
    }
  }

  async function patchCategory(id: string, patch: { name?: string; sortOrder?: number; isActive?: boolean }) {
    try {
      const updated = await updateAdminCategory(id, patch);
      setCategories((prev) => (prev ?? []).map((c) => (c.id === updated.id ? updated : c)));
      setFeedback({ kind: "success", text: `Category ${updated.name} updated.` });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Couldn’t update this category." });
    }
  }

  async function removeCategory() {
    if (!confirmCategory) return;
    const target = confirmCategory;
    setConfirmCategory(null);
    try {
      await deleteAdminCategory(target.id);
      setCategories((prev) => (prev ?? []).filter((c) => c.id !== target.id));
      setFeedback({ kind: "success", text: `Category ${target.name} deleted.` });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Couldn’t delete this category." });
    }
  }

  const pageCount = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        crumb="Products"
        title="Products"
        description="Marketplace catalogue moderation. Managers own creation; admins control visibility (active / draft / archived)."
      />
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <section aria-label="Filter products" className="flex flex-wrap items-center gap-3">
        <select value={statusFilter} aria-label="Filter by status" className={selectClasses}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
        <select value={storeFilter} aria-label="Filter by store" className={selectClasses}
          onChange={(e) => { setStoreFilter(e.target.value); setPage(1); }}>
          <option value="">All Stores</option>
          {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <span className="text-sm text-muted tabular-nums">{total} products</span>
      </section>

      {error ? (
        <ErrorState title="Couldn’t load products" message={error} onRetry={() => setRetryNonce((n) => n + 1)} />
      ) : products == null ? (
        <div aria-busy="true" aria-label="Loading products" className="flex flex-col gap-3"><SectionSkeleton /><SectionSkeleton /></div>
      ) : products.length === 0 ? (
        <p className="rounded-md border border-dashed border-line bg-white px-4 py-10 text-center text-muted">No products match these filters.</p>
      ) : (
        <>
          <section aria-label="Products" className="overflow-x-auto rounded-lg border border-line bg-white shadow-sm">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs tracking-wider text-muted uppercase">
                  <th className="px-4 py-3 font-semibold">Product</th>
                  <th className="px-4 py-3 font-semibold">Store</th>
                  <th className="px-4 py-3 font-semibold">Price</th>
                  <th className="px-4 py-3 font-semibold">Stock</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Moderate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-cream">
                    <td className="px-4 py-3">
                      <p className="font-medium text-forest">{p.name}</p>
                      <p className="text-xs text-muted">/{p.slug}{p.sku ? ` · SKU ${p.sku}` : ""} · {p.unit}</p>
                    </td>
                    <td className="px-4 py-3 text-muted">{p.storeName ?? p.storeId}</td>
                    <td className="px-4 py-3 tabular-nums text-forest">
                      {formatPrice(poishaToTaka(p.pricePoisha))}
                      {p.compareAtPoisha != null && (
                        <span className="ml-1 text-xs text-muted line-through">{formatPrice(poishaToTaka(p.compareAtPoisha))}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-muted">{p.availableQty} available</td>
                    <td className="px-4 py-3"><AdminStatusBadge value={statusLabel(p.status)} /></td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {p.status !== "active" && (
                          <Button variant="outline" size="sm" onClick={() => setConfirmStatus({ product: p, status: "active" })}>Activate</Button>
                        )}
                        {p.status !== "draft" && (
                          <Button variant="ghost" size="sm" onClick={() => setConfirmStatus({ product: p, status: "draft" })}>Draft</Button>
                        )}
                        {p.status !== "archived" && (
                          <Button variant="ghost" size="sm" onClick={() => setConfirmStatus({ product: p, status: "archived" })}>Archive</Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <Pagination page={page} pageCount={pageCount} onPage={setPage} label="Products pagination" />
        </>
      )}

      {/* Categories */}
      <section aria-label="Categories" className="rounded-lg border border-line bg-white p-5 shadow-sm">
        <h2 className="font-headline text-headline-sm text-forest">Categories</h2>
        <p className="mt-1 text-sm text-muted">Slugs are generated server-side from names and stay stable. Categories with products can’t be deleted — deactivate instead.</p>

        {categories == null ? (
          <SectionSkeleton />
        ) : (
          <ul className="mt-4 flex flex-col divide-y divide-line text-sm">
            {categories.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="min-w-0 flex-1">
                  <span className="font-medium text-forest">{c.name}</span>
                  <span className="block text-xs text-muted tabular-nums">/{c.slug} · sort {c.sortOrder}</span>
                </span>
                <AdminStatusBadge value={c.isActive ? "Active" : "Inactive"} />
                <Button variant="ghost" size="sm" onClick={() => { void patchCategory(c.id, { isActive: !c.isActive }); }}>
                  {c.isActive ? "Deactivate" : "Activate"}
                </Button>
                <Button variant="outline" size="sm" onClick={() => setConfirmCategory(c)}>Delete</Button>
              </li>
            ))}
            {categories.length === 0 && <li className="py-4 text-muted">No categories yet.</li>}
          </ul>
        )}

        <form onSubmit={onCreateCategory} className="mt-5 grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-[1fr_1fr_120px_auto]">
          <Input label="New Category Name" required value={newCategory.name} onChange={(e) => setNewCategory((f) => ({ ...f, name: e.target.value }))} />
          <Input label="Image URL" value={newCategory.image} onChange={(e) => setNewCategory((f) => ({ ...f, image: e.target.value }))} placeholder="Optional https URL" />
          <Input label="Sort Order" inputMode="numeric" value={newCategory.sortOrder} onChange={(e) => setNewCategory((f) => ({ ...f, sortOrder: e.target.value }))} />
          <div className="flex items-end">
            <Button type="submit" variant="primary" disabled={busyCategory || !newCategory.name.trim()} aria-busy={busyCategory}>
              {busyCategory ? "Creating…" : "Add Category"}
            </Button>
          </div>
        </form>
      </section>

      <ConfirmDialog
        open={confirmStatus !== null}
        title={confirmStatus ? `Set ${confirmStatus.product.name} to ${statusLabel(confirmStatus.status)}?` : "Confirm"}
        description="Visibility changes apply immediately to the public catalogue."
        confirmLabel="Apply"
        destructive={confirmStatus?.status === "archived"}
        onCancel={() => setConfirmStatus(null)}
        onConfirm={() => { void applyProductStatus(); }}
      />
      <ConfirmDialog
        open={confirmCategory !== null}
        title={confirmCategory ? `Delete category ${confirmCategory.name}?` : "Delete category?"}
        description="Categories with products are refused by the server — deactivate instead in that case."
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirmCategory(null)}
        onConfirm={() => { void removeCategory(); }}
      />
    </div>
  );
}
