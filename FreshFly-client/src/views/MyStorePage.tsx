"use client";

/**
 * My Store (Step 03E) — GET/PUT /api/v1/store-manager/store.
 * Only manager-editable fields are sent (name, description, logo, cover,
 * address, hours, isOpen); slug/status/manager are server-owned and shown read-only.
 */
import { useEffect, useState, type FormEvent } from "react";
import { fetchOwnStore, updateOwnStore, type StoreDto } from "../lib/manager-api";
import { ApiClientError } from "../lib/api-client";
import { FeedbackBanner, ManagerPageHeader, type Feedback } from "../components/manager/manager-ui";
import { AdminStatusBadge } from "../components/admin/admin-ui";
import { ErrorState } from "../components/ui/ErrorState";
import { SectionSkeleton } from "../components/ui/Skeletons";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Label } from "../components/ui/Label";
import { cx } from "../lib/cx";

const inputWrap = "space-y-1.5";

function storeToForm(s: StoreDto) {
  return {
    name: s.name, description: s.description, hours: s.hours,
    street: s.address.street, area: s.address.area, city: s.address.city, postalCode: s.address.postalCode,
    logo: s.logo ?? "", cover: s.cover ?? "", isOpen: s.isOpen,
  };
}

export function MyStorePage() {
  const [store, setStore] = useState<StoreDto | null>(null);
  const [form, setForm] = useState<ReturnType<typeof storeToForm> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      try {
        const dto = await fetchOwnStore(controller.signal);
        if (!cancelled) { setStore(dto); setForm(storeToForm(dto)); setError(null); }
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        setError(err instanceof Error ? err.message : "Couldn’t load your store.");
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [retryNonce]);

  async function onSave(e: FormEvent) {
    e.preventDefault();
    if (!store || !form) return;
    setFormError(null);
    const body: Record<string, unknown> = {};
    if (form.name.trim() !== store.name) body.name = form.name.trim();
    if (form.description.trim() !== store.description) body.description = form.description.trim();
    if (form.hours.trim() !== store.hours) body.hours = form.hours.trim();
    const logo = form.logo.trim() || null;
    if (logo !== (store.logo ?? null)) body.logo = logo;
    const cover = form.cover.trim() || null;
    if (cover !== (store.cover ?? null)) body.cover = cover;
    const address = { street: form.street.trim(), area: form.area.trim(), city: form.city.trim(), postalCode: form.postalCode.trim() };
    if (JSON.stringify(address) !== JSON.stringify(store.address)) body.address = address;
    if (form.isOpen !== store.isOpen) body.isOpen = form.isOpen;

    if (Object.keys(body).length === 0) {
      setFeedback({ kind: "success", text: "No changes to save." });
      return;
    }
    if (body.name !== undefined && !String(body.name).trim()) {
      setFormError("Store name is required.");
      return;
    }
    setBusy(true);
    try {
      const updated = await updateOwnStore(body);
      setStore(updated);
      setForm(storeToForm(updated));
      setFeedback({ kind: "success", text: "Store saved." });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Couldn’t save your store.");
    } finally {
      setBusy(false);
    }
  }

  const set = (key: keyof NonNullable<typeof form>) => (value: string | boolean) =>
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));

  return (
    <div className="flex flex-col gap-6">
      <ManagerPageHeader
        crumbs={[{ label: "Store Manager" }, { label: "My Store" }]}
        title="My Store"
        description="Your assigned storefront. Slug, status, and manager assignment are managed by admins."
      />
      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {error ? (
        <ErrorState title="Couldn’t load your store" message={error} onRetry={() => setRetryNonce((n) => n + 1)} />
      ) : !store || !form ? (
        <div aria-busy="true" aria-label="Loading store" className="flex flex-col gap-4"><SectionSkeleton /><SectionSkeleton /></div>
      ) : (
        <>
          <section aria-label="Store summary" className="overflow-hidden rounded-lg border border-line bg-white shadow-sm">
            {store.cover && (
              <img src={store.cover} alt="" className="h-36 w-full object-cover" loading="lazy" decoding="async" />
            )}
            <div className="flex flex-wrap items-center gap-3 p-5">
              {store.logo ? (
                <img src={store.logo} alt="" className="size-14 rounded-full object-cover" />
              ) : (
                <span className="flex size-14 items-center justify-center rounded-full bg-forest text-lg font-bold text-white" aria-hidden="true">
                  {store.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <h2 className="flex flex-wrap items-center gap-2 font-headline text-headline-sm text-forest">
                  {store.name} <AdminStatusBadge value={store.status} />
                </h2>
                <p className="text-sm text-muted tabular-nums">/{store.slug}</p>
                <p className="text-sm text-muted">{[store.address.area, store.address.city].filter(Boolean).join(", ") || "No address set"}</p>
              </div>
            </div>
          </section>

          <form onSubmit={onSave} noValidate className="rounded-lg border border-line bg-white p-5 shadow-sm md:p-6">
            <h2 className="font-headline text-headline-sm text-forest">Store Information</h2>
            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className={inputWrap}>
                <Label htmlFor="store-name">Store Name</Label>
                <Input id="store-name" required value={form.name} onChange={(e) => set("name")(e.target.value)} />
              </div>
              <div className={inputWrap}>
                <Label htmlFor="store-hours">Hours</Label>
                <Input id="store-hours" value={form.hours} onChange={(e) => set("hours")(e.target.value)} placeholder="e.g. 08:00–22:00" />
              </div>
              <div className={cx(inputWrap, "md:col-span-2")}>
                <Label htmlFor="store-description">Description</Label>
                <textarea
                  id="store-description" rows={3} value={form.description}
                  onChange={(e) => set("description")(e.target.value)}
                  className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink focus:outline-2 focus:outline-forest"
                />
              </div>
              <Input label="Street" value={form.street} onChange={(e) => set("street")(e.target.value)} />
              <Input label="Area" value={form.area} onChange={(e) => set("area")(e.target.value)} />
              <Input label="City" value={form.city} onChange={(e) => set("city")(e.target.value)} />
              <Input label="Postal Code" value={form.postalCode} onChange={(e) => set("postalCode")(e.target.value)} />
              <Input label="Logo URL" type="url" value={form.logo} onChange={(e) => set("logo")(e.target.value)} placeholder="Optional https URL (blank clears)" />
              <Input label="Cover URL" type="url" value={form.cover} onChange={(e) => set("cover")(e.target.value)} placeholder="Optional https URL (blank clears)" />
            </div>

            <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-sm text-ink">
              <input type="checkbox" checked={form.isOpen} onChange={(e) => set("isOpen")(e.target.checked)}
                className="size-4 rounded border-line accent-forest" />
              Open for customers
            </label>

            {formError && (
              <p role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-error">{formError}</p>
            )}

            <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-line pt-4">
              <Button variant="outline" onClick={() => { setForm(storeToForm(store)); setFormError(null); }} disabled={busy}>Reset</Button>
              <Button type="submit" variant="primary" disabled={busy} aria-busy={busy}>
                {busy ? "Saving…" : "Save Store"}
              </Button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
