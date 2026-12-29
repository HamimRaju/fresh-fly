/**
 * Client-only demo catalogue: on by default in every environment (including
 * production builds) so the bundled `/images/products/*.jpg` photos render
 * identically on localhost and Vercel. Set NEXT_PUBLIC_DEMO_CATALOGUE=false
 * to opt out and use the backend catalogue instead.
 *
 * This data is intentionally separate from server seed files and uses
 * non-ObjectId product ids so CartProvider keeps demo cart/wishlist changes
 * in memory instead of sending them to the production API.
 */
export function resolveDemoCatalogueEnabled(
  _nodeEnv: string | undefined,
  flag: string | undefined,
): boolean {
  return flag !== "false";
}

export const DEMO_CATALOGUE_ENABLED = resolveDemoCatalogueEnabled(
  process.env.NODE_ENV,
  process.env.NEXT_PUBLIC_DEMO_CATALOGUE,
);

/** Checkout is available; the server must price and classify demo items. */
export function canPlaceOrderFromCatalogue(_demoCatalogueEnabled: boolean): boolean {
  return true;
}

export function isDemoProductId(productId: string): boolean {
  return productId.startsWith("demo-product-");
}

const DEMO_STORE_ID = "demo-store-dhanmondi";
const DEMO_STORE_NAME = "FreshFly Dhanmondi Market";
const DEMO_STORE_SLUG = "freshfly-dhanmondi-market";
const DEMO_TIMESTAMP = "2026-12-25T00:00:00.000Z";

const DEMO_PRODUCT_IMAGES = {
  avocado: "/images/products/avocado.jpg",
  tomatoes: "/images/products/tomatoes.jpg",
  milk: "/images/products/milk.jpg",
  strawberries: "/images/products/strawberries.jpg",
  broccoli: "/images/products/broccoli.jpg",
  bread: "/images/products/bread.jpg",
  orangeJuice: "/images/products/orange-juice.jpg",
  eggs: "/images/products/eggs.jpg",
  spinach: "/images/products/spinach.jpg",
  apples: "/images/products/apples.jpg",
  honey: "/images/products/honey.jpg",
  oranges: "/images/products/oranges.jpg",
  carrots: "/images/products/carrots.jpg",
  cheese: "/images/products/cheese.jpg",
  croissants: "/images/products/croissants.jpg",
  grains: "/images/products/grains.jpg",
  oliveOil: "/images/products/olive-oil.jpg",
  salmon: "/images/products/salmon.jpg",
} as const;

type DemoImageKey = keyof typeof DEMO_PRODUCT_IMAGES;

interface DemoProductRecord {
  slug: string;
  name: string;
  sku: string;
  brand: string;
  categoryId: string;
  description: string;
  priceTaka: number;
  compareAtTaka?: number;
  stockQty: number;
  unit: string;
  featured: boolean;
  imageKey: DemoImageKey;
}

export interface DemoProductDto {
  id: string;
  slug: string;
  sku: string;
  name: string;
  brand: string;
  unit: string;
  description: string;
  images: string[];
  pricePoisha: number;
  compareAtPoisha: number | null;
  discountPercent: number;
  featured: boolean;
  currency: "BDT";
  categoryId: string;
  storeId: string;
  storeName: string;
  storeSlug: string;
  stockQty: number;
  reservedQty: number;
  availableQty: number;
  inStock: boolean;
  status: "active";
  ratingAvg: number;
  reviewCount: number;
  badges: string[];
  createdAt: string;
  updatedAt: string;
}

