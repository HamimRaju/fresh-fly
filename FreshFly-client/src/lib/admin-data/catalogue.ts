/**
 * Phase-1 mock Admin product catalogue — converted from
 * stitch/freshfly_admin_product_management.html + its script dataset
 * (PRD-801…PRD-806, faithful rows/prices/stock). Stitch remote image URLs
 * are dropped (PRD-806 had none); `image` stays optional for Phase-2 URLs.
 * TODO(phase-2): GET/PATCH /api/admin/products — listing toggles must be
 * enforced server-side; never trust a frontend role claim.
 */

export type AdminStockStatus = "In Stock" | "Low Stock" | "Out of Stock";
export type AdminListingStatus = "Active" | "Inactive";

export interface AdminProduct {
  id: string;
  name: string;
  category: string;
  unit?: string;
  store: string;
  storeManager: string;
  storeLocation?: string;
  storeStatus?: string;
  /** Effective price (discount price when discounted, else regular). */
  price: number;
  /** Regular price, present only when discounted. */
  oldPrice?: number;
  stock: number;
  stockStatus: AdminStockStatus;
  listing: AdminListingStatus;
  updated: string;
  updatedTs: number;
  created: string;
  description?: string;
  activity?: string;
  image?: string;
}

/** Category filter options from the Stitch product screen. */
export const ADMIN_PRODUCT_CATEGORIES = [
  "Fruits",
  "Vegetables",
  "Dairy & Eggs",
  "Pantry Staples",
  "Beverages",
] as const;

export const ADMIN_PRODUCTS: AdminProduct[] = [
  {
    id: "PRD-801",
    name: "Rajshahi Himsagar Mangoes",
    category: "Fruits",
    unit: "1 kg",
    store: "Bengal Harvest Co.",
    storeManager: "Farhan Chowdhury",
    storeLocation: "Gulshan 2, Dhaka",
    storeStatus: "Pending Review",
    price: 280,
    oldPrice: 320,
    stock: 48,
    stockStatus: "In Stock",
    listing: "Active",
    created: "02 Dec 2026",
    updated: "18 Dec 2026",
    updatedTs: 1797552000,
    description: "Hand-picked sweet Himsagar mangoes harvested from Rajshahi orchards with natural ripening.",
    activity: "Discount price updated by store manager on 18 Dec 2026.",
  },
  {
    id: "PRD-802",
    name: "Fresh Hass Avocados (2 pcs)",
    category: "Fruits",
    unit: "2 pcs pack",
    store: "GreenLeaf Organics",
    storeManager: "Tanvir Ahmed",
    storeLocation: "Banani, Dhaka",
    storeStatus: "Active",
    price: 450,
    stock: 6,
    stockStatus: "Low Stock",
    listing: "Active",
    created: "14 Nov 2026",
    updated: "19 Dec 2026",
    updatedTs: 1797638400,
    description: "Creamy imported Hass avocados inspected for ripeness and packed in recyclable trays.",
    activity: "Stock alert triggered at 6 packs remaining.",
  },
  {
    id: "PRD-803",
    name: "Farm Fresh Whole Milk (1L)",
    category: "Dairy & Eggs",
    unit: "1 Liter",
    store: "Shwapno Fresh Mart",
    storeManager: "Nusrat Jahan",
    storeLocation: "Dhanmondi 27, Dhaka",
    storeStatus: "Active",
    price: 98,
    oldPrice: 110,
    stock: 85,
    stockStatus: "In Stock",
    listing: "Active",
    created: "20 Oct 2026",
    updated: "19 Dec 2026",
    updatedTs: 1797638400,
    description: "Pasteurized whole cow milk chilled at 4°C from dairy cooperatives in Pabna.",
    activity: "Daily cold-chain batch replenished.",
  },
  {
    id: "PRD-804",
    name: "Organic Baby Spinach (250g)",
    category: "Vegetables",
    unit: "250g bunch",
    store: "GreenLeaf Organics",
    storeManager: "Tanvir Ahmed",
    storeLocation: "Banani, Dhaka",
    storeStatus: "Active",
    price: 85,
    stock: 0,
    stockStatus: "Out of Stock",
    listing: "Active",
    created: "05 Nov 2026",
    updated: "17 Dec 2026",
    updatedTs: 1797465600,
    description: "Hydroponic baby spinach leaves washed and ready for salads or sautéing.",
    activity: "Stock reached 0; listing remains active awaiting morning harvest.",
  },
  {
    id: "PRD-805",
    name: "Free-Range Brown Eggs (12 pcs)",
    category: "Dairy & Eggs",
    unit: "12 pcs carton",
    store: "Dhaka Daily Basket",
    storeManager: "Mehedi Hasan",
    storeLocation: "Uttara Sector 7, Dhaka",
    storeStatus: "Inactive",
    price: 165,
    oldPrice: 185,
    stock: 32,
    stockStatus: "In Stock",
    listing: "Inactive",
    created: "12 Oct 2026",
    updated: "10 Dec 2026",
    updatedTs: 1796860800,
    description: "Farm-fresh brown eggs from free-range hens, quality-checked before dispatch.",
    activity: "Listing deactivated during store cold-storage maintenance.",
  },
  {
    id: "PRD-806",
    name: "Dinajpur Chinigura Rice (5kg)",
    category: "Pantry Staples",
    unit: "5 kg bag",
    store: "Shwapno Fresh Mart",
    storeManager: "Nusrat Jahan",
    storeLocation: "Dhanmondi 27, Dhaka",
    storeStatus: "Active",
    price: 780,
    stock: 24,
    stockStatus: "In Stock",
    listing: "Active",
    created: "01 Dec 2026",
    updated: "16 Dec 2026",
    updatedTs: 1797379200,
    description: "Aromatic short-grain Chinigura polao rice sourced directly from Dinajpur mills.",
    activity: "Image upload pending from store manager.",
  },
];
