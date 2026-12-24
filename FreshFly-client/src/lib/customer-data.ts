/**
 * Phase-1 customer-area data + pricing (Cart / Checkout / Dashboard /
 * Order Confirmation, from the approved Stitch HTML in /stitch).
 * Isolated here like shop-data.ts: swap for REST calls later
 * (TODO phase-2: GET /api/orders, POST /api/orders, SSLCommerz init —
 * server stays source of truth for pricing/payment verification).
 */
import { PRODUCTS, type Product } from "./shop-data";

/* ---------- pricing ---------- */

export const DELIVERY_FEES = { standard: 40, express: 90 } as const;
export type DeliveryMethod = keyof typeof DELIVERY_FEES;

export const COUPONS: Record<string, number> = { FRESH10: 0.1 }; // code -> fraction off subtotal

export interface CartLine {
  product: Product;
  quantity: number;
}

export interface OrderTotals {
  subtotal: number;
  deliveryFee: number;
  discount: number;
  couponDiscount: number;
  total: number;
  itemCount: number;
}

/** Pure totals — used identically by Cart, Checkout and Confirmation. */
export function computeTotals(
  lines: CartLine[],
  opts: { deliveryMethod?: DeliveryMethod; couponCode?: string } = {},
): OrderTotals {
  const subtotal = lines.reduce((s, l) => s + l.product.price * l.quantity, 0);
  const itemCount = lines.reduce((s, l) => s + l.quantity, 0);
  const deliveryFee = itemCount === 0 ? 0 : DELIVERY_FEES[opts.deliveryMethod ?? "standard"];
  const pct = opts.couponCode ? COUPONS[opts.couponCode.toUpperCase()] : undefined;
  const couponDiscount = pct ? Math.round(subtotal * pct) : 0;
  return {
    subtotal,
    deliveryFee,
    discount: 0,
    couponDiscount,
    total: subtotal + deliveryFee - couponDiscount,
    itemCount,
  };
}

/** Resolve cart-context items ({productId: qty}) against the catalogue. */
export function linesFromCart(items: Record<string, number>): CartLine[] {
  return Object.entries(items)
    .map(([id, quantity]) => {
      const product = PRODUCTS.find((p) => p.id === id);
      return product && quantity > 0 ? { product, quantity } : null;
    })
    .filter((l): l is CartLine => l !== null);
}

/** Bangladesh mobile: 01xxxxxxxxx / 8801xxxxxxxxx / +8801xxxxxxxxx */
export const BD_PHONE = /^(\+880|880)?1[3-9]\d{8}$/;
export const isValidBdPhone = (v: string) => BD_PHONE.test(v.replace(/[\s-]/g, ""));

export const SAVED_ADDRESS = {
  name: "",
  phone: "",
  email: "",
  street: "House 12, Road 7",
  apartment: "Floor 3",
  area: "Dhanmondi",
  city: "Dhaka",
  postalCode: "1205",
  instructions: "Please call upon arrival at the main gate.",
} as const;

export const CITIES = ["Dhaka", "Chattogram", "Sylhet", "Rajshahi", "Khulna"] as const;

/* ---------- dashboard / orders (mock) ---------- */

export type OrderStatus = "Processing" | "Confirmed" | "Shipped" | "Delivered" | "Cancelled";
export type PaymentStatus = "Paid" | "Unpaid" | "Pending" | "Refunded";

export interface OrderLine {
  /** Catalogue id when this snapshot line maps to a current product (powers Buy Again). */
  productId?: string;
  name: string;
  category: string;
  unit: string;
  price: number;
  quantity: number;
  image: string;
}

export type MilestoneState = "completed" | "current" | "upcoming";

export interface OrderMilestone {
  label: string;
  time: string;
  state: MilestoneState;
}

export interface OrderActivity {
  title: string;
  time: string;
  description: string;
}

export interface OrderPaymentDetail {
  method: string;
  gateway?: string;
  transactionRef?: string;
  date?: string;
  note?: string;
}

export interface CustomerOrder {
  id: string;
  date: string;
  /** ISO-ish sort key for date-range filtering ("2026-12-19T10:15"). */
  placedAt: string;
  itemCount: number;
  total: number;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  address: string;
  lines: OrderLine[];
  subtotal: number;
  deliveryFee: number;
  /** e.g. "Standard Delivery" / "Express Delivery" — fee label on summaries. */
  deliveryFeeLabel: string;
  discount: number;
  couponDiscount: number;
  couponCode?: string;
  recipientName: string;
  recipientPhone: string;
  deliveryMethod: string;
  deliveryWindow: string;
  instructions: string;
  summary: string;
  trackingNote?: string;
  paymentDetail: OrderPaymentDetail;
  milestones: OrderMilestone[];
  activities: OrderActivity[];
}