const DEMO_PRODUCT_RECORDS: readonly DemoProductRecord[] = [
  {
    slug: "fresh-tomatoes-1-kg",
    name: "Fresh Tomatoes",
    sku: "FF-DEMO-001",
    brand: "FreshFly Harvest",
    categoryId: "demo-category-vegetables",
    description: "Vine-ripened tomatoes selected for salads, bhorta, and everyday curries.",
    priceTaka: 100,
    compareAtTaka: 125,
    stockQty: 36,
    unit: "1 kg",
    featured: true,
    imageKey: "tomatoes",
  },
  {
    slug: "baby-spinach-250-g",
    name: "Baby Spinach",
    sku: "FF-DEMO-002",
    brand: "FreshFly Harvest",
    categoryId: "demo-category-vegetables",
    description: "Tender, washed spinach leaves for quick sautés, salads, and dal.",
    priceTaka: 65,
    stockQty: 20,
    unit: "250 g",
    featured: true,
    imageKey: "spinach",
  },
  {
    slug: "fresh-broccoli-500-g",
    name: "Fresh Broccoli",
    sku: "FF-DEMO-003",
    brand: "FreshFly Harvest",
    categoryId: "demo-category-vegetables",
    description: "Firm green broccoli crowns, packed fresh for steaming or stir-frying.",
    priceTaka: 90,
    compareAtTaka: 100,
    stockQty: 18,
    unit: "500 g",
    featured: false,
    imageKey: "broccoli",
  },
  {
    slug: "crisp-carrots-500-g",
    name: "Crisp Carrots",
    sku: "FF-DEMO-004",
    brand: "FreshFly Harvest",
    categoryId: "demo-category-vegetables",
    description: "Sweet, crunchy carrots for snacks, soups, and family meals.",
    priceTaka: 55,
    compareAtTaka: 65,
    stockQty: 24,
    unit: "500 g",
    featured: false,
    imageKey: "carrots",
  },
  {
    slug: "ripe-avocado-1-piece",
    name: "Ripe Avocado",
    sku: "FF-DEMO-005",
    brand: "Orchard Select",
    categoryId: "demo-category-fruits",
    description: "Creamy, ready-to-eat avocado with a mild buttery flavour.",
    priceTaka: 112,
    compareAtTaka: 140,
    stockQty: 12,
    unit: "1 piece",
    featured: true,
    imageKey: "avocado",
  },
  {
    slug: "sweet-strawberries-250-g",
    name: "Sweet Strawberries",
    sku: "FF-DEMO-006",
    brand: "Orchard Select",
    categoryId: "demo-category-fruits",
    description: "Fragrant, naturally sweet strawberries, ideal for breakfast and desserts.",
    priceTaka: 180,
    compareAtTaka: 225,
    stockQty: 14,
    unit: "250 g punnet",
    featured: true,
    imageKey: "strawberries",
  },
  {
    slug: "fresh-red-apples-1-kg",
    name: "Fresh Red Apples",
    sku: "FF-DEMO-007",
    brand: "Orchard Select",
    categoryId: "demo-category-fruits",
    description: "Crisp red apples with a balanced sweet-tart taste.",
    priceTaka: 240,
    compareAtTaka: 300,
    stockQty: 26,
    unit: "1 kg",
    featured: false,
    imageKey: "apples",
  },
  {
    slug: "sweet-oranges-1-kg",
    name: "Sweet Oranges",
    sku: "FF-DEMO-008",
    brand: "Orchard Select",
    categoryId: "demo-category-fruits",
    description: "Juicy citrus fruit, carefully selected for a bright, refreshing snack.",
    priceTaka: 180,
    stockQty: 28,
    unit: "1 kg",
    featured: false,
    imageKey: "oranges",
  },
  {
    slug: "fresh-orange-juice-1-l",
    name: "Fresh Orange Juice",
    sku: "FF-DEMO-009",
    brand: "Daily Press",
    categoryId: "demo-category-beverages",
    description: "Chilled orange juice with a clean citrus taste. Keep refrigerated.",
    priceTaka: 165,
    stockQty: 17,
    unit: "1 L bottle",
    featured: false,
    imageKey: "orangeJuice",
  },
  {
    slug: "pasteurized-milk-1-l",
    name: "Pasteurized Milk",
    sku: "FF-DEMO-010",
    brand: "Dhanmondi Dairy",
    categoryId: "demo-category-dairy",
    description: "Fresh pasteurized milk for tea, breakfast, and everyday cooking.",
    priceTaka: 105,
    compareAtTaka: 120,
    stockQty: 30,
    unit: "1 L",
    featured: true,
    imageKey: "milk",
  },
  {
    slug: "farm-eggs-12-pieces",
    name: "Farm Eggs",
    sku: "FF-DEMO-011",
    brand: "Dhanmondi Dairy",
    categoryId: "demo-category-dairy",
    description: "A tray of twelve clean, medium-sized farm eggs.",
    priceTaka: 160,
    compareAtTaka: 200,
    stockQty: 22,
    unit: "12 pieces",
    featured: false,
    imageKey: "eggs",
  },
  {
    slug: "farmhouse-cheese-200-g",
    name: "Farmhouse Cheese",
    sku: "FF-DEMO-012",
    brand: "Dhanmondi Dairy",
    categoryId: "demo-category-dairy",
    description: "Mild, creamy farmhouse cheese, ready to slice for sandwiches and snacks.",
    priceTaka: 240,
    stockQty: 12,
    unit: "200 g",
    featured: false,
    imageKey: "cheese",
  },
  {
    slug: "whole-wheat-bread-400-g",
    name: "Whole Wheat Bread",
    sku: "FF-DEMO-013",
    brand: "Daily Oven",
    categoryId: "demo-category-bakery",
    description: "Soft, sliced whole-wheat bread baked for toast and everyday sandwiches.",
    priceTaka: 90,
    compareAtTaka: 100,
    stockQty: 15,
    unit: "400 g loaf",
    featured: false,
    imageKey: "bread",
  },
  {
    slug: "butter-croissants-4-pieces",
    name: "Butter Croissants",
    sku: "FF-DEMO-014",
    brand: "Daily Oven",
    categoryId: "demo-category-bakery",
    description: "Flaky, golden butter croissants baked fresh for breakfast or tea.",
    priceTaka: 150,
    compareAtTaka: 180,
    stockQty: 9,
    unit: "4 pieces",
    featured: false,
    imageKey: "croissants",
  },
  {
    slug: "sundarban-raw-honey-340-g",
    name: "Raw Forest Honey",
    sku: "FF-DEMO-015",
    brand: "Sundarban Apiaries",
    categoryId: "demo-category-pantry",
    description: "A smooth, aromatic honey for tea, toast, and home baking.",
    priceTaka: 320,
    compareAtTaka: 400,
    stockQty: 10,
    unit: "340 g jar",
    featured: true,
    imageKey: "honey",
  },
  {
    slug: "mixed-whole-grains-500-g",
    name: "Mixed Whole Grains",
    sku: "FF-DEMO-016",
    brand: "FreshFly Pantry",
    categoryId: "demo-category-pantry",
    description: "A hearty mix of whole grains for porridge, baking, and everyday meals.",
    priceTaka: 145,
    stockQty: 22,
    unit: "500 g pack",
    featured: false,
    imageKey: "grains",
  },
  {
    slug: "extra-virgin-olive-oil-250-ml",
    name: "Extra Virgin Olive Oil",
    sku: "FF-DEMO-017",
    brand: "Harvest Table",
    categoryId: "demo-category-pantry",
    description: "A fragrant extra virgin olive oil for dressings and light cooking.",
    priceTaka: 390,
    stockQty: 16,
    unit: "250 ml bottle",
    featured: false,
    imageKey: "oliveOil",
  },
  {
    slug: "fresh-salmon-fillet-500-g",
    name: "Fresh Salmon Fillet",
    sku: "FF-DEMO-018",
    brand: "FreshFly Seafood",
    categoryId: "demo-category-meat",
    description: "A chilled salmon fillet with firm flesh, packed for prompt preparation.",
    priceTaka: 590,
    compareAtTaka: 650,
    stockQty: 8,
    unit: "500 g",
    featured: false,
    imageKey: "salmon",
  },
];

