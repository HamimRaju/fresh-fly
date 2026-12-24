# Database Phase Step 03 — Isolated Database Implementation

## Target verification

- Set `MONGODB_DB_NAME=freshfly_test` in the process before loading the existing environment. Preflight confirmed the effective value was exactly `freshfly_test`; the URI was loaded internally and was not printed.
- The URI had no database path. The read-only MongoDB driver client explicitly selected `client.db("freshfly_test")` and verified `db.databaseName` before issuing database commands.
- `ping` succeeded. `listCollections` and `listIndexes` completed against `freshfly_test`.

## Collection inventory

**23 existing collections; none created.** The 18 current Mongoose collections are:

`addresses`, `adminauditlogs`, `ai_daily_usage`, `carts`, `categories`, `couponredemptions`, `coupons`, `counters`, `deliveryconfigs`, `orders`, `payments`, `products`, `reviews`, `stockadjustments`, `stores`, `supporttickets`, `supportticket_events`, `wishlists`.

Better Auth collections present: `account`, `session`, `user`, `verification`. Raw admin coordination collection present: `admin_guard`.

All reported as ordinary collections, not capped; `listCollections` returned no collection options or document validators. Planned-only collections (`contactmessages`, `newslettersubscriptions`, `mealplans`, `shoppinglists`, `notifications`) were absent and were not created. Document counts and document contents were not queried.

## Index comparison

**No indexes created.** All current Mongoose-declared indexes were already present, including unique/partial unique, sparse, and TTL definitions. The inventory also showed each collection’s standard `_id_` index.

| Collection(s) | Existing indexes observed |
|---|---|
| `addresses` | `{userId:1,createdAt:1}`; unique partial `{userId:1}` where `isDefault:true` |
| `adminauditlogs` | `{actorId:1}`, `{createdAt:-1,_id:-1}`, `{targetType:1,targetId:1,createdAt:-1}` |
| `ai_daily_usage` | unique `{userId:1,dayKey:1}`; `createdAt` TTL 7,776,000 seconds |
| `carts`, `wishlists` | unique `{userId:1}` |
| `categories` | unique `{slug:1}`, `{sortOrder:1}`, `{isActive:1}` |
| `couponredemptions` | `{couponId:1}`, `{userId:1}`, `{couponId:1,userId:1}` |
| `coupons` | unique `{code:1}`, `{isActive:1}` |
| `counters`, `deliveryconfigs` | unique `{name:1}`; unique `{key:1}` respectively |
| `orders` | unique `{publicOrderNo:1}`, `{userId:1,idempotencyKey:1}`; `{userId:1}`, `{status:1}`, `{paymentStatus:1}`, `{userId:1,createdAt:-1}`, `{status:1,createdAt:-1}`, `{fulfilmentGroups.storeId:1}`, `{fulfilmentGroups.storeId:1,createdAt:-1}` |
| `payments` | unique `{tranId:1}`; `{orderId:1}`, `{userId:1}`, `{status:1}`, sparse `{valId:1}`, `{orderId:1,createdAt:-1}`, `{status:1,createdAt:-1}` |
| `products` | unique `{slug:1}`; `{categoryId:1}`, `{storeId:1}`, `{status:1}`, `{storeId:1,status:1}`, partial unique `{storeId:1,sku:1}` where `sku` is a string, `{categoryId:1,status:1}`, `{pricePoisha:1}` |
| `reviews` | `{productId:1}`; unique `{userId:1,productId:1}` |
| `stockadjustments` | `{storeId:1}`, `{productId:1}`, `{storeId:1,createdAt:-1}`, `{storeId:1,productId:1,createdAt:-1}` |
| `stores` | unique `{slug:1}`, `{status:1}`, `{managerId:1}` |
| `supporttickets` | unique `{reference:1}`; single-field `{userId:1}`, `{storeId:1}`, `{orderId:1}`, `{category:1}`, `{priority:1}`, `{status:1}`, `{assigneeId:1}`, `{lastActivityAt:1}`; queue compounds `{userId:1,lastActivityAt:-1}`, `{storeId:1,status:1,lastActivityAt:-1}`, `{assigneeId:1,status:1,lastActivityAt:-1}` |
| `supportticket_events` | `{ticketId:1}`, `{type:1}`, `{createdAt:1}`, `{ticketId:1,createdAt:-1,_id:-1}` |
| Better Auth | `user.email` unique; `account.userId`; `session.userId` and unique `session.token`; `verification.identifier` |
| `admin_guard` | `_id_` only, as expected for the raw-driver coordination record |

Several single-field indexes are prefixes of declared compounds (notably products, orders, payments, coupon redemptions, stock adjustments, and support). They match current schema declarations; any removal should be a separately reviewed migration after workload/query-plan review. No index was dropped or changed.

## Readiness and safety

- Read-only inspection succeeded. Write/create privileges were not tested because the live collections and required indexes were already present.
- **Database Step 04 readiness:** structural inventory is complete. Seeding may proceed as a separate step only with its exact-target guard and confirmed write permission on `freshfly_test`; no seed was run here.
- All commands explicitly selected `freshfly_test`. The existing `freshfly` database was not queried or modified. No documents, collections, or indexes were created, changed, or deleted; no migration or `syncIndexes()` ran. No full test suite was run.
