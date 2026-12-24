/**
 * Phase-1 mock Admin orders — converted from
 * stitch/freshfly_admin_marketplace_orders.html + its script dataset
 * (FF-90482…FF-90444, faithful rows/financials/timelines). Stitch per-item
 * image URLs are dropped; lines keep name/qty/unitPrice/lineTotal.
 * TODO(phase-2): GET /api/admin/orders — payment status must come from
 * server-verified gateway/IPN state, never the client.
 */
import type { FulfilmentStatus } from "../manager-data";

/** Stitch admin order statuses: FulfilmentStatus plus processing/shipped labels. */
export type AdminOrderStatus = FulfilmentStatus | "Processing" | "Shipped / Out for Delivery";

export type AdminPaymentStatus =
  | "Paid"
  | "Unpaid"
  | "Pending Verification"
  | "Failed"
  | "Refunded"
  | "Refund Pending";

export interface AdminOrderLine {
  name: string;
  qty: string;
  unitPrice: number;
  lineTotal: number;
}

export interface AdminOrderTimelineEvent {
  label: string;
  time: string;
}

export interface AdminOrder {
  id: string;
  customer: string;
  customerContact: string;
  store: string;
  managerName: string;
  storeLocation: string;
  date: string;
  dateTs: number;
  dateBucket: "today" | "7d" | "30d";
  items: number;
  total: number;
  method: string;
  paymentStatus: AdminPaymentStatus;
  orderStatus: AdminOrderStatus;
  paymentVerification: string;
  gatewayRef: string;
  paymentTimestamp: string;
  recipient: string;
  phone: string;
  address: string;
  instructions: string;
  subtotal: number;
  discount: number;
  delivery: number;
  lines: AdminOrderLine[];
  timeline: AdminOrderTimelineEvent[];
}

const line = (name: string, qty: string, unitPrice: number, lineTotal: number): AdminOrderLine => ({ name, qty, unitPrice, lineTotal });

