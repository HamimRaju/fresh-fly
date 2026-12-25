/**
 * Shared UI view-model + Phase-1 mock catalogue.
 *
 * Step 03A: the catalogue surfaces (shop, product detail, home picks/sale/
 * categories) now use the real API via `catalogue.ts` adapters producing this
 * `Product` shape. The mock arrays below are retained ONLY for features not
 * yet integrated (cart/wishlist/checkout/orders, admin, store-manager, AI)
 * and must not be used by newly wired catalogue code.
 */
export interface Product {
  id: string;
  name: string;
  category: string;
  unit: string;
  store: string;
  /** Store slug when known (real API products); used for store-selection links. */
  storeSlug?: string;
  /** Product slug when known (real API products); used for /shop/<slug> links. */
  slug?: string;
  sku?: string | null;
  brand?: string;
  description?: string;
  stockCount?: number;
  featured?: boolean;
  price: number;
  oldPrice?: number;
  /** Higher = newer; powers the "Newest" sort the prototype lacked a field for. */
  addedAt: number;
  inStock: boolean;
  image: string;
}

const img = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=640&q=70`;

export const PRODUCTS: Product[] = [
  { id: "avocado", name: "Fresh Avocado", category: "Fruits", unit: "1 kg", store: "Fresh Mart", price: 280, oldPrice: 350, addedAt: 8, inStock: true, image: img("photo-1523049673857-eb18f1d7b578") },
  { id: "tomatoes", name: "Organic Tomatoes", category: "Vegetables", unit: "1 kg", store: "Store One", price: 90, oldPrice: 120, addedAt: 7, inStock: true, image: img("photo-1546094096-0df4caca3379") },
  { id: "milk", name: "Farm Fresh Milk", category: "Dairy & Eggs", unit: "1 litre", store: "Daily Needs", price: 100, addedAt: 6, inStock: true, image: img("photo-1550583724-b2692b85b150") },
  { id: "strawberries", name: "Sweet Strawberries", category: "Fruits", unit: "500 g", store: "Fresh Mart", price: 220, oldPrice: 280, addedAt: 5, inStock: true, image: img("photo-1464965911861-746a04b4bca6") },
  { id: "broccoli", name: "Fresh Broccoli", category: "Vegetables", unit: "500 g", store: "Store One", price: 120, oldPrice: 150, addedAt: 4, inStock: true, image: img("photo-1459411621453-7b03977f4bfc") },
  { id: "bread", name: "Brown Bread", category: "Bakery", unit: "1 pack", store: "Daily Needs", price: 75, addedAt: 3, inStock: true, image: img("photo-1509440159596-0249088772ff") },
  { id: "orange-juice", name: "Fresh Orange Juice", category: "Beverages", unit: "1 litre", store: "Fresh Mart", price: 180, oldPrice: 210, addedAt: 2, inStock: true, image: img("photo-1600271886742-f049cd451bba") },
  { id: "eggs", name: "Premium Eggs", category: "Dairy & Eggs", unit: "12 pcs", store: "Store One", price: 150, addedAt: 1, inStock: true, image: img("photo-1582722872445-44dc5f7e3c8f") },
  // Appended for the Stitch wishlist/orders screens (spinach, apples, honey).
  { id: "spinach", name: "Organic Spinach", category: "Vegetables", unit: "250 g", store: "GreenLeaf Organics", price: 90, addedAt: 9, inStock: true, image: img("photo-1576045057995-568f588f82fb") },
  { id: "red-apples", name: "Fresh Red Apples", category: "Fruits", unit: "1 kg", store: "FreshFly Imported", price: 220, addedAt: 10, inStock: false, image: img("photo-1560806887-1e4cd0b6cbd6") },
  { id: "honey", name: "Natural Honey", category: "Pantry Essentials", store: "Sundarban Apiaries", unit: "1 jar", price: 350, addedAt: 11, inStock: false, image: img("photo-1587049352846-4a222e784d38") },
];

export interface CategoryPill {
  name: string;
  label: string;
  image: string | null;
}

export const CATEGORIES: CategoryPill[] = [
  { name: "All", label: "All Products", image: null },
  { name: "Fruits", label: "Fruits", image: img("photo-1490474418585-ba9bad8fd0ea") },
  { name: "Vegetables", label: "Vegetables", image: img("photo-1540420773420-3366772f4999") },
  { name: "Dairy & Eggs", label: "Dairy & Eggs", image: img("photo-1628088062854-d1870b4553da") },
  { name: "Meat & Fish", label: "Meat & Fish", image: img("photo-1607623814075-e51df1bdc82f") },
  { name: "Bakery", label: "Bakery", image: img("photo-1509440159596-0249088772ff") },
  { name: "Snacks", label: "Snacks", image: img("photo-1621939514649-280e2ee25f60") },
  { name: "Beverages", label: "Beverages", image: img("photo-1544145945-f90425340c7e") },
  { name: "Pantry Essentials", label: "Pantry Essentials", image: img("photo-1584589167171-541ce45f1eea") },
];

export const STORES = [...new Set(PRODUCTS.map((p) => p.store))];
export const PRICE_MIN = Math.floor(Math.min(...PRODUCTS.map((p) => p.price)) / 10) * 10;
export const PRICE_MAX = Math.ceil(Math.max(...PRODUCTS.map((p) => p.oldPrice ?? p.price)) / 10) * 10;

export type SortKey = "recommended" | "price-asc" | "price-desc" | "newest" | "discount";

export interface ShopFilters {
  query: string;
  category: string;
  sort: SortKey;
  minPrice: number;
  maxPrice: number;
  stores: string[];
  onSaleOnly: boolean;
}

export const DEFAULT_FILTERS: ShopFilters = {
  query: "",
  category: "All",
  sort: "recommended",
  minPrice: PRICE_MIN,
  maxPrice: PRICE_MAX,
  stores: STORES,
  onSaleOnly: false,
};

export const discountPct = (p: Product) =>
  p.oldPrice ? Math.round(((p.oldPrice - p.price) / p.oldPrice) * 100) : 0;

export const formatPrice = (n: number) => `৳${n.toLocaleString("en-IN")}`;

/** Pure filter+sort — unit-testable, no React. */
export function filterProducts(products: Product[], f: ShopFilters): Product[] {
  const q = f.query.trim().toLowerCase();
  const list = products.filter((p) => {
    if (f.category !== "All" && p.category !== f.category) return false;
    if (p.price < f.minPrice || p.price > f.maxPrice) return false;
    if (f.stores.length > 0 && !f.stores.includes(p.store)) return false;
    if (f.onSaleOnly && discountPct(p) === 0) return false;
    if (q && !`${p.name} ${p.category} ${p.store}`.toLowerCase().includes(q)) return false;
    return true;
  });
  switch (f.sort) {
    case "price-asc": return list.sort((a, b) => a.price - b.price);
    case "price-desc": return list.sort((a, b) => b.price - a.price);
    case "discount": return list.sort((a, b) => discountPct(b) - discountPct(a));
    case "newest": return list.sort((a, b) => b.addedAt - a.addedAt);
    default: return list;
  }
}
