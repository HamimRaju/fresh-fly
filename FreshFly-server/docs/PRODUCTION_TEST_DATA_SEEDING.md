# Production Test-Data Seeding

## Purpose and scope

The operator CLI can create one stable, clearly marked Fresh Fly test batch for
reviewing marketplace flows in production without replacing or editing existing
records. The batch ID is `freshfly-production-test-v1`.

The default command is a read-only dry-run. No production apply has been run as
part of this implementation. Do not apply the batch until the operator has
reviewed the dry-run output and separately approved production insertion.

Supported fixture counts:

| Record type | Target |
| --- | ---: |
| Test customers | 12 |
| Address book entries | 12 |
| Isolated inventory products | 4 |
| Orders | 28 |
| Payment attempts | 6 |
| Coupons | 5 |
| Coupon redemptions | 1 |
| Reviews | 8 |
| Delivery/tracking records | 0 |

The order records cover the current order statuses. Payment attempts are
`initiated`, `failed`, or `cancelled`; every order/payment is unpaid. Fixtures
use integer poisha amounts and deterministic IDs, reserved `example.invalid`
emails, and transaction placeholders that are not valid provider transactions.
They do not contain usable passwords, initiate SSLCommerz, set a payment to
paid, fabricate provider verification, or create a live/sandbox checkout.

## Isolation and preservation guarantees

- Every supported synthetic record has `isTestData: true` and
  `seedBatchId: freshfly-production-test-v1`. Missing markers are treated as
  genuine data.
- Catalogue, customer, manager, order, payment, coupon, review, AI, support,
  dashboard, report, and revenue paths exclude records where
  `isTestData === true`.
- Better Auth does not accept or return the classification fields. Synthetic
  users are also omitted from ordinary admin user lists.
- `GET /api/v1/admin/testing-data` returns aggregate counts/status buckets for
  only this known batch. It is protected by the existing admin-only router and
  deliberately returns no names, emails, addresses, comments, transaction IDs,
  or record IDs. The client view is read-only and clearly labels synthetic
  data.
- Inventory fixtures are separate product documents assigned to an existing
  store/category. The seeder does not update genuine product quantities,
  create stock-adjustment history, or change store/category configuration.
- Inserts are append-only and run in a MongoDB transaction. Existing
  deterministic IDs are skipped only when both classification markers match.
  Any occupied ID with absent/different markers or a conflicting natural key
  fails closed. The seeder never deletes or updates records.
- A repeated apply plans only missing records. The seed-run collection records
  each successful apply attempt; it is metadata, not a deletion/reset command.
- SSLCommerz callbacks cannot find the test-only transaction placeholders.

## Run modes and safeguards

The command is:

```sh
npm run seed:production-test-data
```

With no options (or `--dry-run`) it connects to the configured MongoDB target
and performs reads only: it resolves an active genuine product with a verified
store and active category, checks deterministic IDs/natural-key collisions, and prints planned
insert/skip counts. The CLI disables Mongoose auto-indexing for both run modes,
so planning does not create indexes or write a seed-run record.

Before any apply, confirm that the configured database and URI point to the
intended environment. Apply is restricted to `NODE_ENV=development` or `test`
with an explicitly named FreshFly non-production database, or to the exact
production database `freshfly` on a MongoDB Atlas `*.mongodb.net` host.
Every apply additionally requires an exact target confirmation. Production
apply requires all of:

1. `NODE_ENV=production`
2. `MONGODB_DB_NAME=freshfly`
3. `--apply`
4. `--confirm-production-test-data`
5. `--confirm-target=freshfly@<exact-host-from-MONGODB_URI>`

Example shape only—replace the host with the exact URI host, and do not include
credentials:

```sh
NODE_ENV=production MONGODB_DB_NAME=freshfly \
  npm run seed:production-test-data -- \
  --apply \
  --confirm-production-test-data \
  --confirm-target='freshfly@cluster.example.mongodb.net'
```

`--confirm-target` must match `<database>@<URI authority>` exactly (lowercased);
if the URI includes a port, include it. Credentials are never printed. Unknown
flags, duplicate flags, conflicting apply/dry-run flags, unsupported
environments, unrecognized hosts/databases, or mismatched confirmations are
refused before connecting.

The example is intentionally not an instruction to run it. Before production
apply, review the dry-run plan, verify a current backup/restore point and
operator authorization, and obtain explicit approval. This implementation
stops before production insertion.

## Current architecture limitations

- There is no persisted delivery/rider/tracking model or service, so delivery
  records are not seeded. Existing order fulfilment status is not a delivery
  event history.
- There is no persisted order status-history model. Status snapshots are
  represented on the order itself; this seeder does not introduce a parallel
  history format.
- Inventory scenarios are represented by four isolated product stock values.
  They do not generate inventory adjustment audit rows.

See `PRODUCTION_TEST_DATA_SEEDING_REPORT.md` for implementation and verification
results.
