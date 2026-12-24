import { Router } from "express";
import { ApiError } from "../common/api-error.js";
import { sendError } from "../common/envelope.js";
import { usersRouter } from "./users/users.routes.js";
import { adminCategoriesRouter, categoriesRouter } from "./categories/categories.routes.js";
import {
  adminStoresRouter,
  storeManagerStoreRouter,
  storesRouter,
} from "./stores/stores.routes.js";
import {
  adminProductsRouter,
  productsRouter,
  storeManagerProductsRouter,
} from "./products/products.routes.js";
import { deliveryRouter } from "./delivery/delivery.routes.js";
import { cartRouter } from "./cart/cart.routes.js";
import { adminCouponsRouter, couponsRouter } from "./coupons/coupons.routes.js";
import { wishlistRouter } from "./wishlist/wishlist.routes.js";
import { ordersRouter } from "./orders/orders.routes.js";
import { paymentsRouter } from "./payments/payments.routes.js";
import { storeManagerRouter } from "./store-manager/store-manager.routes.js";
import { storeManagerInventoryRouter } from "./inventory/inventory.routes.js";
import { adminRouter } from "./admin/admin.routes.js";
import { aiRouter, supportRouter } from "./support/support.routes.js";

/**
 * `/api/v1` router. Phase 1 mounted `users`; Phase 2 (catalogue) mounts
 * categories, stores, products (+reviews), and delivery coverage — public
 * reads plus admin/manager write surfaces per API_SPECIFICATION.md.
 * Unmatched paths return the standard NOT_FOUND envelope.
 */
export const apiV1Router = Router();

apiV1Router.use("/users", usersRouter);
apiV1Router.use("/admin", adminRouter);
apiV1Router.use("/support", supportRouter);
apiV1Router.use("/ai", aiRouter);

apiV1Router.use("/categories", categoriesRouter);
apiV1Router.use("/admin/categories", adminCategoriesRouter);

apiV1Router.use("/stores", storesRouter);
apiV1Router.use("/store-manager/store", storeManagerStoreRouter);
apiV1Router.use("/admin/stores", adminStoresRouter);

apiV1Router.use("/products", productsRouter);
apiV1Router.use("/store-manager/products", storeManagerProductsRouter);
apiV1Router.use("/admin/products", adminProductsRouter);

apiV1Router.use("/delivery", deliveryRouter);

apiV1Router.use("/cart", cartRouter);
apiV1Router.use("/wishlist", wishlistRouter);
apiV1Router.use("/coupons", couponsRouter);
apiV1Router.use("/admin/coupons", adminCouponsRouter);

apiV1Router.use("/orders", ordersRouter);
apiV1Router.use("/payments", paymentsRouter);

apiV1Router.use("/store-manager/inventory", storeManagerInventoryRouter);
apiV1Router.use("/store-manager", storeManagerRouter);

apiV1Router.use((req, res) => {
  sendError(res, ApiError.notFound(`Route not found: ${req.method} ${req.path}`));
});
