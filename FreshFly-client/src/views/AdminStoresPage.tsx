"use client";

/**
 * Admin Stores (Step 03E) — GET/POST/PATCH /api/v1/admin/stores.
 * Status transitions and manager assignment are server-validated
 * (assignment also syncs the manager user’s storeId server-side).
 */
import { useEffect, useState, type FormEvent } from "react";
import {
  createAdminStore, fetchAdminStores, fetchAdminUsers, updateAdminStore, type StoreDto,
} from "../lib/admin-api";
import { ApiClientError } from "../lib/api-client";
import {
  AdminPageHeader, AdminStatusBadge, DetailRow, Drawer, DrawerSection,
  FeedbackBanner, Pagination, type Feedback,
} from "../components/admin/admin-ui";
import { ErrorState } from "../components/ui/ErrorState";
import { SectionSkeleton } from "../components/ui/Skeletons";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Label } from "../components/ui/Label";
import { Modal } from "../components/ui/Modal";
import { cx } from "../lib/cx";

const selectClasses =
  "h-10 rounded-lg border border-line bg-white px-3 text-sm text-forest focus:outline-2 focus:outline-forest";

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending Review", verified: "Verified", rejected: "Rejected", suspended: "Suspended",
};

function statusLabel(s: string) { return STATUS_LABELS[s] ?? s; }

interface StoreForm {
  name: string; description: string; hours: string;
  street: string; area: string; city: string; postalCode: string;
  logo: string; cover: string;
}

const EMPTY_FORM: StoreForm = {
  name: "", description: "", hours: "", street: "", area: "", city: "", postalCode: "", logo: "", cover: "",
};

