/**
 * Catalogue seed/migration script (Phase 2).
 *
 * Dry-run (default): npx tsx src/scripts/seed-catalogue.ts <seed-file.json>
 * Apply: npx tsx src/scripts/seed-catalogue.ts <seed-file.json> --apply \
 *   --confirm-target=freshfly_dev@<mongodb-host>
 * Production requires the additional explicit --allow-production flag and
 * exact `freshfly@<mongodb-host>` confirmation. Never run without approval.
 *
 * Apply requires explicit target confirmation. Production additionally
 * requires --allow-production, NODE_ENV=production, database `freshfly`, and
 * an Atlas host. Inserts are idempotent and existing documents are never
 * overwritten. Unspecified stores default to `pending`; unspecified products
 * default to `draft`.
 */
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import { productSlugBase, slugify, uniqueSlug } from "../common/slug.js";
import { closeDatabase } from "../config/db.js";
import { env } from "../config/env.js";
import { getCategoryModel } from "../modules/categories/categories.model.js";
import { getStoreModel } from "../modules/stores/stores.model.js";
import { getProductModel } from "../modules/products/products.model.js";
import { assertSafeSeedTarget } from "./seed-safety.js";

export const seedFileSchema = z.object({
  categories: z.array(
    z.object({
      name: z.string().trim().min(1).max(100),
      image: z.string().trim().url().max(2048).nullable().optional(),
      sortOrder: z.number().int().min(0).max(10_000).optional(),
    }).strict(),
  ).optional(),
  stores: z.array(
    z.object({
      name: z.string().trim().min(1).max(150),
      description: z.string().trim().max(2000).optional(),
      area: z.string().trim().max(100).optional(),
      city: z.string().trim().max(100).optional(),
      status: z.enum(["pending", "verified"]).optional(),
    }).strict(),
  ).optional(),
  products: z.array(
    z.object({
      name: z.string().trim().min(1).max(200),
      sku: z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/).optional(),
      unit: z.string().trim().min(1).max(50),
      description: z.string().trim().max(5000).optional(),
      images: z.array(z.string().trim().max(2048).url()).max(8).optional(),
      pricePoisha: z.number().int().min(1).max(100_000_000),
      compareAtPoisha: z.number().int().min(0).max(100_000_000).optional(),
      category: z.string().trim().min(1).max(100),
      store: z.string().trim().min(1).max(100),
      stockQty: z.number().int().min(0).max(1_000_000).optional(),
      status: z.enum(["active", "draft", "archived"]).optional(),
      badges: z.array(z.string().trim().min(1).max(30)).max(5).optional(),
    })
      .strict()
      .refine(
        (product) =>
          product.compareAtPoisha === undefined ||
          product.compareAtPoisha >= product.pricePoisha,
        { message: "compareAtPoisha must be >= pricePoisha" },
      )
      .refine(
        (product) =>
          (product.compareAtPoisha ?? 0) > product.pricePoisha
            ? product.badges?.includes("sale") === true
            : product.badges?.includes("sale") !== true,
        { message: "sale badge must match a valid compareAtPoisha discount" },
      )
      .refine(
        (product) =>
          product.status !== "active" || (product.stockQty ?? 0) > 0,
        { message: "active seeded products must have positive stock" },
      ),
  ).optional(),
}).strict().superRefine((seed, context) => {
  const categorySlugs = new Set<string>();
  for (const [index, category] of (seed.categories ?? []).entries()) {
    const slug = slugify(category.name);
    if (categorySlugs.has(slug)) {
      context.addIssue({
        code: "custom",
        path: ["categories", index, "name"],
        message: "category names must produce unique slugs",
      });
    }
    categorySlugs.add(slug);
  }

  const storeSlugs = new Set<string>();
  for (const [index, store] of (seed.stores ?? []).entries()) {
    const slug = slugify(store.name);
    if (storeSlugs.has(slug)) {
      context.addIssue({
        code: "custom",
        path: ["stores", index, "name"],
        message: "store names must produce unique slugs",
      });
    }
    storeSlugs.add(slug);
  }

  const productSlugBases = new Set<string>();
  const productSkuKeys = new Set<string>();
  for (const [index, product] of (seed.products ?? []).entries()) {
    if (!categorySlugs.has(slugify(product.category))) {
      context.addIssue({
        code: "custom",
        path: ["products", index, "category"],
        message: "category must refer to a category in this seed file",
      });
    }
    if (!storeSlugs.has(slugify(product.store))) {
      context.addIssue({
        code: "custom",
        path: ["products", index, "store"],
        message: "store must refer to a store in this seed file",
      });
    }
    const slug = productSlugBase(product.store, product.name);
    if (productSlugBases.has(slug)) {
      context.addIssue({
        code: "custom",
        path: ["products", index, "name"],
        message: "product names must produce globally unique store-qualified slugs",
      });
    }
    productSlugBases.add(slug);
    if (product.sku) {
      const skuKey = `${slugify(product.store)}:${product.sku.toUpperCase()}`;
      if (productSkuKeys.has(skuKey)) {
        context.addIssue({
          code: "custom",
          path: ["products", index, "sku"],
          message: "SKUs must be unique within each store",
        });
      }
      productSkuKeys.add(skuKey);
    }
  }
});

