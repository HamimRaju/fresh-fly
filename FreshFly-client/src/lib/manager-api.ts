/**
 * Store-manager API types, fetchers, and pure helpers (Step 03E).
 *
 * Verified routes (all store-manager gated + scoped to the session's
 * assigned store server-side — the client never sends a storeId):
 *   GET  /store-manager/dashboard · /reports · /sales · /transactions
 *   GET  /store-manager/orders(+/:id) · PATCH /store-manager/orders/:id/fulfilment
 *   GET/PUT /store-manager/store
 *   GET/POST/PATCH/DELETE /store-manager/products(+/bulk)
 *   GET  /store-manager/inventory · POST/GET /store-manager/inventory/:productId/adjustments
 * Product create/update schemas are strict (see products.validator):
 * prices are integer poisha, `categoryId` is a 24-hex ObjectId, and
 * `storeId` is never accepted.
 */

import { API_BASE_URL } from "./api-config";
import { ApiClientError, api } from "./api-client";
import { apiEndpoints } from "./api-endpoints";
import type { ProductDto, StoreDto } from "./catalogue";
import type { ServerOrderStatus } from "./orders-api";

export type { ProductDto, StoreDto };

export type ProductStatus = "active" | "draft" | "archived";

/** Mirrors `getStoreDashboard` (store-manager.service). */
export interface StoreDashboardDto {
  storeId: string;
  businessTimezone: string;
  products: {
    total: number; active: number; inactive: number; draft: number;
    archived: number; lowStock: number; lowStockThresholdQty: number;
  };
  ordersByFulfilmentStatus: Partial<Record<ServerOrderStatus, number>>;
  today: {
    date: string;
    timezone: string;
    orderCount: number;
    ordersByFulfilmentStatus: Partial<Record<ServerOrderStatus, number>>;
    grossOrderValuePoisha: number;
    recognizedRevenuePoisha: number;
    currency: string;
  };
}

/** Mirrors `getStoreReport`. Dates in the returned `period` echo the query. */
export interface StoreReportDto {
  storeId: string;
  period: { from: string; to: string; timezone: string };
  orders: {
    total: number;
    byFulfilmentStatus: Partial<Record<ServerOrderStatus, number>>;
    cancelled: number;
    pendingPayment: number;
    refundedOrRefundPending: number;
    failedPaymentAttempts: number;
  };
  sales: { grossOrderValuePoisha: number; recognizedRevenuePoisha: number; currency: string };
  productPerformance: Array<{
    productId: string;
    name: string;
    unitsSold: number;
    grossOrderValuePoisha: number;
    recognizedRevenuePoisha: number;
  }>;
  inventory: {
    totalProducts: number;
    activeProducts: number;
    totalAvailableQty: number;
    lowStockProducts: number;
    lowStockThresholdQty: number;
  };
}

/** Mirrors a store transaction row (`listStoreTransactions` facet projection). */
export interface StoreTransactionDto {
  id: string;
  orderId: string;
  publicOrderNo: string;
  status: string;
  storeAmountPoisha: number;
  currency: string;
  createdAt: string;
  confirmedAt: string | null;
}

/** Mirrors `StoreOrderDto` — scoped to this store's items/fulfilment only. */
export interface StoreOrderDto {
  id: string;
  publicOrderNo: string;
  placedAt: string;
  createdAt: string;
  deliveryMethod: string;
  paymentMethod: string;
  paymentStatus: string;
  fulfilment: {
    storeId: string;
    status: ServerOrderStatus;
    items: Array<{
      productId: string;
      name: string;
      slug: string;
      unit: string;
      image: string | null;
      pricePoisha: number;
      quantity: number;
      lineSubtotalPoisha: number;
    }>;
    grossOrderValuePoisha: number;
  };
  deliveryAddress: {
    name: string;
    phone: string;
    street: string;
    apartment: string | null;
    area: string | null;
    city: string;
    postalCode: string | null;
    notes: string | null;
  };
}

