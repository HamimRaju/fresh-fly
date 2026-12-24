# Project Overview — Fresh Fly

## Business overview
Fresh Fly is a modern multi-vendor grocery marketplace and delivery platform. Independent grocery stores list products; customers discover, order, pay, and track delivery in one place.

## Objectives
- Give customers fast search/filter/pagination over real store catalogues.
- Give store managers inventory/order control scoped to *their* store(s) only.
- Give admins platform-wide control (users, stores, categories, products, orders).
- Reliable payments (SSLCommerz) and an AI grocery assistant (Gemini) grounded in the live catalogue.

## Target users & roles
| Role | Responsibilities |
|---|---|
| Customer | Register/login, browse stores/products, search/filter, cart, checkout, pay, track orders, ask AI assistant. |
| Store Manager | Manage assigned store(s), their products/categories-as-assigned, stock, and orders for their store only. |
| Admin | Manage users & roles, all stores/products/categories, all orders/payments, platform analytics. |

## Complete system workflow
1. Visitor browses stores/products (search/filter/pagination) → registers/logs in.
2. Customer adds items (per store) to cart, reviews, places order.
3. Server validates stock/prices, creates order (pending payment), initiates SSLCommerz.
4. Payment callback/IPN verified server-side → order/payment statuses synchronised; failure/cancel handled without marking paid.
5. Store Manager processes orders for their store; Admin oversees all.
6. Customer tracks delivery status; dashboards summarise via MongoDB aggregation.
7. AI assistant answers grocery questions / recommends products using catalogue context via backend proxy.

## Core modules
Auth & RBAC · Users · Stores · Categories · Products & Inventory · Search/Filter/Pagination · Cart · Orders & Tracking · Payments · Admin · Store Manager · Dashboard analytics · AI Assistant.

## Major functional requirements
See REQUIREMENTS.md (mandatory vs optional). Implementation is phased — see IMPLEMENTATION_ROADMAP.md. MERN + Better Auth scaffolds exist (2026-12-20, Prompt 02); none of the functional modules above are implemented yet.
