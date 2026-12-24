/**
 * Phase-1 mock data for the Store Manager screens (converted from the Stitch
 * HTML in /stitch). Isolated here so swapping in the REST API later touches
 * only this module.
 * TODO(phase-2): replace with GET /api/store-manager/* — never fetch a DB
 * from the client, and enforce manager ownership server-side.
 */
import { formatPrice } from "./shop-data";

export { formatPrice };

export const STORE = {
  id: "FF-STORE-001",
  name: "Fresh Mart",
  tagline: "Organic & Fresh Groceries",
  location: "Dhanmondi, Dhaka",
  category: "Organic & Fresh Groceries",
  description:
    "Neighborhood fresh market sourcing daily harvested vegetables, organic fruits, dairy, and pantry staples across Dhaka.",
  email: "hello@freshmart.freshfly.bd",
  phone: "+880 1711-248910",
  established: "2021-03-15",
  address: {
    division: "Dhaka",
    district: "Dhaka",
    area: "Dhanmondi",
    street: "House 24, Road 9/A, Satmasjid Road",
    postal: "1209",
  },
  hours: "08:00 AM – 10:00 PM",
  hoursShort: "08:00–22:00",
  productCount: 86,
  logo: "/images/freshfly-logo.png",
  cover:
    "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1200&q=70",
  minOrder: 250,
  prepTime: "20–30 mins",
  deliveryMode: "Local Delivery & Pickup",
  returnPolicy:
    "Same-day replacement or store credit for damaged, bruised, or expired fresh produce reported within 4 hours of delivery.",
  notes: "Fresh organic greens restocked every morning at 8:00 AM.",
} as const;

export const MANAGER = { name: "Alex Morgan", firstName: "Alex", role: "Store Manager • Dhaka" } as const;

export interface ManagerAlert {
  title: string;
  detail: string;
}

export const MANAGER_ALERTS: ManagerAlert[] = [
  { title: "New order #FF-1028 received", detail: "4 mins ago • 3 items" },
  { title: "Low stock: Farm Fresh Milk", detail: "42 mins ago • 3 litres left" },
  { title: "Store profile verified", detail: "Sample status • FF-STORE-001" },
];

export interface SalesMetric {
  label: string;
  value: string;
  delta: string;
}

export const SALES_METRICS: SalesMetric[] = [
  { label: "Total Sales", value: "৳48,650", delta: "+12.8%" },
  { label: "Total Orders", value: "128", delta: "+8.4%" },
  { label: "Average Order Value", value: "৳380", delta: "+4.2%" },
  { label: "Products in Stock", value: "86", delta: "7 low" },
];

export interface SalesPoint {
  label: string;
  sales: number;
  orders: number;
}

/** Deterministic 30-day series so the chart ranges feel real without a backend. */
export const SALES_SERIES_30: SalesPoint[] = Array.from({ length: 30 }, (_, i) => {
  const day = i + 1;
  const sales = 5200 + ((day * 7919) % 4200) + (day % 7 === 5 ? 1400 : 0);
  return {
    label: `Dec ${day}`,
    sales,
    orders: Math.max(8, Math.round(sales / 380)),
  };
});

export interface OrderStatusSlice {
  status: string;
  count: number;
  /** Tailwind-safe explicit classes (status colours are shared with customer orders). */
  barClass: string;
}

export const ORDER_STATUS_DIST: OrderStatusSlice[] = [
  { status: "Pending", count: 12, barClass: "bg-amber-400" },
  { status: "Confirmed", count: 18, barClass: "bg-blue-500" },
  { status: "Preparing", count: 9, barClass: "bg-violet-500" },
  { status: "Out for Delivery", count: 6, barClass: "bg-teal-500" },
  { status: "Delivered", count: 83, barClass: "bg-brand" },
];

export type ManagerOrderStatus = "Pending" | "Confirmed" | "Preparing" | "Out for Delivery" | "Delivered";

export interface ManagerOrder {
  id: string;
  customer: string;
  items: number;
  total: number;
  payment: "Paid" | "COD";
  status: ManagerOrderStatus;
  lines: { name: string; qty: string; price: number }[];
}