/** Inventory row = product DTO + lowStock flag. */
export interface InventoryItemDto extends ProductDto {
  lowStock: boolean;
}

export interface ProductImageUploadResult extends ProductDto {}

/** Upload through the authenticated API; XHR is used to report actual upload progress. */
export function uploadManagerProductImage(
  productId: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<ProductImageUploadResult> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const url = new URL(apiEndpoints.storeManager.productImages(productId), API_BASE_URL);
    const form = new FormData();
    form.append("image", file);
    xhr.open("POST", url);
    xhr.withCredentials = true;
    xhr.timeout = 120_000;
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress?.(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      }
    };
    xhr.onload = () => {
      let payload: unknown;
      try {
        payload = JSON.parse(xhr.responseText);
      } catch {
        reject(new ApiClientError("UNKNOWN_ERROR", "The server returned an invalid image upload response.", xhr.status));
        return;
      }
      if (
        typeof payload !== "object" ||
        payload === null ||
        !("success" in payload) ||
        payload.success !== true ||
        !("data" in payload)
      ) {
        const error =
          typeof payload === "object" && payload !== null && "error" in payload
            ? payload.error
            : null;
        const message =
          typeof error === "object" && error !== null && "message" in error && typeof error.message === "string"
            ? error.message
            : "Product image upload failed.";
        const code =
          typeof error === "object" && error !== null && "code" in error
            ? error.code
            : "UNKNOWN_ERROR";
        const apiCode =
          code === "UNAUTHENTICATED" || code === "FORBIDDEN" || code === "VALIDATION_ERROR" ||
          code === "RATE_LIMITED" || code === "PAYLOAD_TOO_LARGE" || code === "SERVICE_UNAVAILABLE" ||
          code === "NOT_FOUND" || code === "CONFLICT" || code === "INTERNAL"
            ? code
            : "UNKNOWN_ERROR";
        reject(new ApiClientError(apiCode, message, xhr.status));
        return;
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new ApiClientError("UNKNOWN_ERROR", "Product image upload failed.", xhr.status));
        return;
      }
      onProgress?.(100);
      resolve(payload.data as ProductImageUploadResult);
    };
    xhr.onerror = () => reject(new ApiClientError("NETWORK_ERROR", "Could not reach the server during image upload.", 0));
    xhr.ontimeout = () => reject(new ApiClientError("NETWORK_ERROR", "Image upload timed out. Please retry.", 0));
    xhr.onabort = () => reject(new ApiClientError("ABORTED", "Image upload was cancelled.", 0));
    xhr.send(form);
  });
}

/** Mirrors `StockAdjustmentDto`. */
export interface StockAdjustmentDto {
  id: string;
  storeId: string;
  productId: string;
  actorId: string;
  delta: number;
  previousQty: number;
  newQty: number;
  reason: string;
  createdAt: string;
}

/** Fulfilment transitions the manager endpoint accepts (UI gating; server enforces). */
export const FULFILMENT_TRANSITIONS: Record<ServerOrderStatus, readonly ServerOrderStatus[]> = {
  pending_payment: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["out_for_delivery", "cancelled"],
  out_for_delivery: ["delivered", "cancelled"],
  delivered: [],
  cancelled: [],
};

export function nextFulfilmentStatuses(current: ServerOrderStatus): Array<"processing" | "out_for_delivery" | "delivered"> {
  return FULFILMENT_TRANSITIONS[current].filter(
    (s): s is "processing" | "out_for_delivery" | "delivered" =>
      s === "processing" || s === "out_for_delivery" || s === "delivered",
  );
}

/** Date-range presets for reports/transactions (YYYY-MM-DD inclusive, ≤366 days). */
export function presetRange(preset: "7d" | "30d" | "90d"): { from: string; to: string } {
  const to = new Date();
  const days = preset === "7d" ? 6 : preset === "90d" ? 89 : 29;
  const from = new Date(to.getTime() - days * 86_400_000);
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  return { from: fmt(from), to: fmt(to) };
}

