# Fresh Fly — Post-Database Step 03E Report
## Admin and Store Manager API Integration

- **Date:** 2026-12-24
- **Scope:** Replace supported Admin and Store Manager demo data/actions with the existing REST API, using the centralized client and endpoint map. No customer-facing feature was intentionally changed in this step.
- **Backend:** Endpoint contracts were checked against the current server routes, validators, and services. No backend files were changed as part of this client integration.
- **Validation:** Focused checks only; the full test suite and live browser-to-backend smoke tests were not run.

---

## 1. Integrated Admin screens

| Screen / feature | API |
|---|---|
| Overview | `GET /api/v1/admin/dashboard` |
| Analytics | `GET /api/v1/admin/reports/sales?from&to` |
| Users and Store Managers | `GET /api/v1/admin/users`; `PATCH /api/v1/admin/users/:id` for supported role/status changes |
| Stores | `GET/POST /api/v1/admin/stores`; `PATCH /api/v1/admin/stores/:id` for validated moderation and manager assignment |
| Products and Categories | `GET/PATCH /api/v1/admin/products`; `GET/POST/PATCH/DELETE /api/v1/admin/categories` |
| Orders | `GET /api/v1/admin/orders`, `GET /api/v1/admin/orders/:id`, and `PATCH /api/v1/admin/orders/:id/status` |
| Transactions | Read-only `GET /api/v1/admin/payments` |
| Help & Support | `GET /api/v1/support/tickets`, history lookup, replies, status changes, priority updates, and assignment |
| Settings | `GET/PATCH /api/v1/admin/delivery-config`, `GET /api/v1/admin/audit-logs`, and own-profile/password APIs under `/api/v1/users/me` |

The Store Manager assignment selector now lists only managers assigned to the ticket’s store, matching the server-side assignment rule. User lists, reports, payment attempts, and audit data are displayed from server responses; no client-calculated totals or user credentials are introduced.

## 2. Integrated Store Manager screens

| Screen / feature | API |
|---|---|
| Overview | `GET /api/v1/store-manager/dashboard` |
| My Store | `GET/PUT /api/v1/store-manager/store` |
| Products | `GET/POST /api/v1/store-manager/products`, `GET/PATCH/DELETE /api/v1/store-manager/products/:id`, and `PATCH /api/v1/store-manager/products/bulk` |
| Categories for product forms | Public `GET /api/v1/categories` |
| Inventory | `GET /api/v1/store-manager/inventory`; stock adjustments and audit history under `/api/v1/store-manager/inventory/:productId/adjustments` |
| Orders | `GET /api/v1/store-manager/orders`, `GET /api/v1/store-manager/orders/:id`, and `PATCH /api/v1/store-manager/orders/:id/fulfilment` |
| Sales & Transactions | `GET /api/v1/store-manager/reports?from&to` and `GET /api/v1/store-manager/transactions?from&to&page&limit` |
| Help & Support | Store-scoped ticket listing/history, replies, status changes, and claiming under `/api/v1/support/tickets` |
| Account Settings | Own profile/password APIs under `/api/v1/users/me` |

Product prices are converted from integer poisha only for display and form entry. Editing a product does not submit stock; all stock changes use the audited adjustment API. The manager shell reads the store name from the manager’s own-store endpoint. The edit-product route now resolves its dynamic `id` from Next.js’s promised page params and fetches the actual product rather than using mock static params.

## 3. Authorization and server authority

- The API client uses the centralized `apiEndpoints` map and standard response-envelope handling.
- The client does not send an Admin actor ID or a Store Manager `storeId`. Admin authorization is enforced by the Admin routes; manager routes require the manager role and derive the assigned store from the authenticated user.
- Manager product, inventory, order, report, transaction, store, and ticket data are scoped server-side. Foreign-store resources are not trusted or filtered solely by the UI.
- Client-side shell guards are for user experience only; server authorization remains the security boundary.
- Fulfilment and support-ticket controls mirror valid server transitions for usability. The server still validates every write.

## 4. Unsupported or intentionally excluded behavior

- **Refund initiation:** Admin payments are read-only; there is no refund endpoint in the current API contract. The mock refund action was removed rather than simulated.
- **Manager ticket creation:** Ticket creation is customer-only server-side. Managers can work with store-scoped tickets but are not shown a form that the server would reject.
- **Manager ticket claim/status:** Claim is offered only for an unassigned, non-closed ticket. Manager status choices expose permitted transitions and do not offer closing tickets.
- **Alerts/preferences:** No Admin/Manager alert feed or notification-preference endpoint exists, so demo alerts and local-only preference toggles were removed.
- **Coupons screen:** Coupon-management endpoints exist, but coupon CRUD was not added as a new Admin screen because it is not among the current approved screens. The existing Admin overview may display the server’s active-coupon count.
- **Other absent capabilities:** No application/approval workflow for prospective Store Managers, no refund flow, and no fabricated transaction or inventory history was added.

## 5. Focused validation

| Check | Result |
|---|---|
| Client `npm run typecheck` | **Passed** |
| Client targeted Oxlint over Admin/Manager views, shells, API modules, and routes | **Passed**, no findings |
| Client focused Vitest (`api-client`, `catalogue`, `profile-api`, `orders-api`) | **34/34 passed** |
| Client `npm run build` | **Passed**; Next.js generated 43 routes, including dynamic order and product-edit routes |
| Server `npm run typecheck` | **Passed** |
| Server focused unit tests (`admin`, `store-manager`, `support-ai`) | **22/22 passed** |
| Full test suite / live API smoke test | **Not run** |

Vitest emitted a non-blocking warning about the existing CommonJS loading mode in `vitest.config.ts`; all selected tests passed. No live end-to-end session/API run was performed, so deployed CORS, credentials, and runtime data remain to be smoke-tested in an authorized environment.

---

**Step 03E status: complete for the approved Admin and Store Manager screens.** Supported data and actions now use the server APIs, unsupported mock operations have been removed, and focused validation passed. No known implementation blocker remains; live environment verification is still outstanding.
