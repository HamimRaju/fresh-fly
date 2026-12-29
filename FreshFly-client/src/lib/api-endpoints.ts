/**
 * Aligned endpoint paths for the FreshFly REST API.
 *
 * Every path below mirrors a real route in FreshFly-server
 * (`src/app.ts` mount `/api/v1` + `src/modules/router.ts` + module routers).
 * Nothing here is invented; paths that do not exist server-side (a contact
 * endpoint, `/admin/customers`, `/admin/transactions`, ...) are deliberately
 * absent. Steps wiring a domain must use these helpers instead of inline
 * strings so the `/api/v1` prefix stays correct in one place.
 *
 * Deliberately excluded: `POST /api/v1/payments/return` and
 * `POST /api/v1/payments/ipn` — those are SSLCommerz gateway callbacks
 * (browser redirect / server-to-server), never called via this client.
 * Better Auth endpoints (`/api/auth/*`) are also excluded — they are owned
 * by `auth-client.ts`.
 *
 * Foundation only (Step 02): no page consumes these paths yet.
 */

const v1 = "/api/v1";

const seg = (value: string): string => encodeURIComponent(value);

export const apiEndpoints = {
  /** `GET /health` in server app.ts (liveness, outside /api/v1). */
  health: "/health",

  users: {
    me: `${v1}/users/me`,
    mePassword: `${v1}/users/me/password`,
    meOverview: `${v1}/users/me/overview`,
    addresses: `${v1}/users/me/addresses`,
    address: (id: string) => `${v1}/users/me/addresses/${seg(id)}`,
    addressDefault: (id: string) => `${v1}/users/me/addresses/${seg(id)}/default`,
  },

  categories: {
    list: `${v1}/categories`,
  },

  stores: {
    list: `${v1}/stores`,
  },

  products: {
    list: `${v1}/products`,
    detail: (idOrSlug: string) => `${v1}/products/${seg(idOrSlug)}`,
    reviews: (id: string) => `${v1}/products/${seg(id)}/reviews`,
  },

  delivery: {
    coverage: `${v1}/delivery/coverage`,
  },

  cart: {
    root: `${v1}/cart`,
    items: `${v1}/cart/items`,
    item: (productId: string) => `${v1}/cart/items/${seg(productId)}`,
    coupon: `${v1}/cart/coupon`,
    merge: `${v1}/cart/merge`,
  },

  wishlist: {
    root: `${v1}/wishlist`,
    item: (productId: string) => `${v1}/wishlist/${seg(productId)}`,
  },

  coupons: {
    validate: `${v1}/coupons/validate`,
  },

  orders: {
    root: `${v1}/orders`,
    detail: (id: string) => `${v1}/orders/${seg(id)}`,
    cancel: (id: string) => `${v1}/orders/${seg(id)}/cancel`,
    reorder: (id: string) => `${v1}/orders/${seg(id)}/reorder`,
  },

  payments: {
    initiate: `${v1}/payments/initiate`,
    retry: (orderId: string) => `${v1}/payments/retry/${seg(orderId)}`,
    order: (orderId: string) => `${v1}/payments/orders/${seg(orderId)}`,
    status: (orderId: string) => `${v1}/payments/orders/${seg(orderId)}/status`,
  },

  storeManager: {
    dashboard: `${v1}/store-manager/dashboard`,
    reports: `${v1}/store-manager/reports`,
    sales: `${v1}/store-manager/sales`,
    transactions: `${v1}/store-manager/transactions`,
    orders: `${v1}/store-manager/orders`,
    orderDetail: (id: string) => `${v1}/store-manager/orders/${seg(id)}`,
    orderFulfilment: (id: string) => `${v1}/store-manager/orders/${seg(id)}/fulfilment`,
    store: `${v1}/store-manager/store`,
    products: `${v1}/store-manager/products`,
    product: (id: string) => `${v1}/store-manager/products/${seg(id)}`,
    productsBulk: `${v1}/store-manager/products/bulk`,
    inventory: `${v1}/store-manager/inventory`,
    inventoryAdjustments: (productId: string) =>
      `${v1}/store-manager/inventory/${seg(productId)}/adjustments`,
  },

  admin: {
    dashboard: `${v1}/admin/dashboard`,
    testingData: `${v1}/admin/testing-data`,
    users: `${v1}/admin/users`,
    user: (id: string) => `${v1}/admin/users/${seg(id)}`,
    orders: `${v1}/admin/orders`,
    order: (id: string) => `${v1}/admin/orders/${seg(id)}`,
    orderStatus: (id: string) => `${v1}/admin/orders/${seg(id)}/status`,
    payments: `${v1}/admin/payments`,
    reviews: `${v1}/admin/reviews`,
    review: (id: string) => `${v1}/admin/reviews/${seg(id)}`,
    deliveryConfig: `${v1}/admin/delivery-config`,
    report: (kind: string) => `${v1}/admin/reports/${seg(kind)}`,
    auditLogs: `${v1}/admin/audit-logs`,
    categories: `${v1}/admin/categories`,
    category: (id: string) => `${v1}/admin/categories/${seg(id)}`,
    stores: `${v1}/admin/stores`,
    store: (id: string) => `${v1}/admin/stores/${seg(id)}`,
    products: `${v1}/admin/products`,
    product: (id: string) => `${v1}/admin/products/${seg(id)}`,
    coupons: `${v1}/admin/coupons`,
    coupon: (id: string) => `${v1}/admin/coupons/${seg(id)}`,
  },

  support: {
    tickets: `${v1}/support/tickets`,
    ticket: (id: string) => `${v1}/support/tickets/${seg(id)}`,
    ticketHistory: (id: string) => `${v1}/support/tickets/${seg(id)}/history`,
    ticketReplies: (id: string) => `${v1}/support/tickets/${seg(id)}/replies`,
    ticketStatus: (id: string) => `${v1}/support/tickets/${seg(id)}/status`,
    ticketAssignment: (id: string) => `${v1}/support/tickets/${seg(id)}/assignment`,
    ticketClaim: (id: string) => `${v1}/support/tickets/${seg(id)}/claim`,
  },

  ai: {
    ask: `${v1}/ai/ask`,
  },
} as const;