/**
 * Build a strict create-product body from form values (taka inputs converted
 * to integer poisha here — the only place; the server stores poisha).
 * Throws TypeError on a compareAt below price (programmer/validation guard).
 */
export function buildCreateProductBody(form: {
  name: string;
  sku?: string;
  unit: string;
  description?: string;
  images: readonly string[];
  priceTaka: number;
  compareAtTaka?: number | null;
  categoryId: string;
  stockQty?: number;
  status?: ProductStatus;
  badges?: readonly string[];
}) {
  const pricePoisha = Math.round(form.priceTaka * 100);
  const compareAtPoisha =
    form.compareAtTaka != null && form.compareAtTaka > 0 ? Math.round(form.compareAtTaka * 100) : null;
  if (compareAtPoisha != null && compareAtPoisha < pricePoisha) {
    throw new TypeError("compareAtPoisha must be >= pricePoisha.");
  }
  const body: Record<string, unknown> = {
    name: form.name.trim(),
    unit: form.unit.trim(),
    pricePoisha,
    compareAtPoisha,
    categoryId: form.categoryId.trim(),
  };
  const sku = form.sku?.trim();
  if (sku) body.sku = sku.toUpperCase();
  const description = form.description?.trim();
  if (description) body.description = description;
  const images = form.images.map((i) => i.trim()).filter(Boolean);
  if (images.length) body.images = images;
  if (form.stockQty != null) body.stockQty = Math.floor(form.stockQty);
  if (form.status) body.status = form.status;
  const badges = (form.badges ?? []).map((b) => b.trim()).filter(Boolean);
  if (badges.length) body.badges = badges.slice(0, 5);
  return body;
}

/** Build a partial update body with only fields whose values actually changed. */
export function buildUpdateProductBody(
  current: ProductDto,
  form: {
    name: string;
    sku: string;
    unit: string;
    description: string;
    images: readonly string[];
    priceTaka: number;
    compareAtTaka: number | null;
    categoryId: string;
    status: ProductStatus;
    badges: readonly string[];
  },
) {
  const body: Record<string, unknown> = {};
  if (form.name.trim() !== current.name) body.name = form.name.trim();
  if (form.sku.trim() !== (current.sku ?? "")) body.sku = form.sku.trim() || null;
  if (form.unit.trim() !== current.unit) body.unit = form.unit.trim();
  if (form.description.trim() !== (current.description ?? "")) body.description = form.description.trim();
  const images = form.images.map((i) => i.trim()).filter(Boolean);
  if (JSON.stringify(images) !== JSON.stringify(current.images ?? [])) body.images = images;
  const pricePoisha = Math.round(form.priceTaka * 100);
  if (pricePoisha !== current.pricePoisha) body.pricePoisha = pricePoisha;
  const compareAtPoisha = form.compareAtTaka != null && form.compareAtTaka > 0 ? Math.round(form.compareAtTaka * 100) : null;
  if (compareAtPoisha !== (current.compareAtPoisha ?? null)) body.compareAtPoisha = compareAtPoisha;
  if (form.categoryId !== current.categoryId) body.categoryId = form.categoryId;
  if (form.status !== current.status) body.status = form.status;
  const badges = form.badges.map((b) => b.trim()).filter(Boolean).slice(0, 5);
  if (JSON.stringify(badges) !== JSON.stringify(current.badges ?? [])) body.badges = badges;
  return Object.keys(body).length ? body : null;
}

/* ------------------------------- fetchers ------------------------------- */

export function fetchStoreDashboard(signal?: AbortSignal): Promise<StoreDashboardDto> {
  return api.get<StoreDashboardDto>(apiEndpoints.storeManager.dashboard, { signal });
}