export function AdminStoresPage() {
  const [stores, setStores] = useState<StoreDto[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [detail, setDetail] = useState<StoreDto | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<StoreForm>(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [managers, setManagers] = useState<Array<{ id: string; name: string; email: string; storeId: string | null }>>([]);
  const PAGE_LIMIT = 20;

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      try {
        const { items, meta } = await fetchAdminStores(
          { status: statusFilter || undefined, page, limit: PAGE_LIMIT }, controller.signal,
        );
        if (!cancelled) { setStores(items); setTotal(meta.total); setError(null); }
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        setStores([]); setError(err instanceof Error ? err.message : "Couldn’t load stores.");
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [statusFilter, page, retryNonce]);

  useEffect(() => {
    const controller = new AbortController();
    fetchAdminUsers({ role: "store_manager", page: 1, limit: 100 }, controller.signal)
      .then(({ items }) => setManagers(items.map((u) => ({ id: u.id, name: u.name, email: u.email, storeId: u.storeId }))))
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const body: Parameters<typeof createAdminStore>[0] = {
        name: form.name.trim(),
        ...(form.description.trim() ? { description: form.description.trim() } : {}),
        ...(form.hours.trim() ? { hours: form.hours.trim() } : {}),
        ...(form.logo.trim() ? { logo: form.logo.trim() } : {}),
        ...(form.cover.trim() ? { cover: form.cover.trim() } : {}),
      };
      const address = {
        street: form.street.trim() || undefined,
        area: form.area.trim() || undefined,
        city: form.city.trim() || undefined,
        postalCode: form.postalCode.trim() || undefined,
      };
      if (Object.values(address).some(Boolean)) body.address = address;
      const created = await createAdminStore(body);
      setStores((prev) => [created, ...(prev ?? [])]);
      setCreateOpen(false);
      setForm(EMPTY_FORM);
      setFeedback({ kind: "success", text: `Store ${created.name} created (starts as Pending Review).` });
      setRetryNonce((n) => n + 1);
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Couldn’t create this store." });
    } finally {
      setBusy(false);
    }
  }

  async function patchStore(id: string, patch: Record<string, unknown>, successText: string) {
    try {
      const updated = await updateAdminStore(id, patch);
      setStores((prev) => (prev ?? []).map((s) => (s.id === updated.id ? updated : s)));
      setDetail((prev) => (prev?.id === updated.id ? updated : prev));
      setFeedback({ kind: "success", text: successText });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Couldn’t update this store." });
    }
  }

  const pageCount = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        crumb="Stores"
        title="Stores"
        description="Marketplace storefronts. New stores start as Pending Review; status and manager assignment are server-validated."
        actions={<Button variant="primary" onClick={() => setCreateOpen(true)}>Create Store</Button>}
      />
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <section aria-label="Filter stores" className="flex items-center gap-3">
        <label className="text-sm text-muted" htmlFor="store-status-filter">Status</label>
        <select id="store-status-filter" value={statusFilter} className={selectClasses}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
          <option value="">All Statuses</option>
          <option value="pending">Pending Review</option>
          <option value="verified">Verified</option>
          <option value="rejected">Rejected</option>
          <option value="suspended">Suspended</option>
        </select>
        <span className="text-sm text-muted tabular-nums">{total} stores</span>
      </section>

      {error ? (
        <ErrorState title="Couldn’t load stores" message={error} onRetry={() => setRetryNonce((n) => n + 1)} />
      ) : stores == null ? (
        <div aria-busy="true" aria-label="Loading stores" className="flex flex-col gap-3"><SectionSkeleton /><SectionSkeleton /></div>
      ) : stores.length === 0 ? (
        <p className="rounded-md border border-dashed border-line bg-white px-4 py-10 text-center text-muted">No stores match this status.</p>
      ) : (
        <>
          <section aria-label="Stores" className="overflow-x-auto rounded-lg border border-line bg-white shadow-sm">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs tracking-wider text-muted uppercase">
                  <th className="px-4 py-3 font-semibold">Store</th>
                  <th className="px-4 py-3 font-semibold">Location</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Open</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {stores.map((s) => (
                  <tr key={s.id} className="hover:bg-cream">
                    <td className="px-4 py-3">
                      <p className="font-medium text-forest">{s.name}</p>
                      <p className="max-w-md truncate text-xs text-muted">{s.description || "—"}</p>
                      <p className="text-xs text-muted tabular-nums">/{s.slug}</p>
                    </td>
                    <td className="px-4 py-3 text-muted">{[s.address.area, s.address.city].filter(Boolean).join(", ") || "—"}</td>
                    <td className="px-4 py-3"><AdminStatusBadge value={statusLabel(s.status)} /></td>
                    <td className="px-4 py-3 text-muted">{s.isOpen ? "Open" : "Closed"}</td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="outline" size="sm" onClick={() => setDetail(s)}>Manage</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <Pagination page={page} pageCount={pageCount} onPage={setPage} label="Stores pagination" />
        </>
      )}

      <Drawer open={detail !== null} title={detail?.name ?? "Store"} onClose={() => setDetail(null)}>
        {detail && (
          <>
            <DrawerSection title="Details">
              <DetailRow label="Slug">/{detail.slug}</DetailRow>
              <DetailRow label="Status">{statusLabel(detail.status)}</DetailRow>
              <DetailRow label="Description">{detail.description || "—"}</DetailRow>
              <DetailRow label="Hours">{detail.hours || "—"}</DetailRow>
              <DetailRow label="Address">
                {[detail.address.street, detail.address.area, detail.address.city, detail.address.postalCode].filter(Boolean).join(", ") || "—"}
              </DetailRow>
              <DetailRow label="Open">{detail.isOpen ? "Yes" : "No"}</DetailRow>
            </DrawerSection>
            <DrawerSection title="Moderation">
              <div className="flex flex-col gap-3">
                <label className="block">
                  <span className="mb-1 block text-sm font-medium text-ink">Status</span>
                  <select className={cx(selectClasses, "w-full")} value={detail.status}
                    onChange={(e) => { void patchStore(detail.id, { status: e.target.value }, "Store status updated."); }}>
                    <option value="pending">Pending Review</option>
                    <option value="verified">Verified</option>
                    <option value="rejected">Rejected</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-medium text-ink">Assigned manager</span>
                  <select
                    className={cx(selectClasses, "w-full")} value={detail.managerId ?? ""}
                    onChange={(e) => { void patchStore(detail.id, { managerId: e.target.value || null }, "Store manager updated."); }}
                  >
                    <option value="">Unassigned</option>
                    {managers.map((m) => (
                      <option key={m.id} value={m.id}>{m.name} ({m.email}){m.storeId && m.storeId !== detail.id ? " — assigned elsewhere" : ""}</option>
                    ))}
                  </select>
                  <span className="mt-1 block text-xs text-muted">Managers without a store see an empty catalogue. Assignment is synced server-side.</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink">
                  <input type="checkbox" checked={detail.isOpen}
                    onChange={(e) => { void patchStore(detail.id, { isOpen: e.target.checked }, "Store availability updated."); }}
                    className="size-4 rounded border-line accent-forest" />
                  Open for customers
                </label>
              </div>
            </DrawerSection>
          </>
        )}
      </Drawer>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Store">
        <form onSubmit={onCreate} noValidate className="flex flex-col gap-4">
          <p className="text-sm text-muted">New stores start as Pending Review. Assign a manager afterwards from Manage.</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Store Name" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
            <Input label="Hours" value={form.hours} onChange={(e) => setForm((f) => ({ ...f, hours: e.target.value }))} placeholder="e.g. 08:00–22:00" />
            <Input label="Street" value={form.street} onChange={(e) => setForm((f) => ({ ...f, street: e.target.value }))} />
            <Input label="Area" value={form.area} onChange={(e) => setForm((f) => ({ ...f, area: e.target.value }))} />
            <Input label="City" value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} />
            <Input label="Postal Code" value={form.postalCode} onChange={(e) => setForm((f) => ({ ...f, postalCode: e.target.value }))} />
            <Input label="Logo URL" value={form.logo} onChange={(e) => setForm((f) => ({ ...f, logo: e.target.value }))} placeholder="Optional https URL" />
            <Input label="Cover URL" value={form.cover} onChange={(e) => setForm((f) => ({ ...f, cover: e.target.value }))} placeholder="Optional https URL" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-store-description">Description</Label>
            <textarea
              id="new-store-description" rows={3} value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink focus:outline-2 focus:outline-forest"
            />
          </div>
          <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
            <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={busy}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={busy || !form.name.trim()} aria-busy={busy}>
              {busy ? "Creating…" : "Create Store"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
