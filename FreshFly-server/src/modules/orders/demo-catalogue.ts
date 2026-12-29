/**
 * Server-authoritative allowlist for the client-only sample catalogue.
 *
 * These entries are order snapshots only. They are never inserted into the
 * Product collection and never participate in inventory reservation.
 */
export interface DemoCheckoutProduct {
  id: string;
  slug: string;
  name: string;
  unit: string;
  pricePoisha: number;
  stockQty: number;
  image: string;
}

const records = [
  ["fresh-tomatoes-1-kg", "Fresh Tomatoes", "1 kg", 10_000, 36, "tomatoes"],
  ["baby-spinach-250-g", "Baby Spinach", "250 g", 6_500, 20, "spinach"],
  ["fresh-broccoli-500-g", "Fresh Broccoli", "500 g", 9_000, 18, "broccoli"],
  ["crisp-carrots-500-g", "Crisp Carrots", "500 g", 5_500, 24, "carrots"],
  ["ripe-avocado-1-piece", "Ripe Avocado", "1 piece", 11_200, 12, "avocado"],
  ["sweet-strawberries-250-g", "Sweet Strawberries", "250 g punnet", 18_000, 14, "strawberries"],
  ["fresh-red-apples-1-kg", "Fresh Red Apples", "1 kg", 24_000, 26, "apples"],
  ["sweet-oranges-1-kg", "Sweet Oranges", "1 kg", 18_000, 28, "oranges"],
  ["fresh-orange-juice-1-l", "Fresh Orange Juice", "1 L bottle", 16_500, 17, "orange-juice"],
  ["pasteurized-milk-1-l", "Pasteurized Milk", "1 L", 10_500, 30, "milk"],
  ["farm-eggs-12-pieces", "Farm Eggs", "12 pieces", 16_000, 22, "eggs"],
  ["farmhouse-cheese-200-g", "Farmhouse Cheese", "200 g", 24_000, 12, "cheese"],
  ["whole-wheat-bread-400-g", "Whole Wheat Bread", "400 g loaf", 9_000, 15, "bread"],
  ["butter-croissants-4-pieces", "Butter Croissants", "4 pieces", 15_000, 9, "croissants"],
  ["sundarban-raw-honey-340-g", "Raw Forest Honey", "340 g jar", 32_000, 10, "honey"],
  ["mixed-whole-grains-500-g", "Mixed Whole Grains", "500 g pack", 14_500, 22, "grains"],
  ["extra-virgin-olive-oil-250-ml", "Extra Virgin Olive Oil", "250 ml bottle", 39_000, 16, "olive-oil"],
  ["fresh-salmon-fillet-500-g", "Fresh Salmon Fillet", "500 g", 59_000, 8, "salmon"],
] as const;

export const DEMO_CHECKOUT_PRODUCTS: readonly DemoCheckoutProduct[] = records.map(
  ([slug, name, unit, pricePoisha, stockQty, image]) => ({
    id: `demo-product-${slug}`,
    slug,
    name,
    unit,
    pricePoisha,
    stockQty,
    image: `/images/products/${image}.jpg`,
  }),
);

const byId = new Map(DEMO_CHECKOUT_PRODUCTS.map((product) => [product.id, product]));

export function getDemoCheckoutProduct(id: string): DemoCheckoutProduct | null {
  return byId.get(id) ?? null;
}