export function fetchStoreReport(
  range: { from: string; to: string },
  signal?: AbortSignal,
): Promise<StoreReportDto> {
  return api.get<StoreReportDto>(apiEndpoints.storeManager.reports, { query: range, signal });
}

export function fetchStoreTransactions(
  query: { from: string; to: string; page?: number; limit?: number },
  signal?: AbortSignal,
) {
  return api.list<StoreTransactionDto>(apiEndpoints.storeManager.transactions, { query, signal });
}

export function fetchStoreOrders(
  query: { q?: string; status?: string; page?: number; limit?: number } = {},
  signal?: AbortSignal,
) {
  return api.list<StoreOrderDto>(apiEndpoints.storeManager.orders, { query, signal });
}

export function fetchStoreOrder(id: string, signal?: AbortSignal): Promise<StoreOrderDto> {
  return api.get<StoreOrderDto>(apiEndpoints.storeManager.orderDetail(id), { signal });
}

export function setFulfilmentStatus(
  id: string,
  status: "processing" | "out_for_delivery" | "delivered",
  signal?: AbortSignal,
): Promise<StoreOrderDto> {
  return api.patch<StoreOrderDto>(apiEndpoints.storeManager.orderFulfilment(id), { status }, { signal });
}

export function fetchOwnStore(signal?: AbortSignal): Promise<StoreDto> {
  return api.get<StoreDto>(apiEndpoints.storeManager.store, { signal });
}

export function updateOwnStore(body: Record<string, unknown>, signal?: AbortSignal): Promise<StoreDto> {
  return api.put<StoreDto>(apiEndpoints.storeManager.store, body, { signal });
}

export function fetchManagerProducts(
  query: { q?: string; category?: string; status?: string; page?: number; limit?: number } = {},
  signal?: AbortSignal,
) {
  return api.list<ProductDto>(apiEndpoints.storeManager.products, { query, signal });
}

export function fetchManagerProduct(id: string, signal?: AbortSignal): Promise<ProductDto> {
  return api.get<ProductDto>(apiEndpoints.storeManager.product(id), { signal });
}

export function createManagerProduct(
  body: ReturnType<typeof buildCreateProductBody>,
  signal?: AbortSignal,
): Promise<ProductDto> {
  return api.post<ProductDto>(apiEndpoints.storeManager.products, body, { signal });
}

export function updateManagerProduct(
  id: string,
  body: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<ProductDto> {
  return api.patch<ProductDto>(apiEndpoints.storeManager.product(id), body, { signal });
}

export function archiveManagerProduct(id: string, signal?: AbortSignal): Promise<ProductDto> {
  return api.delete<ProductDto>(apiEndpoints.storeManager.product(id), { signal });
}

export function bulkUpdateManagerProducts(
  items: Array<{ id: string; pricePoisha?: number; status?: ProductStatus }>,
  signal?: AbortSignal,
): Promise<ProductDto[]> {
  return api.patch<ProductDto[]>(apiEndpoints.storeManager.productsBulk, { items }, { signal });
}

export function fetchInventory(
  query: { q?: string; category?: string; status?: string; lowStock?: string; page?: number; limit?: number } = {},
  signal?: AbortSignal,
) {
  return api.list<InventoryItemDto>(apiEndpoints.storeManager.inventory, { query, signal });
}

export function adjustStock(
  productId: string,
  body: { delta: number; reason: string },
  signal?: AbortSignal,
): Promise<{ product: ProductDto; adjustment: StockAdjustmentDto }> {
  return api.post(apiEndpoints.storeManager.inventoryAdjustments(productId), body, { signal });
}

export function fetchStockAdjustments(productId: string, signal?: AbortSignal) {
  return api.list<StockAdjustmentDto>(apiEndpoints.storeManager.inventoryAdjustments(productId), {
    query: { page: 1, limit: 20 },
    signal,
  });
}