export const DEMO_PRODUCTS: DemoProductDto[] = DEMO_PRODUCT_RECORDS.map((product, index) => {
  const discountPercent = product.compareAtTaka
    ? Math.round(((product.compareAtTaka - product.priceTaka) / product.compareAtTaka) * 100)
    : 0;
  const stockQty = product.stockQty;

  return {
    id: `demo-product-${product.slug}`,
    slug: product.slug,
    sku: product.sku,
    name: product.name,
    brand: product.brand,
    unit: product.unit,
    description: product.description,
    images: [DEMO_PRODUCT_IMAGES[product.imageKey]],
    pricePoisha: product.priceTaka * 100,
    compareAtPoisha: product.compareAtTaka ? product.compareAtTaka * 100 : null,
    discountPercent,
    featured: product.featured,
    currency: "BDT",
    categoryId: product.categoryId,
    storeId: DEMO_STORE_ID,
    storeName: DEMO_STORE_NAME,
    storeSlug: DEMO_STORE_SLUG,
    stockQty,
    reservedQty: 0,
    availableQty: stockQty,
    inStock: stockQty > 0,
    status: "active",
    ratingAvg: 0,
    reviewCount: 0,
    badges: product.featured ? ["Featured"] : [],
    createdAt: new Date(Date.parse(DEMO_TIMESTAMP) - index * 86_400_000).toISOString(),
    updatedAt: DEMO_TIMESTAMP,
  };
});

const DEMO_CATEGORIES = [
  { id: "demo-category-vegetables", name: "Vegetables", slug: "vegetables", image: DEMO_PRODUCT_IMAGES.broccoli, sortOrder: 1 },
  { id: "demo-category-fruits", name: "Fruits", slug: "fruits", image: DEMO_PRODUCT_IMAGES.strawberries, sortOrder: 2 },
  { id: "demo-category-dairy", name: "Dairy & Eggs", slug: "dairy-eggs", image: DEMO_PRODUCT_IMAGES.milk, sortOrder: 3 },
  { id: "demo-category-bakery", name: "Bakery", slug: "bakery", image: DEMO_PRODUCT_IMAGES.bread, sortOrder: 4 },
  { id: "demo-category-pantry", name: "Pantry Essentials", slug: "pantry-essentials", image: DEMO_PRODUCT_IMAGES.honey, sortOrder: 5 },
  { id: "demo-category-meat", name: "Meat & Fish", slug: "meat-fish", image: DEMO_PRODUCT_IMAGES.salmon, sortOrder: 6 },
  { id: "demo-category-beverages", name: "Beverages", slug: "beverages", image: DEMO_PRODUCT_IMAGES.orangeJuice, sortOrder: 7 },
].map((category) => ({
  ...category,
  isActive: true,
  createdAt: DEMO_TIMESTAMP,
  updatedAt: DEMO_TIMESTAMP,
}));

