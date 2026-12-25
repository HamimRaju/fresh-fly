"use client";

/** Add Product (Step 03E) — POST /api/v1/store-manager/products (strict schema, poisha). */
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createManagerProduct, buildCreateProductBody, uploadManagerProductImage } from "../lib/manager-api";
import { fetchCategories, type CategoryDto } from "../lib/catalogue";
import { ApiClientError } from "../lib/api-client";
import { EMPTY_PRODUCT_FORM, parseCsv, parseLines, ProductForm, type ProductFormValues } from "../components/manager/ProductForm";
import { ManagerPageHeader } from "../components/manager/manager-ui";
import { ErrorState } from "../components/ui/ErrorState";
import { SectionSkeleton } from "../components/ui/Skeletons";

export function AddProductPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<CategoryDto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [values, setValues] = useState<ProductFormValues>(EMPTY_PRODUCT_FORM);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdProductId, setCreatedProductId] = useState<string | null>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    fetchCategories(controller.signal)
      .then(setCategories)
      .catch((err) => {
        if (err instanceof ApiClientError && err.code === "ABORTED") return;
        setCategories([]);
        setError(err instanceof Error ? err.message : "Couldn’t load categories.");
      });
    return () => controller.abort();
  }, []);

  async function onSubmit(
    e: FormEvent,
    imageFile: File | null,
    onUploadProgress: (progress: number) => void,
  ) {
    e.preventDefault();
    if (busy || submittingRef.current) return;
    submittingRef.current = true;
    setBusy(true);
    setSubmitError(null);
    let targetProductId = createdProductId;
    try {
      if (!targetProductId) {
        const body = buildCreateProductBody({
          name: values.name,
          sku: values.sku,
          unit: values.unit,
          description: values.description,
          images: parseLines(values.imagesText),
          priceTaka: Number(values.priceTaka),
          compareAtTaka: values.compareAtTaka.trim() ? Number(values.compareAtTaka) : null,
          categoryId: values.categoryId,
          stockQty: values.stockQty.trim() ? Number(values.stockQty) : undefined,
          status: values.status,
          badges: parseCsv(values.badgesText),
        });
        const created = await createManagerProduct(body);
        targetProductId = created.id;
        if (imageFile) setCreatedProductId(created.id);
      }
      if (createdProductId && !imageFile) {
        throw new Error("Choose a product image to retry the upload.");
      }
      if (imageFile && targetProductId) {
        await uploadManagerProductImage(targetProductId, imageFile, onUploadProgress);
      }
      router.push("/store-manager/products");
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Couldn’t create this product.";
      setSubmitError(
        targetProductId && imageFile
          ? `Product details are saved, but the image could not be uploaded. Retry before leaving. ${message}`
          : message,
      );
      submittingRef.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <ManagerPageHeader
        crumbs={[{ label: "Store Manager", href: "/store-manager" }, { label: "Products", href: "/store-manager/products" }, { label: "Add Product" }]}
        title="Add New Product"
        description="Created in your assigned store only. Prices are stored as integer poisha."
      />
      {error ? (
        <ErrorState title="Couldn’t load categories" message={error} onRetry={() => window.location.reload()} />
      ) : categories == null ? (
        <SectionSkeleton />
      ) : (
        <ProductForm
          values={values}
          onChange={(patch) => setValues((prev) => ({ ...prev, ...patch }))}
          categories={categories}
          showStockQty
          submitLabel={createdProductId ? "Retry Image Upload" : "Create Product"}
          busy={busy}
          submitError={submitError}
          onSubmit={onSubmit}
          fieldsLocked={Boolean(createdProductId)}
          onCancel={() => router.push("/store-manager/products")}
        />
      )}
    </div>
  );
}
