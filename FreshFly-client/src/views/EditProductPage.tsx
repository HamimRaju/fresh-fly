"use client";

/**
 * Edit Product (Step 03E) — GET/PATCH /api/v1/store-manager/products/:id.
 * Stock is intentionally not edited here (use audited adjustments on the
 * Products page); nutrition facts are preserved untouched (partial PATCH).
 */
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  buildUpdateProductBody, fetchManagerProduct, updateManagerProduct, type ProductDto,
} from "../lib/manager-api";
import { fetchCategories, poishaToTaka, type CategoryDto } from "../lib/catalogue";
import { ApiClientError } from "../lib/api-client";
import { parseCsv, parseLines, ProductForm, type ProductFormValues } from "../components/manager/ProductForm";
import { ManagerPageHeader } from "../components/manager/manager-ui";
import { ErrorState } from "../components/ui/ErrorState";
import { SectionSkeleton } from "../components/ui/Skeletons";
import { uploadManagerProductImage } from "../lib/manager-api";
import { resolveProductImage } from "../lib/product-image-resolution";

function toForm(p: ProductDto): ProductFormValues {
  return {
    name: p.name,
    sku: p.sku ?? "",
    unit: p.unit,
    description: p.description ?? "",
    imagesText: (p.images ?? []).join("\n"),
    priceTaka: String(poishaToTaka(p.pricePoisha)),
    compareAtTaka: p.compareAtPoisha != null ? String(poishaToTaka(p.compareAtPoisha)) : "",
    categoryId: p.categoryId,
    stockQty: "",
    status: (p.status as ProductFormValues["status"]) ?? "draft",
    badgesText: (p.badges ?? []).join(", "),
  };
}

export function EditProductPage({ productId }: { productId: string }) {
  const router = useRouter();
  const [product, setProduct] = useState<ProductDto | null>(null);
  const [categories, setCategories] = useState<CategoryDto[] | null>(null);
  const [values, setValues] = useState<ProductFormValues | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      try {
        const [dto, cats] = await Promise.all([
          fetchManagerProduct(productId, controller.signal),
          fetchCategories(controller.signal),
        ]);
        if (cancelled) return;
        setProduct(dto);
        setCategories(cats);
        setValues(toForm(dto));
        setError(null);
      } catch (err) {
        if (cancelled || (err instanceof ApiClientError && err.code === "ABORTED")) return;
        setError(err instanceof Error ? err.message : "Couldn’t load this product.");
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [productId, retryNonce]);

  async function onSubmit(
    e: FormEvent,
    imageFile: File | null,
    onUploadProgress: (progress: number) => void,
  ) {
    e.preventDefault();
    if (!product || !values) return;
    if (busy || submittingRef.current) return;
    const body = buildUpdateProductBody(product, {
      name: values.name,
      sku: values.sku,
      unit: values.unit,
      description: values.description,
      images: parseLines(values.imagesText),
      priceTaka: Number(values.priceTaka),
      compareAtTaka: values.compareAtTaka.trim() ? Number(values.compareAtTaka) : null,
      categoryId: values.categoryId,
      status: values.status,
      badges: parseCsv(values.badgesText),
    });
    if (!body && !imageFile) {
      setSubmitError("No changes to save.");
      return;
    }
    submittingRef.current = true;
    setBusy(true);
    setSubmitError(null);
    try {
      if (body) {
        const updated = await updateManagerProduct(product.id, body);
        setProduct(updated);
        setValues(toForm(updated));
      }
      if (imageFile) {
        const updated = await uploadManagerProductImage(product.id, imageFile, onUploadProgress);
        setProduct(updated);
        setValues(toForm(updated));
      }
      router.push("/store-manager/products");
      router.refresh();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Couldn’t save this product.");
      submittingRef.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <ManagerPageHeader
        crumbs={[{ label: "Store Manager", href: "/store-manager" }, { label: "Products", href: "/store-manager/products" }, { label: "Edit Product" }]}
        title="Edit Product"
        description={product ? `${product.name} · stock ${product.availableQty} available (adjust stock from the Products page)` : "Edit your store product."}
      />
      {error ? (
        <ErrorState title="Couldn’t load this product" message={error} onRetry={() => setRetryNonce((n) => n + 1)} />
      ) : !product || !values || !categories ? (
        <SectionSkeleton />
      ) : (
        <ProductForm
          values={values}
          onChange={(patch) => setValues((prev) => (prev ? { ...prev, ...patch } : prev))}
          categories={categories}
          showStockQty={false}
          submitLabel="Save Changes"
          busy={busy}
          submitError={submitError}
          onSubmit={onSubmit}
          currentImage={resolveProductImage(product) || undefined}
          onCancel={() => router.push("/store-manager/products")}
        />
      )}
    </div>
  );
}