export type SeedFile = z.infer<typeof seedFileSchema>;

/** Pure slug plan for a seed file (unit-tested, no DB). */
export function planSeedSlugs(seed: SeedFile) {
  return {
    categories: (seed.categories ?? []).map((c) => slugify(c.name)),
    stores: (seed.stores ?? []).map((s) => slugify(s.name)),
    products: (seed.products ?? []).map((p) => productSlugBase(p.store, p.name)),
  };
}

interface SeedOptions {
  file: string;
  apply: boolean;
  allowProduction: boolean;
  confirmedTarget?: string;
}

function parseOptions(args: string[]): SeedOptions | null {
  const files = args.filter((arg) => !arg.startsWith("--"));
  const applyArgs = args.filter((arg) => arg === "--apply");
  const dryRunArgs = args.filter((arg) => arg === "--dry-run");
  const productionArgs = args.filter((arg) => arg === "--allow-production");
  const confirmationArgs = args.filter((arg) => arg.startsWith("--confirm-target="));
  const unknownArgs = args.filter(
    (arg) =>
      arg.startsWith("--") &&
      arg !== "--apply" &&
      arg !== "--dry-run" &&
      arg !== "--allow-production" &&
      !arg.startsWith("--confirm-target="),
  );
  if (
    files.length !== 1 ||
    applyArgs.length > 1 ||
    dryRunArgs.length > 1 ||
    productionArgs.length > 1 ||
    (applyArgs.length > 0 && dryRunArgs.length > 0) ||
    confirmationArgs.length > 1 ||
    unknownArgs.length > 0 ||
    (applyArgs.length === 0 && (confirmationArgs.length > 0 || productionArgs.length > 0))
  ) {
    return null;
  }
  return {
    file: files[0]!,
    apply: applyArgs.length === 1,
    allowProduction: productionArgs.length === 1,
    ...(confirmationArgs[0] ? { confirmedTarget: confirmationArgs[0].slice("--confirm-target=".length) } : {}),
  };
}