const imgById = (id: string) => PRODUCTS.find((p) => p.id === id)?.image ?? "";
const line = (
  productId: string,
  name: string,
  category: string,
  unit: string,
  price: number,
  quantity: number,
): OrderLine => ({ productId, name, category, unit, price, quantity, image: imgById(productId) });

const ADDR = "House 138/4, Road 71, Gulshan-2, Dhaka 1212";
const RECIPIENT = { recipientName: "Alex Morgan", recipientPhone: "+880 1711-234567" };
const INSTRUCTIONS = "Call on arrival at main gate. Leave with security if unavailable.";

const DELIVERED_MILESTONES: OrderMilestone[] = [
  { label: "Order Placed", time: "19 Dec, 10:15 AM", state: "completed" },
  { label: "Order Confirmed", time: "19 Dec, 10:18 AM", state: "completed" },
  { label: "Preparing Your Groceries", time: "19 Dec, 10:42 AM", state: "completed" },
  { label: "Out for Delivery", time: "19 Dec, 11:25 AM", state: "completed" },
  { label: "Delivered", time: "19 Dec, 12:04 PM", state: "completed" },
];

// Amounts normalised to ৳. Totals are internally consistent
// (subtotal + deliveryFee - discount - couponDiscount = total) even where
// the source Stitch screens disagreed with each other.
// Amounts normalised to ৳ (the Stitch dashboard mixed $ into an otherwise-৳ flow).
export const CUSTOMER_ORDERS: CustomerOrder[] = [
  {
    id: "#FF-2026-1042",
    date: "19 Dec 2026, 10:15 AM",
    placedAt: "2026-12-19T10:15",
    itemCount: 6,
    total: 860,
    paymentMethod: "SSLCommerz",
    paymentStatus: "Paid",
    status: "Delivered",
    address: ADDR,
    lines: [
      line("strawberries", "Fresh Strawberries", "Fresh Fruits", "500g punnet", 280, 1),
      line("spinach", "Organic Spinach", "Leafy Vegetables", "250g pack", 80, 2),
      line("milk", "Whole Milk", "Dairy & Eggs", "1 Liter", 140, 2),
      line("avocado", "Hass Avocado", "Fresh Fruits", "2 pcs (320g)", 260, 1),
    ],
    subtotal: 980,
    deliveryFee: 40,
    deliveryFeeLabel: "Delivery Fee",
    discount: 80,
    couponDiscount: 80,
    couponCode: "FRESH10",
    ...RECIPIENT,
    deliveryMethod: "Standard Same-Day Delivery",
    deliveryWindow: "19 Dec 2026, 11:30 AM – 12:30 PM",
    instructions: INSTRUCTIONS,
    summary: "Fresh Strawberries, Organic Spinach",
    paymentDetail: { method: "Visa •••• 4821", gateway: "SSLCommerz", transactionRef: "SSL-20261219-88412", date: "19 Dec 2026, 10:18 AM" },
    milestones: DELIVERED_MILESTONES,
    activities: [
      { title: "Delivery completed at Gulshan-2", time: "19 Dec 2026, 12:04 PM", description: "Handed directly to recipient at main gate." },
      { title: "Order dispatched from Banani Cold Hub", time: "19 Dec 2026, 11:25 AM", description: "Packed in insulated produce crate for temperature-safe delivery." },
      { title: "Groceries picked and quality checked", time: "19 Dec 2026, 10:42 AM", description: "All 6 items verified in stock with no substitutions." },
      { title: "Order confirmed & payment verified", time: "19 Dec 2026, 10:18 AM", description: "SSLCommerz confirmed payment of ৳860." },
      { title: "Order placed", time: "19 Dec 2026, 10:15 AM", description: "Submitted via FreshFly Web Checkout." },
    ],
  },
  {
    id: "#FF-2026-1041",
    date: "18 Dec 2026, 04:40 PM",
    placedAt: "2026-12-18T16:40",
    itemCount: 3,
    total: 640,
    paymentMethod: "Cash on Delivery",
    paymentStatus: "Unpaid",
    status: "Shipped",
    address: ADDR,
    lines: [
      line("avocado", "Fresh Hass Avocados", "Fresh Fruits", "2 pcs", 260, 1),
      line("eggs", "Farm Fresh Eggs", "Dairy & Eggs", "12 pcs", 150, 1),
      line("bread", "Artisan Sourdough", "Bakery", "1 loaf", 140, 1),
    ],
    subtotal: 550,
    deliveryFee: 90,
    deliveryFeeLabel: "Express Delivery",
    discount: 0,
    couponDiscount: 0,
    ...RECIPIENT,
    deliveryMethod: "Express 45-min Delivery",
    deliveryWindow: "18 Dec 2026, 05:15 PM – 05:45 PM",
    instructions: INSTRUCTIONS,
    summary: "Hass Avocados, Farm Fresh Eggs",
    trackingNote: "Out for delivery · Rider Rahim (+880 1711-000234) — estimated arrival 15–20 mins.",
    paymentDetail: { method: "Cash on Delivery", note: "Pay at doorstep" },
    milestones: [
      { label: "Order Placed", time: "18 Dec, 04:40 PM", state: "completed" },
      { label: "Order Confirmed", time: "18 Dec, 04:44 PM", state: "completed" },
      { label: "Preparing Your Groceries", time: "18 Dec, 05:02 PM", state: "completed" },
      { label: "Out for Delivery", time: "18 Dec, 05:20 PM", state: "current" },
      { label: "Delivered", time: "Not yet", state: "upcoming" },
    ],
    activities: [
      { title: "Out for delivery", time: "18 Dec 2026, 05:20 PM", description: "Rider Rahim is on the way. Estimated arrival in 15–20 mins." },
      { title: "Order dispatched from Banani Cold Hub", time: "18 Dec 2026, 05:10 PM", description: "Packed in insulated produce crate for temperature-safe delivery." },
      { title: "Order placed", time: "18 Dec 2026, 04:40 PM", description: "Cash on Delivery selected at checkout — ৳640 due on delivery." },
    ],
  },
  {
    id: "#FF-2026-1040",
    date: "17 Dec 2026, 09:30 AM",
    placedAt: "2026-12-17T09:30",
    itemCount: 3,
    total: 420,
    paymentMethod: "SSLCommerz",
    paymentStatus: "Pending",
    status: "Processing",
    address: ADDR,
    lines: [
      line("tomatoes", "Cherry Tomatoes", "Vegetables", "250g punnet", 140, 1),
      line("broccoli", "Broccoli", "Vegetables", "500 g", 120, 2),
    ],
    subtotal: 380,
    deliveryFee: 40,
    deliveryFeeLabel: "Delivery Fee",
    discount: 0,
    couponDiscount: 0,
    ...RECIPIENT,
    deliveryMethod: "Standard Same-Day Delivery",
    deliveryWindow: "17 Dec 2026, 12:00 PM – 1:00 PM",
    instructions: INSTRUCTIONS,
    summary: "Cherry Tomatoes, Broccoli",
    trackingNote: "Awaiting payment confirmation from SSLCommerz.",
    paymentDetail: { method: "SSLCommerz", gateway: "SSLCommerz", note: "Payment has not been verified by SSLCommerz yet." },
    milestones: [
      { label: "Order Placed", time: "17 Dec, 09:30 AM", state: "completed" },
      { label: "Order Confirmed", time: "Awaiting payment", state: "current" },
      { label: "Preparing Your Groceries", time: "—", state: "upcoming" },
      { label: "Out for Delivery", time: "—", state: "upcoming" },
      { label: "Delivered", time: "—", state: "upcoming" },
    ],
    activities: [
      { title: "Order placed — payment pending", time: "17 Dec 2026, 09:30 AM", description: "Submitted via FreshFly Web Checkout. Complete SSLCommerz payment to confirm." },
    ],
  },
  {
    id: "#FF-2026-1043",
    date: "15 Dec 2026, 02:10 PM",
    placedAt: "2026-12-15T14:10",
    itemCount: 4,
    total: 780,
    paymentMethod: "bKash (SSLCommerz)",
    paymentStatus: "Paid",
    status: "Confirmed",
    address: ADDR,
    lines: [
      line("orange-juice", "Fresh Orange Juice", "Beverages", "1L", 160, 2),
      line("milk", "Whole Milk", "Dairy & Eggs", "1L", 120, 1),
      line("strawberries", "Fresh Strawberries", "Fresh Fruits", "500g", 280, 1),
    ],
    subtotal: 740,
    deliveryFee: 40,
    deliveryFeeLabel: "Delivery Fee",
    discount: 0,
    couponDiscount: 0,
    ...RECIPIENT,
    deliveryMethod: "Standard Same-Day Delivery",
    deliveryWindow: "15 Dec 2026, 04:00 PM – 05:00 PM",
    instructions: INSTRUCTIONS,
    summary: "Orange Juice, Whole Milk",
    trackingNote: "Quality check complete at Banani Cold Hub — packing in progress.",
    paymentDetail: { method: "bKash (SSLCommerz)", gateway: "SSLCommerz", transactionRef: "9B4K2M11", date: "15 Dec 2026, 02:14 PM" },
    milestones: [
      { label: "Order Placed", time: "15 Dec, 02:10 PM", state: "completed" },
      { label: "Order Confirmed", time: "15 Dec, 02:14 PM", state: "completed" },
      { label: "Preparing Your Groceries", time: "Packing at hub", state: "current" },
      { label: "Out for Delivery", time: "—", state: "upcoming" },
      { label: "Delivered", time: "—", state: "upcoming" },
    ],
    activities: [
      { title: "Quality check complete at Banani Cold Hub", time: "15 Dec 2026, 02:40 PM", description: "All items verified in stock with no substitutions." },
      { title: "Order confirmed & payment verified", time: "15 Dec 2026, 02:14 PM", description: "bKash via SSLCommerz confirmed payment of ৳780 (TrxID 9B4K2M11)." },
      { title: "Order placed", time: "15 Dec 2026, 02:10 PM", description: "Submitted via FreshFly Web Checkout." },
    ],
  },
  {
    id: "#FF-2026-1039",
    date: "10 Dec 2026, 11:20 AM",
    placedAt: "2026-12-10T11:20",
    itemCount: 2,
    total: 290,
    paymentMethod: "SSLCommerz",
    paymentStatus: "Refunded",
    status: "Cancelled",
    address: ADDR,
    lines: [
      line("spinach", "Organic Spinach", "Leafy Vegetables", "250g", 80, 1),
      line("eggs", "Farm Fresh Eggs", "Dairy & Eggs", "12 pcs", 170, 1),
    ],
    subtotal: 250,
    deliveryFee: 40,
    deliveryFeeLabel: "Delivery Fee",
    discount: 0,
    couponDiscount: 0,
    ...RECIPIENT,
    deliveryMethod: "Standard Same-Day Delivery",
    deliveryWindow: "—",
    instructions: INSTRUCTIONS,
    summary: "Organic Spinach, Farm Fresh Eggs",
    trackingNote: "Cancelled by customer. Full refund processed on 11 Dec 2026.",
    paymentDetail: { method: "SSLCommerz", gateway: "SSLCommerz", date: "11 Dec 2026", note: "Full refund of ৳290 credited to card." },
    milestones: [
      { label: "Order Placed", time: "10 Dec, 11:20 AM", state: "completed" },
      { label: "Order Confirmed", time: "10 Dec, 11:24 AM", state: "completed" },
      { label: "Preparing Your Groceries", time: "Cancelled", state: "upcoming" },
      { label: "Out for Delivery", time: "—", state: "upcoming" },
      { label: "Delivered", time: "—", state: "upcoming" },
    ],
    activities: [
      { title: "Order cancelled by customer", time: "10 Dec 2026, 12:05 PM", description: "Cancelled before dispatch from Banani Cold Hub." },
      { title: "Full refund processed", time: "11 Dec 2026", description: "Refund of ৳290 credited to the original card." },
      { title: "Order placed", time: "10 Dec 2026, 11:20 AM", description: "Submitted via FreshFly Web Checkout." },
    ],
  },
];

