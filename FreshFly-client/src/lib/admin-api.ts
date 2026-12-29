/**
 * Admin API types, fetchers, and pure transition helpers (Step 03E).
 *
 * Every function maps to a route verified in `admin.routes.ts` (+ the
 * category/store/product/coupon sub-routers and support tickets):
 *   GET  /admin/dashboard · /admin/users(+/:id) · PATCH /admin/users/:id
 *   GET  /admin/orders(+/:id) · PATCH /admin/orders/:id/status
 *   GET  /admin/payments · GET/DELETE /admin/reviews(/:id)
 *   GET/PATCH /admin/delivery-config · GET /admin/reports/:kind
 *   GET  /admin/audit-logs
 *   GET/POST/PATCH/DELETE /admin/categories · /admin/stores · /admin/coupons
 *   GET/PATCH /admin/products(/:id)     (moderation: status only)
 *   GET  /support/tickets(+/:id/history) · POST replies · PATCH status/assignment · POST claim
 * All are admin-gated server-side (`assertAdminActor` + requireAdmin);
 * the client never sends actor ids, totals, or unaudited fields, and
 * writes go through the strict server validators.
 */

import { api } from "./api-client";
import { apiEndpoints } from "./api-endpoints";
import type { CategoryDto, ProductDto, StoreDto } from "./catalogue";
import type { OrderDto, ServerOrderStatus } from "./orders-api";

export type { CategoryDto, ProductDto, StoreDto };

/** Mirrors the admin user DTO (admin.service userDto) — no credential fields exist here. */
export interface AdminUserDto {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  image: string | null;
  emailVerified: boolean;
  role: string;
  storeId: string | null;
  status: string;
  createdAt: string | null;
  updatedAt: string | null;
}

/** Mirrors `getDashboard` (admin.service). */
export interface AdminDashboardDto {
  users: { total: number; active: number; suspended: number };
  stores: { total: number; pending: number };
  products: { total: number; draft: number };
  categories: { total: number };
  activeCoupons: number;
  orders: { total: number; pendingPayment: number };
  revenuePoisha: number;
  currency: string;
  pendingTasks: {
    storesAwaitingReview: number;
    productsAwaitingModeration: number;
    ordersAwaitingPayment: number;
    paymentsOnRiskHold: number;
  };
}

export interface AdminTestingDataDto {
  batchId: string;
  label: string;
  customers: number;
  addresses: number;
  products: { total: number; byScenario: Record<string, number> };
  orders: { total: number; byStatus: Record<string, number> };
  payments: { total: number; byStatus: Record<string, number> };
  coupons: {
    total: number;
    active: number;
    expired: number;
    usageLimitReached: number;
    minimumOrder: number;
  };
  couponRedemptions: number;
  reviews: number;
  delivery: { supported: boolean; total: number; limitation: string };
  lastSeedExecution: {
    at: string;
    inserted: Record<string, number>;
    skipped: Record<string, number>;
    updated: number;
  } | null;
}

/** Admin order list item = customer OrderDto + userId + itemCount. */
export interface AdminOrderDto extends OrderDto {
  userId: string;
  itemCount: number;
}

