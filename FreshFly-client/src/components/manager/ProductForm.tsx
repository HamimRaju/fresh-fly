"use client";

/**
 * Shared manager product form (Step 03E) for Add and Edit.
 * Money fields are taka in the UI and converted to integer poisha by the
 * builders in manager-api.ts — the server stores poisha. Update submissions
 * never send stockQty (stock changes only via audited inventory adjustments).
 */
import { useState, type FormEvent } from "react";
import type { CategoryDto } from "../../lib/catalogue";
import type { ProductStatus } from "../../lib/manager-api";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { Label } from "../ui/Label";

export interface ProductFormValues {
  name: string;
  sku: string;
  unit: string;
  description: string;
  imagesText: string;
  priceTaka: string;
  compareAtTaka: string;
  categoryId: string;
  stockQty: string;
  status: ProductStatus;
  badgesText: string;
}

/* oxlint-disable-next-line react/only-export-components -- shared by Add and Edit Product views */
export const EMPTY_PRODUCT_FORM: ProductFormValues = {
  name: "", sku: "", unit: "", description: "", imagesText: "",
  priceTaka: "", compareAtTaka: "", categoryId: "", stockQty: "", status: "draft", badgesText: "",
};

const selectClasses =
  "h-10 w-full rounded-lg border border-line bg-white px-3 text-sm text-forest focus:outline-2 focus:outline-forest";

/* oxlint-disable-next-line react/only-export-components -- shared by Add and Edit Product views */
export function parseLines(text: string): string[] {
  return text.split("\n").map((s) => s.trim()).filter(Boolean);
}

/* oxlint-disable-next-line react/only-export-components -- shared by Add and Edit Product views */
export function parseCsv(text: string): string[] {
  return text.split(",").map((s) => s.trim()).filter(Boolean);
}

export function ProductForm({
  values, onChange, categories, showStockQty, submitLabel, busy, submitError, onSubmit, onCancel,
}: {
  values: ProductFormValues;
  onChange: (patch: Partial<ProductFormValues>) => void;
  categories: readonly CategoryDto[];
  showStockQty: boolean;
  submitLabel: string;
  busy: boolean;
  submitError: string | null;
  onSubmit: (e: FormEvent) => void;
  onCancel?: () => void;
}) {
  const [localError, setLocalError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!values.name.trim()) return setLocalError("Product name is required.");
    if (!values.unit.trim()) return setLocalError("Unit is required (e.g. 1 kg).");
    if (!values.categoryId) return setLocalError("Choose a category.");
    const price = Number(values.priceTaka);
    if (!Number.isFinite(price) || price <= 0) return setLocalError("Enter a valid price greater than zero.");
    if (values.compareAtTaka.trim()) {
      const compare = Number(values.compareAtTaka);
      if (!Number.isFinite(compare) || compare < price) {
        return setLocalError("Compare-at price must be at least the selling price (or blank).");
      }
    }
    for (const url of parseLines(values.imagesText)) {
      try {
        const parsed = new URL(url);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new Error("scheme");
      } catch {
        return setLocalError(`Invalid image URL: ${url}`);
      }
    }
    setLocalError(null);
    onSubmit(e);
  }

  const set = (key: keyof ProductFormValues) => (value: string) => onChange({ [key]: value });

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5 rounded-lg border border-line bg-white p-5 shadow-sm md:p-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="pf-name">Product Name</Label>
          <Input id="pf-name" required value={values.name} onChange={(e) => set("name")(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pf-sku">SKU (optional)</Label>
          <Input id="pf-sku" value={values.sku} onChange={(e) => set("sku")(e.target.value)} placeholder="Server uppercases it" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pf-category">Category</Label>
          <select id="pf-category" required value={values.categoryId} onChange={(e) => set("categoryId")(e.target.value)} className={selectClasses}>
            <option value="">Select a category…</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pf-status">Status</Label>
          <select id="pf-status" value={values.status} onChange={(e) => onChange({ status: e.target.value as ProductStatus })} className={selectClasses}>
            <option value="draft">Draft</option>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pf-price">Price (৳)</Label>
          <Input id="pf-price" required inputMode="decimal" value={values.priceTaka}
            onChange={(e) => set("priceTaka")(e.target.value)} placeholder="e.g. 420" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pf-compare">Compare-at Price (৳, optional)</Label>
          <Input id="pf-compare" inputMode="decimal" value={values.compareAtTaka}
            onChange={(e) => set("compareAtTaka")(e.target.value)} placeholder="Blank = no compare-at" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pf-unit">Unit</Label>
          <Input id="pf-unit" required value={values.unit} onChange={(e) => set("unit")(e.target.value)} placeholder="e.g. 5 kg bag" />
        </div>
        {showStockQty && (
          <div className="space-y-1.5">
            <Label htmlFor="pf-stock">Initial Stock Qty (optional)</Label>
            <Input id="pf-stock" inputMode="numeric" value={values.stockQty}
              onChange={(e) => set("stockQty")(e.target.value)} placeholder="0 by default" />
          </div>
        )}
        <div className="space-y-1.5 md:col-span-2">
          <Label htmlFor="pf-badges">Badges (comma-separated, max 5)</Label>
          <Input id="pf-badges" value={values.badgesText}
            onChange={(e) => set("badgesText")(e.target.value)} placeholder="e.g. Popular, Fresh" />
        </div>
        <div className="space-y-1.5 md:col-span-2">
          <Label htmlFor="pf-images">Image URLs (one per line, max 8)</Label>
          <textarea
            id="pf-images" rows={3} value={values.imagesText}
            onChange={(e) => set("imagesText")(e.target.value)}
            placeholder={"https://…/photo.jpg"}
            className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink focus:outline-2 focus:outline-forest"
          />
        </div>
        <div className="space-y-1.5 md:col-span-2">
          <Label htmlFor="pf-description">Description</Label>
          <textarea
            id="pf-description" rows={4} value={values.description}
            onChange={(e) => set("description")(e.target.value)}
            className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink focus:outline-2 focus:outline-forest"
          />
        </div>
      </div>

      {(localError || submitError) && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-error">
          {localError ?? submitError}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
        {onCancel && (
          <Button variant="outline" onClick={onCancel} disabled={busy}>Cancel</Button>
        )}
        <Button type="submit" variant="primary" disabled={busy} aria-busy={busy}>
          {busy ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