async function main(): Promise<void> {
  const options = parseOptions(process.argv.slice(2));
  if (!options) {
    console.error(
      "usage: seed-catalogue <seed-file.json> [--dry-run] | seed-catalogue <seed-file.json> --apply --confirm-target=<database>@<mongodb-host> [--allow-production]",
    );
    process.exitCode = 1;
    return;
  }

  let seedInput: unknown;
  try {
    seedInput = JSON.parse(await readFile(options.file, "utf8"));
  } catch {
    console.error("seed-catalogue: could not read or parse seed file");
    process.exitCode = 1;
    return;
  }
  const parsed = seedFileSchema.safeParse(seedInput);
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map((issue) => issue.path.join(".") || "(root)"))];
    console.error(`seed-catalogue: invalid seed fields: ${fields.join(", ")}`);
    process.exitCode = 1;
    return;
  }
  const seed = parsed.data;

  if (!options.apply) {
    const plan = planSeedSlugs(seed);
    const categories = seed.categories ?? [];
    const stores = seed.stores ?? [];
    const products = seed.products ?? [];
    const categoryNames = new Set(categories.map((category) => category.name));
    const mainCategoryCount = categories.filter((category) => !category.name.includes(" — ")).length;
    const subcategoryCount = categories.length - mainCategoryCount;
    const active = products.filter((product) => (product.status ?? "draft") === "active").length;
    const drafts = products.filter((product) => (product.status ?? "draft") === "draft").length;
    const sale = products.filter((product) => (product.compareAtPoisha ?? 0) > product.pricePoisha).length;
    const featured = products.filter((product) => product.badges?.includes("featured")).length;
    const trending = products.filter((product) => product.badges?.includes("trending")).length;
    const unresolved = products.filter(
      (product) => !categoryNames.has(product.category) ||
        !stores.some((store) => slugify(store.name) === slugify(product.store)),
    ).length;
    console.log(
      `seed-catalogue: dry-run valid; ${plan.categories.length} categories (${mainCategoryCount} main, ${subcategoryCount} flat subcategories), ${plan.stores.length} stores, ${plan.products.length} products (active=${active}, draft=${drafts}, sale=${sale}, featured=${featured}, trending=${trending}); unresolved references=${unresolved}; insert-only apply skips existing matches; no database contacted`,
    );
    return;
  }

  assertSafeSeedTarget({
    nodeEnv: env.NODE_ENV,
    databaseName: env.MONGODB_DB_NAME,
    configuredDatabaseName: process.env.MONGODB_DB_NAME,
    mongoUri: env.MONGODB_URI,
    confirmedTarget: options.confirmedTarget,
    allowProduction: options.allowProduction,
  });

  try {
    const Category = await getCategoryModel();
    const categoryIdBySlug = new Map<string, string>();
    let categoryInserted = 0;
    let categorySkipped = 0;
    for (const category of seed.categories ?? []) {
      const slug = slugify(category.name);
      const existing = await Category.findOne({ slug }).select("_id name").lean();
      if (existing && existing.name !== category.name) {
        throw new Error("category slug conflicts with an existing category");
      }
      const doc = existing ?? await Category.create({
        name: category.name,
        slug,
        image: category.image ?? null,
        sortOrder: category.sortOrder ?? 0,
        isActive: true,
      });
      if (existing) categorySkipped += 1;
      else categoryInserted += 1;
      categoryIdBySlug.set(slug, String(doc._id));
    }

    const Store = await getStoreModel();
    const storeBySlug = new Map<string, { id: string; slug: string }>();
    let storeInserted = 0;
    let storeSkipped = 0;
    for (const storeInput of seed.stores ?? []) {
      const slug = slugify(storeInput.name);
      const existing = await Store.findOne({ slug }).select("_id slug name").lean();
      if (existing && existing.name !== storeInput.name) {
        throw new Error("store slug conflicts with an existing store");
      }
      const doc = existing ?? await Store.create({
        name: storeInput.name,
        slug,
        description: storeInput.description ?? "",
        address: {
          ...(storeInput.area ? { area: storeInput.area } : {}),
          ...(storeInput.city ? { city: storeInput.city } : {}),
        },
        status: storeInput.status ?? "pending",
        managerId: null,
      });
      if (existing) storeSkipped += 1;
      else storeInserted += 1;
      storeBySlug.set(slug, { id: String(doc._id), slug: doc.slug });
    }

    const Product = await getProductModel();
    let productInserted = 0;
    let productSkipped = 0;
    for (const productInput of seed.products ?? []) {
      const categorySlug = slugify(productInput.category);
      const categoryId = categoryIdBySlug.get(categorySlug);
      const storeSlug = slugify(productInput.store);
      const store = storeBySlug.get(storeSlug);
      if (!categoryId || !store) {
        throw new Error("product has an unresolved seed category or store");
      }

      if (productInput.sku) {
        const skuMatch = await Product.find({ storeId: store.id, sku: productInput.sku.toUpperCase() })
          .select("_id name")
          .limit(2)
          .lean();
        if (skuMatch.length > 1) {
          throw new Error("product SKU is ambiguous in the existing catalogue");
        }
        if (skuMatch.length === 1 && skuMatch[0]!.name !== productInput.name) {
          throw new Error("seed SKU conflicts with a different existing product");
        }
        if (skuMatch.length === 1) {
          productSkipped += 1;
          continue;
        }
      }

      const existing = await Product.find({ storeId: store.id, name: productInput.name })
        .select("_id")
        .limit(2)
        .lean();
      if (existing.length > 1) {
        throw new Error("product identity is ambiguous in the existing catalogue");
      }
      if (existing.length === 1) {
        productSkipped += 1;
        continue;
      }

      const slug = await uniqueSlug(
        productSlugBase(store.slug, productInput.name),
        async (candidate) => Boolean(await Product.exists({ slug: candidate })),
      );
      await Product.create({
        name: productInput.name,
        ...(productInput.sku ? { sku: productInput.sku.toUpperCase() } : {}),
        slug,
        unit: productInput.unit,
        description: productInput.description ?? "",
        images: productInput.images ?? [],
        pricePoisha: productInput.pricePoisha,
        compareAtPoisha: productInput.compareAtPoisha ?? null,
        categoryId,
        storeId: store.id,
        stockQty: productInput.stockQty ?? 0,
        reservedQty: 0,
        status: productInput.status ?? "draft",
        badges: productInput.badges ?? [],
      });
      productInserted += 1;
    }
    console.log(
      `seed-catalogue: done; categories inserted=${categoryInserted}, skipped=${categorySkipped}; stores inserted=${storeInserted}, skipped=${storeSkipped}; products inserted=${productInserted}, skipped=${productSkipped}; updated=0`,
    );
  } finally {
    await closeDatabase().catch(() => undefined);
  }
}

const isMain = process.argv[1] !== undefined && pathToFileURL(process.argv[1]).href === import.meta.url;
if (isMain) {
  main().catch((err: unknown) => {
    if (err instanceof Error && err.message.startsWith("unsafe or unconfirmed seed target")) {
      console.error(`seed-catalogue: ${err.message}`);
    } else {
      console.error("seed-catalogue: failed; details suppressed");
    }
    process.exitCode = 1;
  });
}
