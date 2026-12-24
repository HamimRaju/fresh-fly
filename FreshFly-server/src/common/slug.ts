/**
 * Server-side slug generation for catalogue entities (categories, stores,
 * products). Slugs are generated from names — never trusted from clients —
 * and made unique by the owning service against the database.
 */
export function slugify(input: string): string {
  const base = input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
  return base || "item";
}

/** Keep public product slugs globally unique and distinguish identical names across stores. */
export function productSlugBase(storeSlug: string, productName: string): string {
  return `${slugify(storeSlug)}-${slugify(productName)}`;
}

/** First free slug: base, base-2, base-3, … given an existence predicate. */
export async function uniqueSlug(
  base: string,
  exists: (slug: string) => Promise<boolean>,
): Promise<string> {
  if (!(await exists(base))) return base;
  for (let n = 2; n <= 999; n += 1) {
    const candidate = `${base}-${n}`;
    if (!(await exists(candidate))) return candidate;
  }
  throw new Error("Could not generate a unique slug");
}