/** Mirrors admin `paymentDto`. */
export interface AdminPaymentDto {
  id: string;
  orderId: string;
  publicOrderNo: string;
  userId: string;
  tranId: string;
  amountPoisha: number;
  currency: string;
  status: string;
  riskHold: boolean;
  gatewayStatus: string | null;
  initiatedAt: string | null;
  confirmedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Admin order detail = order + its payment attempts. */
export interface AdminOrderDetailDto extends AdminOrderDto {
  payments: AdminPaymentDto[];
}

/** Sales/revenue report row (daily aggregation). */
export interface SalesReportRow {
  _id: string;
  orderCount: number;
  grossOrderValuePoisha: number;
  recognizedRevenuePoisha: number;
}

/** Categorical report row (orders/users/stores/products by date+state). */
export interface CategoricalReportRow {
  _id: { date: string; state: string | null };
  count: number;
}

export interface SalesReportDto {
  kind: "sales" | "revenue";
  from: string;
  to: string;
  timezone: string;
  rows: SalesReportRow[];
}

/** Mirrors server `DeliverySettings` (delivery-config.service). */
export interface DeliverySettingsDto {
  standardFeePoisha: number | null;
  expressFeePoisha: number | null;
  coverageAreas: string[];
}

/** Mirrors server `CouponDto`. */
export interface CouponDto {
  id: string;
  code: string;
  type: "fixed" | "percent";
  valuePoisha: number | null;
  valuePercent: number | null;
  maxDiscountPoisha: number | null;
  minSubtotalPoisha: number | null;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  usageLimit: number | null;
  perUserLimit: number | null;
  usedCount: number;
  applicableProductIds: string[];
  applicableStoreIds: string[];
  createdAt: string;
  updatedAt: string;
}

/** Support ticket DTO as returned to staff (support.service toTicketDto). */
export interface SupportTicketDto {
  id: string;
  reference: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  orderRef?: string;
  storeId?: string | null;
  assigneeId?: string | null;
  createdAt: string;
  updatedAt: string;
  lastActivityAt: string;
}

/** Support history event as returned to staff (listTicketHistory mapping). */
export interface SupportEventDto {
  id: string;
  type: string;
  actor: string;
  message?: string;
  from?: string;
  to?: string;
  createdAt: string;
}

/** Audit log row (raw lean doc fields used by the settings page). */
export interface AuditLogDto {
  _id?: string;
  actorId?: string;
  action?: string;
  targetType?: string;
  targetId?: string;
  createdAt?: string;
  [key: string]: unknown;
}

/** Canonical order transitions (orders/state-machine ORDER_TRANSITIONS) — UI gating only. */
export const ORDER_TRANSITIONS: Record<ServerOrderStatus, readonly ServerOrderStatus[]> = {
  pending_payment: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["out_for_delivery", "cancelled"],
  out_for_delivery: ["delivered", "cancelled"],
  delivered: [],
  cancelled: [],
};

/** Sum a daily sales report into display totals (aggregation of server rows only). */
export function sumSalesRows(rows: readonly SalesReportRow[]) {
  return rows.reduce(
    (acc, r) => ({
      orderCount: acc.orderCount + r.orderCount,
      grossOrderValuePoisha: acc.grossOrderValuePoisha + r.grossOrderValuePoisha,
      recognizedRevenuePoisha: acc.recognizedRevenuePoisha + r.recognizedRevenuePoisha,
    }),
    { orderCount: 0, grossOrderValuePoisha: 0, recognizedRevenuePoisha: 0 },
  );
}

/** Date-range presets used by analytics (YYYY-MM-DD, inclusive). */
export function presetRange(preset: "7d" | "30d" | "90d"): { from: string; to: string } {
  const to = new Date();
  const days = preset === "7d" ? 6 : preset === "90d" ? 89 : 29;
  const from = new Date(to.getTime() - days * 86_400_000);
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  return { from: fmt(from), to: fmt(to) };
}

/* ------------------------------- fetchers ------------------------------- */

export function fetchAdminDashboard(signal?: AbortSignal): Promise<AdminDashboardDto> {
  return api.get<AdminDashboardDto>(apiEndpoints.admin.dashboard, { signal });
}

export function fetchAdminTestingData(signal?: AbortSignal): Promise<AdminTestingDataDto> {
  return api.get<AdminTestingDataDto>(apiEndpoints.admin.testingData, { signal });
}

export function fetchAdminUsers(
  query: { q?: string; role?: string; status?: string; page?: number; limit?: number } = {},
  signal?: AbortSignal,
) {
  return api.list<AdminUserDto>(apiEndpoints.admin.users, { query, signal });
}

export function fetchAdminUser(id: string, signal?: AbortSignal): Promise<AdminUserDto> {
  return api.get<AdminUserDto>(apiEndpoints.admin.user(id), { signal });
}

export function updateAdminUser(
  id: string,
  body: { role?: string; status?: string },
  signal?: AbortSignal,
): Promise<AdminUserDto> {
  return api.patch<AdminUserDto>(apiEndpoints.admin.user(id), body, { signal });
}

export function fetchAdminOrders(
  query: { q?: string; status?: string; paymentStatus?: string; paymentMethod?: string; from?: string; to?: string; page?: number; limit?: number } = {},
  signal?: AbortSignal,
) {
  return api.list<AdminOrderDto>(apiEndpoints.admin.orders, { query, signal });
}

export function fetchAdminOrder(id: string, signal?: AbortSignal): Promise<AdminOrderDetailDto> {
  return api.get<AdminOrderDetailDto>(apiEndpoints.admin.order(id), { signal });
}

export function setAdminOrderStatus(id: string, status: ServerOrderStatus, signal?: AbortSignal): Promise<OrderDto> {
  return api.patch<OrderDto>(apiEndpoints.admin.orderStatus(id), { status }, { signal });
}

export function fetchAdminPayments(
  query: { q?: string; status?: string; from?: string; to?: string; page?: number; limit?: number } = {},
  signal?: AbortSignal,
) {
  return api.list<AdminPaymentDto>(apiEndpoints.admin.payments, { query, signal });
}

export function fetchAdminReviews(
  query: { page?: number; limit?: number; minRating?: number; maxRating?: number } = {},
  signal?: AbortSignal,
) {
  return api.list<import("./catalogue").ReviewDto & { userId: string }>(apiEndpoints.admin.reviews, { query, signal });
}

export function deleteAdminReview(id: string, signal?: AbortSignal): Promise<{ deleted: boolean }> {
  return api.delete<{ deleted: boolean }>(apiEndpoints.admin.review(id), { signal });
}

export function fetchSalesReport(
  kind: "sales" | "revenue",
  range: { from: string; to: string },
  signal?: AbortSignal,
): Promise<SalesReportDto> {
  return api.get<SalesReportDto>(apiEndpoints.admin.report(kind), { query: range, signal });
}

export function fetchCategoricalReport(
  kind: "orders" | "users" | "stores" | "products",
  range: { from: string; to: string },
  signal?: AbortSignal,
): Promise<{ kind: string; from: string; to: string; timezone: string; rows: CategoricalReportRow[] }> {
  return api.get(apiEndpoints.admin.report(kind), { query: range, signal });
}

export function fetchDeliveryConfig(signal?: AbortSignal): Promise<DeliverySettingsDto> {
  return api.get<DeliverySettingsDto>(apiEndpoints.admin.deliveryConfig, { signal });
}

export function updateDeliveryConfig(
  body: Partial<DeliverySettingsDto>,
  signal?: AbortSignal,
): Promise<DeliverySettingsDto> {
  return api.patch<DeliverySettingsDto>(apiEndpoints.admin.deliveryConfig, body, { signal });
}

export function fetchAuditLogs(
  query: { page?: number; limit?: number } = {},
  signal?: AbortSignal,
) {
  return api.list<AuditLogDto>(apiEndpoints.admin.auditLogs, { query, signal });
}

/* Categories / stores / products (admin sub-routers) */

export function fetchAdminCategories(
  query: { page?: number; limit?: number } = {},
  signal?: AbortSignal,
) {
  return api.list<CategoryDto>(apiEndpoints.admin.categories, { query, signal });
}

export function createAdminCategory(
  body: { name: string; image?: string | null; sortOrder?: number; isActive?: boolean },
  signal?: AbortSignal,
): Promise<CategoryDto> {
  return api.post<CategoryDto>(apiEndpoints.admin.categories, body, { signal });
}

export function updateAdminCategory(
  id: string,
  body: { name?: string; image?: string | null; sortOrder?: number; isActive?: boolean },
  signal?: AbortSignal,
): Promise<CategoryDto> {
  return api.patch<CategoryDto>(apiEndpoints.admin.category(id), body, { signal });
}

export function deleteAdminCategory(id: string, signal?: AbortSignal): Promise<{ deleted: boolean }> {
  return api.delete<{ deleted: boolean }>(apiEndpoints.admin.category(id), { signal });
}

export function fetchAdminStores(
  query: { status?: string; page?: number; limit?: number } = {},
  signal?: AbortSignal,
) {
  return api.list<StoreDto>(apiEndpoints.admin.stores, { query, signal });
}

export function createAdminStore(
  body: {
    name: string; description?: string; logo?: string | null; cover?: string | null;
    address?: { street?: string; area?: string; city?: string; postalCode?: string };
    hours?: string; isOpen?: boolean; geo?: { lat: number; lng: number } | null;
  },
  signal?: AbortSignal,
): Promise<StoreDto> {
  return api.post<StoreDto>(apiEndpoints.admin.stores, body, { signal });
}

export function updateAdminStore(
  id: string,
  body: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<StoreDto> {
  return api.patch<StoreDto>(apiEndpoints.admin.store(id), body, { signal });
}

export function fetchAdminProducts(
  query: { status?: string; storeId?: string; page?: number; limit?: number } = {},
  signal?: AbortSignal,
) {
  return api.list<ProductDto>(apiEndpoints.admin.products, { query, signal });
}

export function setAdminProductStatus(
  id: string,
  status: "active" | "draft" | "archived",
  signal?: AbortSignal,
): Promise<ProductDto> {
  return api.patch<ProductDto>(apiEndpoints.admin.product(id), { status }, { signal });
}

/* Coupons */

export function fetchAdminCoupons(
  query: { page?: number; limit?: number } = {},
  signal?: AbortSignal,
) {
  return api.list<CouponDto>(apiEndpoints.admin.coupons, { query, signal });
}

export function createAdminCoupon(body: Record<string, unknown>, signal?: AbortSignal): Promise<CouponDto> {
  return api.post<CouponDto>(apiEndpoints.admin.coupons, body, { signal });
}

export function updateAdminCoupon(id: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<CouponDto> {
  return api.patch<CouponDto>(apiEndpoints.admin.coupon(id), body, { signal });
}

export function deleteAdminCoupon(id: string, signal?: AbortSignal): Promise<{ deleted: boolean }> {
  return api.delete<{ deleted: boolean }>(apiEndpoints.admin.coupon(id), { signal });
}

/* Support tickets (admin + manager scoped server-side) */

export function fetchSupportTickets(
  query: { status?: string; category?: string; priority?: string; page?: number; limit?: number } = {},
  signal?: AbortSignal,
) {
  return api.list<SupportTicketDto>(apiEndpoints.support.tickets, { query, signal });
}

export function fetchSupportTicketHistory(id: string, signal?: AbortSignal) {
  return api.list<SupportEventDto>(apiEndpoints.support.ticketHistory(id), { query: { page: 1, limit: 50 }, signal });
}

export function replySupportTicket(id: string, message: string, signal?: AbortSignal): Promise<SupportTicketDto> {
  return api.post<SupportTicketDto>(apiEndpoints.support.ticketReplies(id), { message }, { signal });
}

export function setSupportTicketStatus(id: string, status: string, signal?: AbortSignal): Promise<SupportTicketDto> {
  return api.patch<SupportTicketDto>(apiEndpoints.support.ticketStatus(id), { status }, { signal });
}

export function assignSupportTicket(id: string, assigneeId: string | null, signal?: AbortSignal): Promise<SupportTicketDto> {
  return api.patch<SupportTicketDto>(apiEndpoints.support.ticketAssignment(id), { assigneeId }, { signal });
}

export function claimSupportTicket(id: string, signal?: AbortSignal): Promise<SupportTicketDto> {
  return api.post<SupportTicketDto>(apiEndpoints.support.ticketClaim(id), undefined, { signal });
}