export const RECENT_MANAGER_ORDERS: ManagerOrder[] = [
  {
    id: "#FF-1028", customer: "Sarah Ahmed", items: 3, total: 850, payment: "Paid", status: "Pending",
    lines: [
      { name: "Fresh Hass Avocado", qty: "2 kg", price: 520 },
      { name: "Organic Spinach", qty: "2 bundles", price: 180 },
      { name: "Farm Fresh Milk", qty: "1 litre", price: 150 },
    ],
  },
  {
    id: "#FF-1027", customer: "Tanvir Hasan", items: 5, total: 1240, payment: "COD", status: "Preparing",
    lines: [
      { name: "Fresh Red Apples", qty: "2 kg", price: 440 },
      { name: "Premium Eggs", qty: "12 pcs", price: 150 },
      { name: "Brown Bread", qty: "1 pack", price: 75 },
      { name: "Natural Honey", qty: "1 jar", price: 350 },
      { name: "Organic Tomatoes", qty: "2 kg", price: 225 },
    ],
  },
  {
    id: "#FF-1026", customer: "Nusrat Jahan", items: 2, total: 460, payment: "Paid", status: "Delivered",
    lines: [
      { name: "Sweet Strawberries", qty: "1 box", price: 220 },
      { name: "Fresh Orange Juice", qty: "1+ litre", price: 240 },
    ],
  },
  {
    id: "#FF-1025", customer: "Rafi Islam", items: 4, total: 980, payment: "Paid", status: "Confirmed",
    lines: [
      { name: "Fresh Broccoli", qty: "2 × 500 g", price: 240 },
      { name: "Farm Fresh Milk", qty: "3 litres", price: 300 },
      { name: "Organic Spinach", qty: "3 bundles", price: 270 },
      { name: "Brown Bread", qty: "2 packs", price: 170 },
    ],
  },
  {
    id: "#FF-1024", customer: "Ayesha Rahman", items: 1, total: 320, payment: "COD", status: "Out for Delivery",
    lines: [{ name: "Premium Avocado", qty: "4 pieces", price: 320 }],
  },
];

export interface LowStockItem {
  name: string;
  remaining: string;
  min: number;
  severity: "Critical" | "Low";
}

export const LOW_STOCK: LowStockItem[] = [
  { name: "Farm Fresh Milk", remaining: "3L left", min: 12, severity: "Critical" },
  { name: "Fresh Strawberries", remaining: "4 boxes remaining", min: 15, severity: "Critical" },
  { name: "Organic Spinach", remaining: "6 bundles remaining", min: 15, severity: "Low" },
  { name: "Premium Avocado", remaining: "5 pieces remaining", min: 12, severity: "Low" },
];

export interface TopProduct {
  name: string;
  revenue: number;
  sold: number;
}

export const TOP_SELLING: TopProduct[] = [
  { name: "Premium Avocado", revenue: 10080, sold: 36 },
  { name: "Fresh Red Apples", revenue: 9240, sold: 42 },
  { name: "Fresh Strawberries", revenue: 6160, sold: 28 },
  { name: "Farm Fresh Milk", revenue: 3100, sold: 31 },
  { name: "Organic Spinach", revenue: 1440, sold: 24 },
];

export interface StoreActivityItem {
  title: string;
  detail: string;
  time: string;
}

export const STORE_ACTIVITY: StoreActivityItem[] = [
  { title: "New order received", detail: "Order #FF-1028 from Sarah Ahmed (৳850)", time: "4m ago" },
  { title: "Order status updated", detail: "Order #FF-1027 marked as Preparing", time: "16m ago" },
  { title: "Product stock running low", detail: "Farm Fresh Milk dropped to 3 litres remaining", time: "42m ago" },
  { title: "Product successfully updated", detail: "Organic Tomatoes stock & pricing synced", time: "2h ago" },
];

/* ---- Add Product form taxonomies (from the Stitch form) ---- */