export const ADMIN_ORDERS: AdminOrder[] = [
  {
    id: "FF-90482",
    customer: "Ayesha Siddiqua",
    customerContact: "ayesha.s@example.com • +880 1712-908711",
    store: "GreenLeaf Organics",
    managerName: "Tanvir Ahmed",
    storeLocation: "Banani, Dhaka",
    date: "20 Dec 2026, 10:15 AM",
    dateTs: 1797761700,
    dateBucket: "today",
    items: 3,
    subtotal: 1420,
    discount: 120,
    delivery: 60,
    total: 1360,
    method: "SSLCommerz",
    paymentStatus: "Paid",
    orderStatus: "Shipped / Out for Delivery",
    paymentVerification: "Gateway verification completed and confirmed via SSLCommerz IPN.",
    gatewayRef: "Verified Ref: SSL-20261220-8841A",
    paymentTimestamp: "Confirmed: 20 Dec 2026, 10:16 AM",
    recipient: "Ayesha Siddiqua",
    phone: "+880 1712-908711",
    address: "Apt 4B, House 18, Road 6, Banani, Dhaka 1213",
    instructions: "Call on arrival at main gate.",
    lines: [
      line("Fresh Hass Avocados", "2 packs", 450, 900),
      line("Organic Baby Spinach (250g)", "2 bunches", 85, 170),
      line("Vine-Ripened Tomatoes (1kg)", "1 kg", 350, 350),
    ],
    timeline: [
      { label: "Order placed", time: "20 Dec 2026, 10:15 AM" },
      { label: "Payment initiated (SSLCommerz session)", time: "20 Dec 2026, 10:15 AM" },
      { label: "Payment verified & confirmed", time: "20 Dec 2026, 10:16 AM" },
      { label: "Store confirmed", time: "20 Dec 2026, 10:22 AM" },
      { label: "Order dispatched", time: "20 Dec 2026, 11:05 AM" },
    ],
  },
  {
    id: "FF-90479",
    customer: "Rafiqul Islam",
    customerContact: "rafiq.islam@example.com • +880 1814-223344",
    store: "Shwapno Fresh Mart",
    managerName: "Nusrat Jahan",
    storeLocation: "Dhanmondi 27, Dhaka",
    date: "20 Dec 2026, 09:40 AM",
    dateTs: 1797759600,
    dateBucket: "today",
    items: 2,
    subtotal: 2150,
    discount: 0,
    delivery: 70,
    total: 2220,
    method: "SSLCommerz",
    paymentStatus: "Pending Verification",
    orderStatus: "Pending",
    paymentVerification: "SSLCommerz checkout session created; awaiting gateway verification callback. Not yet confirmed.",
    gatewayRef: "No verified gateway transaction reference yet",
    paymentTimestamp: "Session initiated: 20 Dec 2026, 09:40 AM",
    recipient: "Rafiqul Islam",
    phone: "+880 1814-223344",
    address: "House 9, Road 15 (New), Dhanmondi, Dhaka 1209",
    instructions: "",
    lines: [
      line("Farm Fresh Whole Milk (1L)", "4 bottles", 110, 440),
      line("Artisan Whole Wheat Loaf", "2 loaves", 185, 370),
      line("Dinajpur Chinigura Rice (5kg)", "2 bags", 670, 1340),
    ],
    timeline: [
      { label: "Order placed", time: "20 Dec 2026, 09:40 AM" },
      { label: "Payment initiated (SSLCommerz session)", time: "20 Dec 2026, 09:40 AM" },
    ],
  },
  {
    id: "FF-90471",
    customer: "Tasnim Tabassum",
    customerContact: "tasnim.t@example.com • +880 1911-778899",
    store: "GreenLeaf Organics",
    managerName: "Tanvir Ahmed",
    storeLocation: "Banani, Dhaka",
    date: "19 Dec 2026, 04:20 PM",
    dateTs: 1797697200,
    dateBucket: "7d",
    items: 2,
    subtotal: 860,
    discount: 40,
    delivery: 50,
    total: 870,
    method: "Cash on Delivery",
    paymentStatus: "Unpaid",
    orderStatus: "Processing",
    paymentVerification: "Cash on Delivery selected. Payment will be collected upon delivery.",
    gatewayRef: "Not applicable (COD)",
    paymentTimestamp: "Collection pending delivery",
    recipient: "Tasnim Tabassum",
    phone: "+880 1911-778899",
    address: "Flat 2A, Road 22, Gulshan 1, Dhaka 1212",
    instructions: "Leave with building reception if unreachable.",
    lines: [
      line("Fresh Strawberries (250g)", "2 boxes", 280, 560),
      line("Organic Broccoli", "2 heads", 150, 300),
    ],
    timeline: [
      { label: "Order placed", time: "19 Dec 2026, 04:20 PM" },
      { label: "Store confirmed", time: "19 Dec 2026, 04:32 PM" },
    ],
  },
  {
    id: "FF-90462",
    customer: "Mahmudul Hasan",
    customerContact: "mahmud@example.com • +880 1755-667788",
    store: "Shwapno Fresh Mart",
    managerName: "Nusrat Jahan",
    storeLocation: "Dhanmondi 27, Dhaka",
    date: "18 Dec 2026, 01:10 PM",
    dateTs: 1797599400,
    dateBucket: "7d",
    items: 3,
    subtotal: 2940,
    discount: 200,
    delivery: 0,
    total: 2740,
    method: "Stripe",
    paymentStatus: "Paid",
    orderStatus: "Delivered",
    paymentVerification: "Stripe PaymentIntent verified and settled.",
    gatewayRef: "Verified Ref: pi_3Q8xFreshFly90462",
    paymentTimestamp: "Confirmed: 18 Dec 2026, 01:11 PM",
    recipient: "Mahmudul Hasan",
    phone: "+880 1755-667788",
    address: "House 31, Road 9/A, Dhanmondi, Dhaka 1209",
    instructions: "",
    lines: [
      line("Rajshahi Himsagar Mangoes", "4 kg", 280, 1120),
      line("Cold-Pressed Orange Juice (1L)", "3 bottles", 340, 1020),
      line("Free-Range Brown Eggs (12 pcs)", "4 cartons", 200, 800),
    ],
    timeline: [
      { label: "Order placed", time: "18 Dec 2026, 01:10 PM" },
      { label: "Payment verified (Stripe)", time: "18 Dec 2026, 01:11 PM" },
      { label: "Store confirmed", time: "18 Dec 2026, 01:18 PM" },
      { label: "Order dispatched", time: "18 Dec 2026, 02:05 PM" },
      { label: "Delivered", time: "18 Dec 2026, 02:48 PM" },
    ],
  },
  {
    id: "FF-90450",
    customer: "Nadia Karim",
    customerContact: "nadia.k@example.com • +880 1677-112233",
    store: "Dhaka Daily Basket",
    managerName: "Mehedi Hasan",
    storeLocation: "Uttara Sector 7, Dhaka",
    date: "14 Dec 2026, 06:05 PM",
    dateTs: 1797271500,
    dateBucket: "30d",
    items: 1,
    subtotal: 640,
    discount: 0,
    delivery: 60,
    total: 700,
    method: "SSLCommerz",
    paymentStatus: "Refunded",
    orderStatus: "Cancelled",
    paymentVerification: "Original SSLCommerz charge verified and subsequently refunded after store cancellation.",
    gatewayRef: "Verified Ref: SSL-20261214-4410R",
    paymentTimestamp: "Refunded: 15 Dec 2026, 11:20 AM",
    recipient: "Nadia Karim",
    phone: "+880 1677-112233",
    address: "House 7, Road 4, Sector 7, Uttara, Dhaka 1230",
    instructions: "",
    lines: [line("Seedless Green Grapes (500g)", "2 packs", 320, 640)],
    timeline: [
      { label: "Order placed", time: "14 Dec 2026, 06:05 PM" },
      { label: "Payment verified", time: "14 Dec 2026, 06:06 PM" },
      { label: "Cancelled (store maintenance)", time: "14 Dec 2026, 06:30 PM" },
    ],
  },
  {
    id: "FF-90444",
    customer: "Guest Customer",
    customerContact: "Phone/email not provided",
    store: "Bengal Harvest Co.",
    managerName: "Farhan Chowdhury",
    storeLocation: "Gulshan 2, Dhaka",
    date: "11 Dec 2026, 11:30 AM",
    dateTs: 1796988600,
    dateBucket: "30d",
    items: 1,
    subtotal: 1120,
    discount: 0,
    delivery: 60,
    total: 1180,
    method: "SSLCommerz",
    paymentStatus: "Failed",
    orderStatus: "Cancelled",
    paymentVerification: "Gateway reported payment failure. No funds captured.",
    gatewayRef: "No verified gateway transaction reference",
    paymentTimestamp: "Attempted: 11 Dec 2026, 11:31 AM",
    recipient: "Guest Recipient",
    phone: "Not provided",
    address: "Gulshan 2, Dhaka",
    instructions: "",
    lines: [line("Rajshahi Himsagar Mangoes", "4 kg", 280, 1120)],
    timeline: [
      { label: "Order placed", time: "11 Dec 2026, 11:30 AM" },
      { label: "Payment initiated (SSLCommerz session)", time: "11 Dec 2026, 11:31 AM" },
      { label: "Cancelled (payment failed)", time: "11 Dec 2026, 11:35 AM" },
    ],
  },
];