/** Dashboard "Recent Orders" — same source list as My Orders (Phase-1 mock). */
export const RECENT_ORDERS: CustomerOrder[] = CUSTOMER_ORDERS;

/** Route param is the id without "#", e.g. "FF-2026-1042". */
export const orderRouteId = (id: string) => id.replace(/^#/, "");

export function getCustomerOrder(id: string): CustomerOrder | undefined {
  const wanted = id.replace(/^#/, "").toLowerCase();
  return CUSTOMER_ORDERS.find((o) => orderRouteId(o.id).toLowerCase() === wanted);
}

/** Lifetime order count shown on the dashboard (mock until GET /api/orders). */
export const TOTAL_ORDER_COUNT = 24;

export const ORDER_STATUS_CLASSES: Record<OrderStatus, string> = {
  Processing: "bg-amber-100 text-amber-800",
  Confirmed: "bg-blue-100 text-blue-800",
  Shipped: "bg-violet-100 text-violet-800",
  Delivered: "bg-green-100 text-green-800",
  Cancelled: "bg-red-100 text-red-800",
};

export const PAYMENT_STATUS_CLASSES: Record<PaymentStatus, string> = {
  Paid: "bg-green-100 text-green-800",
  Unpaid: "bg-amber-100 text-amber-800",
  Pending: "bg-amber-100 text-amber-800",
  Refunded: "bg-red-100 text-red-800",
};

/* ---------- profile / addresses (mock) ---------- */

export interface SavedAddress {
  id: string;
  label: "Home" | "Office" | "Other";
  recipientName: string;
  phone: string;
  division: string;
  district: string;
  area: string;
  street: string;
  postalCode: string;
}

export const DEFAULT_ADDRESSES: SavedAddress[] = [
  { id: "addr-home", label: "Home", recipientName: "Alex Morgan", phone: "+880 1711-234567", division: "Dhaka", district: "Dhaka", area: "Gulshan-2", street: "House 138/4, Road 71", postalCode: "1212" },
  { id: "addr-office", label: "Office", recipientName: "Alex Morgan", phone: "+880 1711-234567", division: "Dhaka", district: "Dhaka", area: "Gulshan Circle 1", street: "Level 6, Navana Tower", postalCode: "1212" },
];

export const formatAddress = (a: SavedAddress) =>
  `${a.street}, ${a.area}, ${a.division} ${a.postalCode}`;

/* ---------- wishlist defaults (mock seed) ---------- */

/**
 * Stitch wishlist screen seed. The live wishlist (cart-context, persisted
 * to localStorage) is layered on top in WishlistPage: an explicit toggle
 * there wins, otherwise these catalogue ids show as saved.
 * TODO(phase-2): GET /api/wishlist replaces this seed.
 */
export const WISHLIST_DEFAULT_IDS: string[] = [
  "strawberries",
  "spinach",
  "milk",
  "avocado",
  "red-apples",
  "honey",
];

export interface WishlistMeta {
  rating: number;
  reviews: number;
  /** Overrides the in-stock label / note shown under availability. */
  availabilityNote?: string;
}

export const WISHLIST_META: Record<string, WishlistMeta> = {
  strawberries: { rating: 4.9, reviews: 128 },
  spinach: { rating: 4.8, reviews: 74 },
  milk: { rating: 4.7, reviews: 210, availabilityNote: "Price dropped" },
  avocado: { rating: 4.9, reviews: 96 },
  "red-apples": { rating: 4.6, reviews: 54, availabilityNote: "Restocking soon" },
  honey: { rating: 4.8, reviews: 41, availabilityNote: "No longer available" },
};

/* ---------- order confirmation ---------- */

export type PaymentFlowStatus = "redirecting" | "success" | "failed" | "cancelled" | "pending";
export type PaymentMethodKind = "ssl" | "cod";

export interface PlacedOrderSnapshot {
  orderId: string;
  transactionId: string;
  dateLabel: string;
  lines: { name: string; unit: string; price: number; quantity: number; image: string }[];
  totals: OrderTotals;
  addressLine: string;
  deliveryMethod: DeliveryMethod;
  method: PaymentMethodKind;
}

export const LAST_ORDER_KEY = "freshfly-last-order";

/** Fallback so /order-confirmation renders standalone (direct visit / refresh). DEMO ONLY — never a real order/payment. */
export const DEMO_ORDER: PlacedOrderSnapshot = {
  orderId: "DEMO-4829",
  transactionId: "— (demo, no payment taken)",
  dateLabel: "December 20, 2026 · 11:42 AM",
  lines: [
    { name: "Fresh Strawberries", unit: "500 g", price: 240, quantity: 1, image: PRODUCTS[3].image },
    { name: "Organic Tomatoes", unit: "1 kg", price: 90, quantity: 2, image: PRODUCTS[1].image },
    { name: "Farm Fresh Milk", unit: "1 litre", price: 100, quantity: 1, image: PRODUCTS[2].image },
    { name: "Fresh Avocado", unit: "1 kg", price: 280, quantity: 1, image: PRODUCTS[0].image },
  ],
  totals: { subtotal: 840, deliveryFee: 40, discount: 0, couponDiscount: 0, total: 880, itemCount: 5 },
  addressLine: "House 12, Road 7, Dhanmondi, Dhaka 1205",
  deliveryMethod: "standard",
  method: "ssl",
};

export function readLastOrder(): PlacedOrderSnapshot {
  try {
    const raw = localStorage.getItem(LAST_ORDER_KEY);
    if (raw) return { ...DEMO_ORDER, ...(JSON.parse(raw) as PlacedOrderSnapshot) };
  } catch {
    /* storage unavailable */
  }
  return DEMO_ORDER;
}