export const PRODUCT_CATEGORIES: Record<string, string[]> = {
  Fruits: ["Exotic & Imported Fruits", "Seasonal Local Fruits", "Berries & Grapes"],
  Vegetables: ["Leafy Greens", "Root Vegetables", "Fresh Herbs"],
  "Dairy & Eggs": ["Milk & Yogurt", "Eggs", "Cheese & Butter"],
  Bakery: ["Breads & Buns", "Cakes & Pastries"],
  Beverages: ["Juices", "Tea & Coffee"],
  Pantry: ["Rice & Grains", "Oils & Spices", "Honey & Preserves"],
};

export const PRODUCT_UNITS = ["kg", "gram", "litre", "ml", "piece", "bundle", "box", "pack", "jar"] as const;

export const ORGANIC_OPTIONS = ["", "Certified Organic", "Pesticide-Free", "Conventional"] as const;

/* ---- My Store form taxonomies ---- */

export const STORE_CATEGORIES = [
  "Organic & Fresh Groceries",
  "Supermarket & Daily Essentials",
  "Farm Produce & Dairy",
  "Bakery & Specialty Foods",
] as const;

export const DIVISIONS = ["Dhaka", "Chattogram", "Sylhet", "Rajshahi", "Khulna"] as const;

export const PREP_TIMES = ["15–20 mins", "20–30 mins", "30–45 mins", "45–60 mins"] as const;

export const DELIVERY_MODES = ["Local Delivery & Pickup", "Local Delivery Only", "Store Pickup Only"] as const;

export interface DayHours {
  day: string;
  open: string;
  close: string;
  closed: boolean;
}

export const DEFAULT_HOURS: DayHours[] = [
  { day: "Monday", open: "08:00", close: "22:00", closed: false },
  { day: "Tuesday", open: "08:00", close: "22:00", closed: false },
  { day: "Wednesday", open: "08:00", close: "22:00", closed: false },
  { day: "Thursday", open: "08:00", close: "22:00", closed: false },
  { day: "Friday", open: "08:00", close: "22:00", closed: false },
  { day: "Saturday", open: "08:00", close: "22:00", closed: false },
  { day: "Sunday", open: "08:00", close: "22:00", closed: false },
];

/* ---- Products & Inventory (freshfly_store_manager_products_inventory.html) ---- */

export type ManagerProductStatus = "Published" | "Unavailable";
export type ManagerStockLevel = "In Stock" | "Low Stock" | "Out of Stock";

export interface ManagerProduct {
  id: string; // route param — SKU, e.g. FF-STR-001
  name: string;
  sku: string;
  category: string;
  subcategory: string;
  price: number;
  oldPrice?: number;
  stock: number;
  unit: string;
  threshold: number;
  status: ManagerProductStatus;
  stockLevel: ManagerStockLevel;
  image: string;
  addedAt: number;
  brand?: string;
  shortDesc?: string;
  fullDesc?: string;
  origin?: string;
  organic?: string;
  freshness?: string;
  expiry?: string;
  storage?: string;
  tags?: string;
}