const DEMO_STORE = {
  id: DEMO_STORE_ID,
  name: DEMO_STORE_NAME,
  slug: DEMO_STORE_SLUG,
  description: "A demo neighbourhood grocery shop serving Dhanmondi, Dhaka.",
  logo: null,
  cover: null,
  address: { street: "Road 8", area: "Dhanmondi", city: "Dhaka", postalCode: "1205" },
  hours: "Every day, 8:00 AM–10:00 PM",
  isOpen: true,
  geo: null,
  status: "verified",
  managerId: null,
  createdAt: DEMO_TIMESTAMP,
  updatedAt: DEMO_TIMESTAMP,
};

const DEMO_STORES = [DEMO_STORE];

export function getDemoCategories() {
  return DEMO_CATEGORIES;
}

export function getDemoStores(query: { q?: string; area?: string; page?: number; limit?: number } = {}) {
  const q = query.q?.trim().toLowerCase();
  const area = query.area?.trim().toLowerCase();
  const filtered = DEMO_STORES.filter((store) => {
    if (q && !`${store.name} ${store.slug} ${store.address.area}`.toLowerCase().includes(q)) return false;
    if (area && !store.address.area.toLowerCase().includes(area)) return false;
    return true;
  });
  const page = Math.max(1, Math.floor(query.page ?? 1));
  const limit = Math.max(1, Math.min(100, Math.floor(query.limit ?? 24)));
  const offset = (page - 1) * limit;
  return {
    items: filtered.slice(offset, offset + limit),
    meta: { page, limit, total: filtered.length, totalPages: Math.max(1, Math.ceil(filtered.length / limit)) },
  };
}

export function getDemoProducts(query: {
  q?: string;
  category?: string;
  sort?: string;
  min?: number;
  max?: number;
  stores?: string;
  sale?: string;
  page?: number;
  limit?: number;
} = {}) {
  const q = query.q?.trim().toLowerCase();
  const selectedStores = query.stores?.split(",").filter(Boolean);
  const filtered = DEMO_PRODUCTS.filter((product) => {
    const category = DEMO_CATEGORIES.find((entry) => entry.id === product.categoryId);
    if (query.category && category?.slug !== query.category && product.categoryId !== query.category) return false;
    if (typeof query.min === "number" && product.pricePoisha < query.min) return false;
    if (typeof query.max === "number" && product.pricePoisha > query.max) return false;
    if (
      selectedStores?.length &&
      !selectedStores.includes(product.storeId) &&
      !selectedStores.includes(product.storeSlug)
    ) return false;
    if ((query.sale === "1" || query.sale === "true") && !product.compareAtPoisha) return false;
    if (
      q &&
      !`${product.name} ${product.sku} ${product.brand} ${product.description} ${category?.name ?? ""}`
        .toLowerCase()
        .includes(q)
    ) return false;
    return true;
  });

  switch (query.sort) {
    case "price-asc":
      filtered.sort((a, b) => a.pricePoisha - b.pricePoisha);
      break;
    case "price-desc":
      filtered.sort((a, b) => b.pricePoisha - a.pricePoisha);
      break;
    case "newest":
      filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      break;
    case "discount":
      filtered.sort((a, b) => b.discountPercent - a.discountPercent);
      break;
  }

  const page = Math.max(1, Math.floor(query.page ?? 1));
  const limit = Math.max(1, Math.min(100, Math.floor(query.limit ?? 24)));
  const offset = (page - 1) * limit;
  return {
    items: filtered.slice(offset, offset + limit),
    meta: { page, limit, total: filtered.length, totalPages: Math.max(1, Math.ceil(filtered.length / limit)) },
  };
}

export function getDemoProduct(idOrSlug: string) {
  const product = DEMO_PRODUCTS.find((entry) => entry.id === idOrSlug || entry.slug === idOrSlug);
  if (!product) return null;
  const relatedIds = DEMO_PRODUCTS
    .filter((entry) => entry.categoryId === product.categoryId && entry.id !== product.id)
    .slice(0, 4)
    .map((entry) => entry.id);
  return { ...product, relatedIds };
}

export const DEMO_CATEGORY_NAMES = new Map(DEMO_CATEGORIES.map((category) => [category.id, category.name]));
