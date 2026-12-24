# Requirements — Fresh Fly

**Mandatory** = required by assignment spec. **Optional/bonus** = only if time/scope allows. Brand is Fresh Fly (assignment may say GreenBasket).

## Functional requirements (mandatory)
- Browse stores & products; product detail; category browsing.
- Advanced product search & filtering (text, category, store, price range, availability — exact filters per assignment text, TBD from source doc).
- Product pagination on listings/search.
- Cart add/update/remove with correct totals computed server-side at checkout.
- Order placement, order history/detail, delivery-status tracking.
- Store Manager: CRUD own products, manage stock, view/update own store orders.
- Admin: manage users/roles, stores, categories, products, orders; platform dashboard.
- MongoDB aggregation analytics (e.g. revenue/orders/products per store, admin totals).
- SSLCommerz payment initiation + server-side validation + callbacks/IPN.
- Gemini AI Grocery Assistant (grocery Q&A, recommendations, alternatives, meal/weekly lists).

## Non-functional (mandatory)
- Responsive UI (mobile→desktop). Consistent Fresh Fly visual identity (Steps 1–20 designs).
- Secure authn/z, server-side validation, ownership enforcement, no secrets in client/logs.
- Consistent API responses/errors; loading/error/empty states in UI.
- Deployable: frontend Vercel (`FreshFly-client` root), backend host TBD, MongoDB Atlas, single GitHub repo.

## Authentication requirements (mandatory)
Registration, login, logout/session, role-based protected routes (Customer/Store Manager/Admin), backend authorization on every protected endpoint, Store Manager ownership restriction. Detail: AUTHENTICATION.md.

## Customer / Store Manager / Admin requirements (mandatory)
Per role table in PROJECT_OVERVIEW.md. Store Manager Dashboard UI is **Step 21+ — not designed yet, not current scope**; backend store-manager APIs are Phase 3.

## Payment requirements (mandatory)
SSLCommerz: initiate, validate server-side, success/fail/cancel callbacks, IPN, stored transaction id, status sync, duplicate-callback protection, sandbox→production. Detail: PAYMENT_INTEGRATION.md.

## AI requirements (mandatory)
Gemini via backend-only key: grocery Q&A, product recommendations, alternatives, weekly lists, meal-based suggestions, catalogue context, loading/error handling, quota management. Detail: AI_ASSISTANT.md.

## Challenge requirements (mandatory)
Assignment "challenge" items (advanced search/filtering, aggregation dashboards, pagination, AI assistant, payments) are treated as mandatory above unless the source assignment doc — not yet in repo — says otherwise. **Unresolved:** supply the assignment doc to confirm/mark any challenge-vs-core distinction.

## Optional bonus features
Anything not listed mandatory above (e.g. reviews, coupons, address book, notifications, multi-language) is **optional** until confirmed from the assignment doc. Do not build speculatively.