const pimg = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=640&q=70`;

export const MANAGER_PRODUCTS: ManagerProduct[] = [
  {
    id: "FF-STR-001", name: "Fresh Premium Strawberries", sku: "FF-STR-001", category: "Fruits",
    subcategory: "Berries & Grapes", price: 280, oldPrice: 320, stock: 24, unit: "box", threshold: 10,
    status: "Published", stockLevel: "In Stock", image: pimg("photo-1464965911861-746a04b4bca6"), addedAt: 6,
    brand: "Fresh Mart Farm", shortDesc: "Hand-picked premium strawberries, naturally sweet and fragrant.",
    fullDesc: "Grown in cool highland beds and picked at peak ripeness each morning. Firm texture and natural sweetness ideal for desserts, smoothies, and breakfast bowls.",
    origin: "Bandarban Highland Farms", organic: "Certified Organic", freshness: "Picked this morning",
    expiry: "Best within 3 days of delivery", storage: "Keep refrigerated, do not wash until ready to eat", tags: "strawberries, berries, fresh-produce",
  },
  { id: "FF-APL-006", name: "Fresh Red Apples", sku: "FF-APL-006", category: "Fruits", subcategory: "Seasonal Local Fruits", price: 220, stock: 4, unit: "kg", threshold: 10, status: "Published", stockLevel: "Low Stock", image: pimg("photo-1560806887-1e4cd0b6cbd6"), addedAt: 5 },
  { id: "FF-MLK-003", name: "Farm Fresh Milk", sku: "FF-MLK-003", category: "Dairy & Eggs", subcategory: "Milk & Yogurt", price: 85, stock: 0, unit: "litre", threshold: 12, status: "Published", stockLevel: "Out of Stock", image: pimg("photo-1550583724-b2692b85b150"), addedAt: 4 },
  { id: "FF-SPN-008", name: "Organic Spinach", sku: "FF-SPN-008", category: "Vegetables", subcategory: "Leafy Greens", price: 90, stock: 6, unit: "bundle", threshold: 15, status: "Published", stockLevel: "Low Stock", image: pimg("photo-1576045057995-568f588f82fb"), addedAt: 3 },
  { id: "FF-TMT-002", name: "Organic Tomatoes", sku: "FF-TMT-002", category: "Vegetables", subcategory: "Root Vegetables", price: 90, oldPrice: 120, stock: 38, unit: "kg", threshold: 10, status: "Published", stockLevel: "In Stock", image: pimg("photo-1546094096-0df4caca3379"), addedAt: 2 },
  { id: "FF-EGG-011", name: "Premium Eggs", sku: "FF-EGG-011", category: "Dairy & Eggs", subcategory: "Eggs", price: 150, stock: 52, unit: "pack", threshold: 10, status: "Unavailable", stockLevel: "In Stock", image: pimg("photo-1582722872445-44dc5f7e3c8f"), addedAt: 1 },
];

export const INVENTORY_ALERTS = [
  { name: "Farm Fresh Milk", sku: "FF-MLK-003", detail: "0 litres remaining", severity: "Out" as const, action: "Restock" },
  { name: "Fresh Red Apples", sku: "FF-APL-006", detail: "4 kg remaining", severity: "Low" as const, action: "Update" },
  { name: "Organic Spinach", sku: "FF-SPN-008", detail: "6 bundles remaining", severity: "Low" as const, action: "Update" },
];

export const STOCK_ADJUST_REASONS = ["New delivery received", "Damaged / Spoiled", "Manual inventory audit"] as const;

/* ---- Manage Orders + Order Details Fulfilment ---- */

export type FulfilmentStatus =
  | "Pending" | "Confirmed" | "Preparing" | "Ready for Delivery" | "Out for Delivery" | "Delivered" | "Cancelled";

export const FULFILMENT_FLOW: FulfilmentStatus[] = [
  "Pending", "Confirmed", "Preparing", "Ready for Delivery", "Out for Delivery", "Delivered",
];

/** Only the next valid transition is ever offered — no arbitrary status jumps. */
export function nextFulfilmentStep(s: FulfilmentStatus): FulfilmentStatus | null {
  const i = FULFILMENT_FLOW.indexOf(s);
  return i >= 0 && i < FULFILMENT_FLOW.length - 1 ? FULFILMENT_FLOW[i + 1] : null;
}

export interface ManagerOrderLine { name: string; sku: string; qty: string; qtyNum: number; unitPrice: number }

export interface ManagerOrderFull {
  id: string; customer: string; phone: string; email: string; address: string; instructions: string;
  placedAt: string; dateLabel: string; method: "SSLCommerz" | "COD";
  paymentStatus: "Paid" | "Unpaid" | "Refund Pending";
  status: FulfilmentStatus; items: number; total: number; subtotal: number; deliveryFee: number; discount: number;
  txnId?: string; lines: ManagerOrderLine[]; timeline: { label: string; time: string }[];
  notes: { text: string; author: string; time: string }[];
}

export const MANAGER_ORDERS: ManagerOrderFull[] = [
  {
    id: "FF-1028", customer: "Sarah Ahmed", phone: "+880 1711-000102", email: "sarah.ahmed@example.com",
    address: "House 14, Road 6, Dhanmondi, Dhaka 1205", instructions: "Please call upon arrival at the main gate.",
    placedAt: "Dec 20, 2026 at 10:42 AM", dateLabel: "Dec 20, 2026", method: "SSLCommerz", paymentStatus: "Paid",
    status: "Pending", items: 3, total: 850, subtotal: 820, deliveryFee: 50, discount: 20, txnId: "TXN-SSL-894201A",
    lines: [
      { name: "Fresh Strawberries", sku: "FF-STR-014", qty: "2 boxes", qtyNum: 2, unitPrice: 280 },
      { name: "Organic Spinach", sku: "FF-SPN-008", qty: "1 bundle", qtyNum: 1, unitPrice: 90 },
      { name: "Farm Fresh Milk", sku: "FF-MLK-003", qty: "2 litres", qtyNum: 2, unitPrice: 85 },
    ],
    timeline: [{ label: "Order placed", time: "Dec 20, 10:42 AM" }],
    notes: [{ text: "Pack strawberries on top of the crate to avoid bruising.", author: "Alex Morgan", time: "Dec 20, 10:45 AM" }],
  },
  {
    id: "FF-1027", customer: "Tanvir Hasan", phone: "+880 1711-000127", email: "tanvir.hasan@example.com",
    address: "House 8, Road 3, Mirpur, Dhaka 1216", instructions: "Call before dispatch if any item is unavailable.",
    placedAt: "Dec 20, 2026 at 09:50 AM", dateLabel: "Dec 20, 2026", method: "COD", paymentStatus: "Unpaid",
    status: "Preparing", items: 5, total: 1240, subtotal: 1190, deliveryFee: 50, discount: 0,
    lines: [
      { name: "Fresh Red Apples", sku: "FF-APL-006", qty: "2 kg", qtyNum: 2, unitPrice: 220 },
      { name: "Premium Eggs", sku: "FF-EGG-011", qty: "12 pcs", qtyNum: 12, unitPrice: 150 },
      { name: "Brown Bread", sku: "FF-BRD-004", qty: "1 pack", qtyNum: 1, unitPrice: 75 },
      { name: "Natural Honey", sku: "FF-HNY-009", qty: "1 jar", qtyNum: 1, unitPrice: 350 },
      { name: "Organic Tomatoes", sku: "FF-TMT-002", qty: "2 kg", qtyNum: 2, unitPrice: 225 },
    ],
    timeline: [
      { label: "Order placed", time: "Dec 20, 08:12 AM" },
      { label: "Confirmed", time: "Dec 20, 09:05 AM" },
      { label: "Preparation started", time: "Dec 20, 09:50 AM" },
    ],
    notes: [],
  },
  {
    id: "FF-1026", customer: "Nusrat Jahan", phone: "+880 1711-000126", email: "nusrat.jahan@example.com",
    address: "Flat 5B, Banani, Dhaka 1213", instructions: "Leave at reception if customer is unavailable.",
    placedAt: "Dec 20, 2026 at 08:30 AM", dateLabel: "Dec 20, 2026", method: "SSLCommerz", paymentStatus: "Paid",
    status: "Delivered", items: 2, total: 460, subtotal: 410, deliveryFee: 50, discount: 0, txnId: "TXN-SSL-894118C",
    lines: [
      { name: "Sweet Strawberries", sku: "FF-STR-001", qty: "1 box", qtyNum: 1, unitPrice: 220 },
      { name: "Fresh Orange Juice", sku: "FF-JUI-007", qty: "1 litre", qtyNum: 1, unitPrice: 240 },
    ],
    timeline: [
      { label: "Order placed", time: "Dec 20, 08:30 AM" },
      { label: "Confirmed", time: "Dec 20, 08:41 AM" },
      { label: "Preparing", time: "Dec 20, 09:02 AM" },
      { label: "Out for Delivery", time: "Dec 20, 09:40 AM" },
      { label: "Delivered", time: "Dec 20, 10:05 AM" },
    ],
    notes: [],
  },
  {
    id: "FF-1025", customer: "Rafi Islam", phone: "+880 1711-000125", email: "rafi.islam@example.com",
    address: "House 22, Road 11, Uttara, Dhaka 1230", instructions: "",
    placedAt: "Dec 20, 2026 at 10:15 AM", dateLabel: "Dec 20, 2026", method: "SSLCommerz", paymentStatus: "Paid",
    status: "Confirmed", items: 4, total: 980, subtotal: 930, deliveryFee: 50, discount: 0, txnId: "TXN-SSL-894077B",
    lines: [
      { name: "Fresh Broccoli", sku: "FF-BRO-005", qty: "2 × 500 g", qtyNum: 2, unitPrice: 120 },
      { name: "Farm Fresh Milk", sku: "FF-MLK-003", qty: "3 litres", qtyNum: 3, unitPrice: 100 },
      { name: "Organic Spinach", sku: "FF-SPN-008", qty: "3 bundles", qtyNum: 3, unitPrice: 90 },
      { name: "Brown Bread", sku: "FF-BRD-004", qty: "2 packs", qtyNum: 2, unitPrice: 85 },
    ],
    timeline: [
      { label: "Order placed", time: "Dec 20, 09:58 AM" },
      { label: "Confirmed", time: "Dec 20, 10:15 AM" },
    ],
    notes: [],
  },
  {
    id: "FF-1024", customer: "Ayesha Rahman", phone: "+880 1711-000124", email: "ayesha.rahman@example.com",
    address: "House 3, Road 5, Gulshan, Dhaka 1212", instructions: "Fragile — keep avocados upright.",
    placedAt: "Dec 20, 2026 at 09:18 AM", dateLabel: "Dec 20, 2026", method: "COD", paymentStatus: "Unpaid",
    status: "Out for Delivery", items: 1, total: 320, subtotal: 270, deliveryFee: 50, discount: 0,
    lines: [{ name: "Premium Avocado", sku: "FF-AVO-042", qty: "4 pieces", qtyNum: 4, unitPrice: 80 }],
    timeline: [
      { label: "Order placed", time: "Dec 20, 08:47 AM" },
      { label: "Confirmed", time: "Dec 20, 09:02 AM" },
      { label: "Out for Delivery", time: "Dec 20, 09:18 AM" },
    ],
    notes: [],
  },
  {
    id: "FF-1023", customer: "Jamil Chowdhury", phone: "+880 1711-000123", email: "jamil.chowdhury@example.com",
    address: "House 17, Road 2, Mohammadpur, Dhaka 1207", instructions: "",
    placedAt: "Dec 20, 2026 at 08:40 AM", dateLabel: "Dec 20, 2026", method: "SSLCommerz", paymentStatus: "Refund Pending",
    status: "Cancelled", items: 3, total: 690, subtotal: 640, deliveryFee: 50, discount: 0, txnId: "TXN-SSL-893901D",
    lines: [
      { name: "Farm Fresh Milk", sku: "FF-MLK-003", qty: "2 litres", qtyNum: 2, unitPrice: 100 },
      { name: "Premium Eggs", sku: "FF-EGG-011", qty: "1 pack", qtyNum: 1, unitPrice: 150 },
      { name: "Brown Bread", sku: "FF-BRD-004", qty: "2 packs", qtyNum: 2, unitPrice: 145 },
    ],
    timeline: [
      { label: "Order placed", time: "Dec 20, 08:05 AM" },
      { label: "Cancelled (refund pending)", time: "Dec 20, 08:40 AM" },
    ],
    notes: [],
  },
  {
    id: "FF-1022", customer: "Farhana Akter", phone: "+880 1711-000122", email: "farhana.akter@example.com",
    address: "House 9, Road 14, Wari, Dhaka 1203", instructions: "",
    placedAt: "Dec 19, 2026 at 06:22 PM", dateLabel: "Dec 19, 2026", method: "COD", paymentStatus: "Unpaid",
    status: "Delivered", items: 2, total: 540, subtotal: 490, deliveryFee: 50, discount: 0,
    lines: [
      { name: "Fresh Hass Avocado", sku: "FF-AVO-042", qty: "2 kg", qtyNum: 2, unitPrice: 180 },
      { name: "Organic Spinach", sku: "FF-SPN-008", qty: "2 bundles", qtyNum: 2, unitPrice: 90 },
    ],
    timeline: [{ label: "Delivered", time: "Dec 19, 07:10 PM" }],
    notes: [],
  },
];

export const ORDER_ACTIVITY = [
  { title: "New order received from Sarah Ahmed", ref: "#FF-1028", time: "10:42 AM" },
  { title: "Order confirmed", ref: "#FF-1025", time: "10:15 AM" },
  { title: "Preparation started", ref: "#FF-1027", time: "09:50 AM" },
  { title: "Order marked ready for delivery", ref: "#FF-1024", time: "09:18 AM" },
  { title: "Order cancelled (refund pending)", ref: "#FF-1023", time: "08:40 AM" },
];

export const CANCELLATION_REASONS = [
  "Customer cancellation (requested by buyer)",
  "Manager-initiated cancellation (items unavailable)",
  "Payment-related issue (verification failed / mismatch)",
] as const;

/* ---- Sales & Transactions (freshfly_store_manager_sales_transactions.html) ---- */

export type TxnStatus = "Paid" | "Unpaid" | "Pending Collection" | "Refund Initiated" | "Failed";

export interface ManagerTransaction {
  id: string; orderId: string; customer: string; dateLabel: string; sortKey: number;
  method: "SSLCommerz" | "COD"; amount: number; status: TxnStatus; gatewayRef?: string;
}

export const MANAGER_TRANSACTIONS: ManagerTransaction[] = [
  { id: "TXN-10028", orderId: "FF-1028", customer: "Sarah Ahmed", dateLabel: "20 Dec 2026", sortKey: 7, method: "SSLCommerz", amount: 850, status: "Paid", gatewayRef: "SSL-894201A" },
  { id: "TXN-10027", orderId: "FF-1027", customer: "Tanvir Hasan", dateLabel: "20 Dec 2026", sortKey: 6, method: "COD", amount: 1240, status: "Pending Collection" },
  { id: "TXN-10026", orderId: "FF-1026", customer: "Nusrat Jahan", dateLabel: "20 Dec 2026", sortKey: 5, method: "SSLCommerz", amount: 460, status: "Paid", gatewayRef: "SSL-894118C" },
  { id: "TXN-10025", orderId: "FF-1025", customer: "Rafi Islam", dateLabel: "20 Dec 2026", sortKey: 4, method: "SSLCommerz", amount: 980, status: "Paid", gatewayRef: "SSL-894077B" },
  { id: "TXN-10024", orderId: "FF-1024", customer: "Ayesha Rahman", dateLabel: "20 Dec 2026", sortKey: 3, method: "COD", amount: 320, status: "Pending Collection" },
  { id: "TXN-10023", orderId: "FF-1023", customer: "Jamil Chowdhury", dateLabel: "20 Dec 2026", sortKey: 2, method: "SSLCommerz", amount: 690, status: "Refund Initiated", gatewayRef: "SSL-893901D" },
  { id: "TXN-10022", orderId: "FF-1022", customer: "Farhana Akter", dateLabel: "19 Dec 2026", sortKey: 1, method: "COD", amount: 540, status: "Failed" },
];

export const SALES_SUMMARY = [
  { label: "Total Sales", value: 184500, hint: "Gross order value for the selected period." },
  { label: "Completed Payments", value: 142800, hint: "Verified successful online payments." },
  { label: "Cash on Delivery", value: 32500, hint: "COD order value, not necessarily collected cash." },
  { label: "Pending Payments", value: 9200, hint: "Payments awaiting confirmation or collection." },
] as const;

export const PAYMENT_BREAKDOWN = [
  { label: "SSLCommerz", txns: 92, pct: 59.6, amount: 110000, barClass: "bg-brand" },
  { label: "Cash on Delivery", txns: 41, pct: 28.2, amount: 52000, barClass: "bg-accent" },
  { label: "Other supported methods", txns: 18, pct: 12.2, amount: 22500, barClass: "bg-forest" },
] as const;

/** 7-day gross vs verified-receipts series (BDT) for the sales chart. */
export const SALES_CHART_7: { label: string; gross: number; verified: number }[] = [
  { label: "14 Dec", gross: 18200, verified: 14400 },
  { label: "15 Dec", gross: 21900, verified: 17800 },
  { label: "16 Dec", gross: 26400, verified: 20100 },
  { label: "17 Dec", gross: 24100, verified: 19200 },
  { label: "18 Dec", gross: 30800, verified: 25400 },
  { label: "19 Dec", gross: 33700, verified: 27900 },
  { label: "20 Dec", gross: 29400, verified: 18000 },
];

/* ---- Help & Support Centre (freshfly_store_manager_help_support_center.html) ---- */

export const HELP_TOPICS = [
  "All Topics", "Store Management", "Products & Inventory", "Orders & Delivery", "Sales & Payments", "Account & Security",
] as const;

export interface HelpFaq { question: string; topic: string; answer: string }

export const HELP_FAQS: HelpFaq[] = [
  { question: "How do I update my store information?", topic: "Store Management", answer: "Open My Store from the left sidebar to edit your store name, description, pickup address, operating hours, and temporary availability status. Save your changes at the bottom of the form to update your live storefront listing." },
  { question: "How can I add or edit a product?", topic: "Products & Inventory", answer: "Select Add Product in the sidebar to create a new listing with pricing, unit weight, category, and stock count. To update an existing item, open Products and choose Edit on any catalogue row." },
  { question: "How do I manage low-stock products?", topic: "Products & Inventory", answer: "In Products, filter by the Low Stock or Out of Stock tabs to review items below your threshold. You can adjust stock quantities directly or temporarily toggle visibility off until fresh inventory arrives." },
  { question: "How can I update an order status?", topic: "Orders & Delivery", answer: "Navigate to Manage Orders and open any order to view its fulfilment workspace. From there, you can move orders through Pending, Confirmed, Preparing, Ready for Delivery, and Out for Delivery — only the next valid step is enabled." },
  { question: "Where can I see my sales and transactions?", topic: "Sales & Payments", answer: "Open Sales & Transactions to review gross revenue, net payouts, payment method breakdowns, and individual transaction records filterable by date range and settlement status." },
  { question: "How do SSLCommerz payments appear in my transactions?", topic: "Sales & Payments", answer: "Online card, mobile banking, and wallet checkouts processed via SSLCommerz appear in your Sales & Transactions ledger with their gateway reference ID, settlement status, and platform fee deduction." },
  { question: "What should I do if a customer cancels an order?", topic: "Orders & Delivery", answer: "If a cancellation occurs before dispatch, stop packing immediately and verify the order status in Manage Orders. Stock levels are automatically restored for cancelled items; if an order was already handed to a rider, submit a support request with the Order ID." },
  { question: "How can I contact FreshFly support?", topic: "Account & Security", answer: "Use the Contact Support form below to submit a ticket with your category, optional Order ID, and any relevant screenshots or documents. You can track all submitted requests and replies in the My Support Requests panel." },
];

export interface SupportTicket { id: string; subject: string; category: string; status: string; updated: string }

export const INITIAL_TICKETS: SupportTicket[] = [
  { id: "TKT-4092", subject: "SSLCommerz refund for order FF-1023 still pending", category: "Sales & Payments", status: "In Progress", updated: "Today, 11:20 AM" },
  { id: "TKT-4087", subject: "Unable to update stock for Farm Fresh Milk", category: "Products & Inventory", status: "Open", updated: "Yesterday" },
];

/* ---- Account Settings (freshfly_store_manager_account_settings.html) ---- */

export const NOTIFICATION_PREFS = [
  { key: "newOrders", title: "New order notifications", desc: "Alert when a customer places a new order for your store." },
  { key: "cancellations", title: "Order cancellation notifications", desc: "Notify immediately when an order is cancelled or flagged." },
  { key: "lowStock", title: "Low-stock alerts", desc: "Alert when product inventory drops below threshold." },
  { key: "payments", title: "Payment and transaction updates", desc: "Verified SSLCommerz receipts and refund status updates." },
  { key: "messages", title: "Customer support messages", desc: "Direct customer inquiries routed to your store." },
  { key: "promos", title: "Promotional and product updates", desc: "FreshFly platform feature announcements and merchant tips." },
] as const;

export type NotificationKey = (typeof NOTIFICATION_PREFS)[number]["key"];

export const ACTIVE_SESSIONS = [
  { id: "s1", device: "Chrome on macOS", location: "Dhaka, Bangladesh", when: "Active now", current: true },
  { id: "s2", device: "Safari on iPhone", location: "Dhaka, Bangladesh", when: "2 hours ago", current: false },
] as const;
