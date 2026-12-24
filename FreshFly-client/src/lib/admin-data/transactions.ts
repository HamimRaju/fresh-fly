/**
 * Phase-1 mock Admin transactions — converted from
 * stitch/freshfly_admin_transactions_payments.html + its script dataset
 * (TXN-7712…TXN-7675, faithful rows/financial breakdowns/workflows) plus
 * the Payment Method Breakdown and Reconciliation Summary panels.
 * TODO(phase-2): GET /api/admin/transactions — gateway refs and refunds
 * must be verified server-side (SSLCommerz IPN/webhook); secrets never
 * reach the client.
 */
import type { AdminPaymentStatus } from "./orders";

export interface AdminTransaction {
  ref: string;
  orderId: string;
  orderStatus: string;
  customer: string;
  store: string;
  method: string;
  date: string;
  ts: number;
  amount: number;
  subtotal: number;
  discount: number;
  delivery: number;
  paidAmount: number;
  refundAmount: number;
  gatewayRef?: string;
  gatewayStatus: string;
  paymentStatus: AdminPaymentStatus | "Initiated";
  workflow: string[];
}

export const ADMIN_TRANSACTIONS: AdminTransaction[] = [
  {
    ref: "TXN-7712",
    orderId: "FF-90482",
    orderStatus: "Shipped / Out for Delivery",
    customer: "Ayesha Siddiqua",
    store: "GreenLeaf Organics",
    method: "SSLCommerz",
    date: "20 Dec 2026, 10:16 AM",
    ts: 1797761760,
    amount: 1360,
    subtotal: 1420,
    discount: 120,
    delivery: 60,
    paidAmount: 1360,
    refundAmount: 0,
    gatewayRef: "SSL-20261220-8841A",
    gatewayStatus: "Server-side IPN validation succeeded (VALID).",
    paymentStatus: "Paid",
    workflow: [
      "Session initiated (20 Dec 2026, 10:15 AM)",
      "Customer redirected to SSLCommerz",
      "Gateway callback received",
      "Server-side verification completed (Paid)",
    ],
  },
  {
    ref: "TXN-7709",
    orderId: "FF-90479",
    orderStatus: "Pending",
    customer: "Rafiqul Islam",
    store: "Shwapno Fresh Mart",
    method: "SSLCommerz",
    date: "20 Dec 2026, 09:40 AM",
    ts: 1797759600,
    amount: 2220,
    subtotal: 2150,
    discount: 0,
    delivery: 70,
    paidAmount: 0,
    refundAmount: 0,
    gatewayStatus: "Checkout session initiated; awaiting server-side gateway verification.",
    paymentStatus: "Pending Verification",
    workflow: [
      "Session initiated (20 Dec 2026, 09:40 AM)",
      "Customer redirected to SSLCommerz",
      "Server-side verification pending",
    ],
  },
  {
    ref: "TXN-7703",
    orderId: "FF-90471",
    orderStatus: "Processing",
    customer: "Tasnim Tabassum",
    store: "GreenLeaf Organics",
    method: "Cash on Delivery",
    date: "19 Dec 2026, 04:20 PM",
    ts: 1797697200,
    amount: 870,
    subtotal: 860,
    discount: 40,
    delivery: 50,
    paidAmount: 0,
    refundAmount: 0,
    gatewayStatus: "Cash on Delivery — collection pending rider handover.",
    paymentStatus: "Initiated",
    workflow: [
      "Order placed with COD (19 Dec 2026, 04:20 PM)",
      "Collection pending delivery",
    ],
  },
  {
    ref: "TXN-7694",
    orderId: "FF-90462",
    orderStatus: "Delivered",
    customer: "Mahmudul Hasan",
    store: "Shwapno Fresh Mart",
    method: "Stripe",
    date: "18 Dec 2026, 01:11 PM",
    ts: 1797599460,
    amount: 2740,
    subtotal: 2940,
    discount: 200,
    delivery: 0,
    paidAmount: 2740,
    refundAmount: 0,
    gatewayRef: "pi_3Q8xFreshFly90462",
    gatewayStatus: "Stripe PaymentIntent verified via webhook signature.",
    paymentStatus: "Paid",
    workflow: [
      "PaymentIntent created (18 Dec 2026, 01:10 PM)",
      "Stripe webhook verified (18 Dec 2026, 01:11 PM)",
      "Payment confirmed (Paid)",
    ],
  },
  {
    ref: "TXN-7681",
    orderId: "FF-90450",
    orderStatus: "Cancelled",
    customer: "Nadia Karim",
    store: "Dhaka Daily Basket",
    method: "SSLCommerz",
    date: "14 Dec 2026, 06:06 PM",
    ts: 1797271560,
    amount: 700,
    subtotal: 640,
    discount: 0,
    delivery: 60,
    paidAmount: 700,
    refundAmount: 700,
    gatewayRef: "SSL-20261214-4410R",
    gatewayStatus: "Original payment verified; full refund settled via SSLCommerz.",
    paymentStatus: "Refunded",
    workflow: [
      "Payment verified (14 Dec 2026, 06:06 PM)",
      "Refund requested (14 Dec 2026, 06:30 PM)",
      "Refund completed (15 Dec 2026, 11:20 AM)",
    ],
  },
  {
    ref: "TXN-7675",
    orderId: "FF-90444",
    orderStatus: "Cancelled",
    customer: "Guest Customer",
    store: "Bengal Harvest Co.",
    method: "SSLCommerz",
    date: "11 Dec 2026, 11:31 AM",
    ts: 1796988660,
    amount: 1180,
    subtotal: 1120,
    discount: 0,
    delivery: 60,
    paidAmount: 0,
    refundAmount: 0,
    gatewayStatus: "Gateway reported authorization failure. No funds captured.",
    paymentStatus: "Failed",
    workflow: [
      "Session initiated (11 Dec 2026, 11:31 AM)",
      "Payment failed at gateway",
    ],
  },
];

/** Percentages are shares of confirmed collections (৳32,48,600). */
export const PAYMENT_METHOD_BREAKDOWN_ADMIN = [
  { label: "SSLCommerz", detail: "2,140 verified txns", amount: 1842000, pct: 56.7, barClass: "bg-brand" },
  { label: "Stripe", detail: "486 verified txns", amount: 576200, pct: 17.7, barClass: "bg-accent" },
  { label: "Cash on Delivery", detail: "1,190 collected", amount: 830400, pct: 25.6, barClass: "bg-forest" },
] as const;

export const RECONCILIATION_ADMIN = [
  { label: "Gross Order Value (Placed)", amount: 3492100 },
  { label: "Confirmed Online Payments", amount: 2418200 },
  { label: "Confirmed COD Collections", amount: 830400 },
  { label: "Pending Verification (Excluded)", amount: 179300 },
  { label: "Refunded Total", amount: -64200 },
] as const;
