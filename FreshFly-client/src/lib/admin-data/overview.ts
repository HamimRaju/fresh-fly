/**
 * Phase-1 mock data for the Admin Overview + Analytics screens (converted
 * from the Stitch HTML/scripts in /stitch: marketplace overview and
 * analytics reports). Isolated here so swapping in the REST API later
 * touches only this module.
 * TODO(phase-2): replace with GET /api/admin/overview and
 * GET /api/admin/analytics — never fetch a DB from the client, and enforce
 * admin rights server-side; never trust a frontend role claim.
 */
import { formatPrice } from "../shop-data";

export { formatPrice };

/* ---------- shared row types ---------- */

export interface OverviewMetric {
  label: string;
  value: string;
  delta: string;
  hint: string;
}

export interface RevenuePoint {
  label: string;
  current: number;
  previous: number;
}

export interface DistributionRow {
  label: string;
  count: number;
  pct: number;
  barClass: string;
}

export interface TopStoreOverview {
  name: string;
  location?: string;
  orders: number;
  fulfilment: string;
  revenue: number;
}

export interface NamedAmount {
  name: string;
  amount: number;
}

export interface PopularProduct {
  name: string;
  sold: number;
}

export interface InsightRow {
  label: string;
  value: number;
}

export interface ActivityRow {
  title: string;
  detail: string;
}

export interface RecentAdminOrder {
  id: string;
  customer: string;
  store: string;
  date: string;
  total: number;
  method: string;
  payment: string;
  status: string;
}

export interface AnalyticsKpi {
  label: string;
  /** 30-day demo value; range presets below swap it per selected window. */
  value: string;
  delta: string;
  hint: string;
}

export interface AnalyticsTrendPoint {
  label: string;
  current: number;
  previous: number;
  orders: number;
}

export interface BreakdownRow {
  label: string;
  value: string;
  pct: number;
  barClass: string;
}

export interface StoreRankingRow {
  rank: number;
  name: string;
  category: string;
  orders: number;
  revenue: number;
  fulfilment: string;
  avgPrep: string;
  status: string;
}

export interface AdminTopProduct {
  name: string;
  category: string;
  store: string;
  revenue: number;
  units: number;
}

export interface CategoryShareRow {
  label: string;
  pct: number;
  barClass: string;
}

/* ---------- Overview: KPI cards + date-range presets ---------- */

/** Stitch rangePresets (overview script): revenue/orders swap per window. */
export const OVERVIEW_RANGE_PRESETS: Record<string, { revenue: string; orders: string }> = {
  today: { revenue: "৳1,22,600", orders: "184" },
  "7d": { revenue: "৳6,94,200", orders: "1,042" },
  "30d": { revenue: "৳24,86,400", orders: "3,894" },
  month: { revenue: "৳19,40,800", orders: "2,980" },
};

export const OVERVIEW_METRICS: OverviewMetric[] = [
  { label: "Total Revenue", value: "৳24,86,400", delta: "+12.4%", hint: "vs ৳22,12,100 prior (demo)" },
  { label: "Total Orders", value: "3,894", delta: "+8.1%", hint: "vs 3,602 prior (demo)" },
  { label: "Total Customers", value: "18,420", delta: "+6.4%", hint: "+1,108 new accounts (demo)" },
  { label: "Active Store Managers", value: "142", delta: "+3.6%", hint: "5 onboarded this month (demo)" },
];

/* ---------- Overview: Revenue Analytics chart ---------- */

/**
 * Daily points are exact (Stitch chart data-labels). Weekly/monthly points
 * are read from the Stitch chartDatasets polylines (scaled so the final
 * point matches the script readouts: Week 50 ৳6,94,200; Dec 2026 ৳24,86,400).
 */
export const OVERVIEW_REVENUE: Record<"daily" | "weekly" | "monthly", RevenuePoint[]> = {
  daily: [
    { label: "Dec 02", current: 68400, previous: 56200 },
    { label: "Dec 06", current: 82100, previous: 69000 },
    { label: "Dec 09", current: 77900, previous: 64500 },
    { label: "Dec 12", current: 96300, previous: 81200 },
    { label: "Dec 15", current: 91800, previous: 78400 },
    { label: "Dec 18", current: 114200, previous: 98400 },
    { label: "Dec 20", current: 122600, previous: 104100 },
  ],
  weekly: [
    { label: "Week 44", current: 548000, previous: 471000 },
    { label: "Week 46", current: 583600, previous: 505000 },
    { label: "Week 47", current: 621400, previous: 548000 },
    { label: "Week 48", current: 646800, previous: 574000 },
    { label: "Week 49", current: 668000, previous: 596000 },
    { label: "Week 50", current: 694200, previous: 612000 },
  ],
  monthly: [
    { label: "Jul", current: 1680000, previous: 1420000 },
    { label: "Aug", current: 1845000, previous: 1575000 },
    { label: "Sep", current: 1978000, previous: 1710000 },
    { label: "Oct", current: 2142000, previous: 1885000 },
    { label: "Nov", current: 2310000, previous: 2060000 },
    { label: "Dec 2026", current: 2486400, previous: 2212100 },
  ],
};

/* ---------- Overview: distribution, stores, categories, products ---------- */

export const ORDER_DISTRIBUTION: DistributionRow[] = [
  { label: "Delivered", count: 3142, pct: 80.7, barClass: "bg-brand" },
  { label: "Processing", count: 382, pct: 9.8, barClass: "bg-forest" },
  { label: "Pending", count: 214, pct: 5.5, barClass: "bg-amber-400" },
  { label: "Cancelled", count: 156, pct: 4.0, barClass: "bg-error" },
];

export const TOP_STORES_OVERVIEW: TopStoreOverview[] = [
  { name: "Green Basket Grocery", location: "Gulshan", orders: 642, fulfilment: "99.1%", revenue: 482300 },
  { name: "Dhaka Fresh Mart", location: "Dhanmondi", orders: 518, fulfilment: "98.4%", revenue: 391450 },
  { name: "Harvest Hub", location: "Banani", orders: 446, fulfilment: "97.8%", revenue: 328900 },
  { name: "Uttara Organic Co-op", orders: 389, fulfilment: "98.0%", revenue: 274120 },
];

export const BEST_CATEGORIES: NamedAmount[] = [
  { name: "Fresh Vegetables", amount: 842000 },
  { name: "Organic Fruits", amount: 615400 },
  { name: "Dairy & Eggs", amount: 489200 },
  { name: "Bakery & Pantry", amount: 312800 },
];

export const POPULAR_PRODUCTS: PopularProduct[] = [
  { name: "Fresh Premium Avocado (500g)", sold: 842 },
  { name: "Farmhouse Free-Range Eggs (12pc)", sold: 719 },
  { name: "Organic Baby Spinach (250g)", sold: 654 },
  { name: "Artisan Sourdough Loaf", sold: 512 },
];

export const OPERATIONAL_INSIGHTS: InsightRow[] = [
  { label: "Pending manager approvals", value: 4 },
  { label: "Stores currently inactive", value: 7 },
  { label: "Low-stock product alerts", value: 19 },
  { label: "Open support requests", value: 11 },
];

export const RECENT_ACTIVITY: ActivityRow[] = [
  { title: "New store application submitted", detail: "Mirpur Fresh Basket • 18m ago" },
  { title: "SSLCommerz payout batch settled", detail: "৳3,42,000 • 2h ago" },
  { title: "Category pricing rules updated", detail: "Organic Fruits • 4h ago" },
];

export const RECENT_ADMIN_ORDERS: RecentAdminOrder[] = [
  { id: "ORD-88412", customer: "Nadia Rahman", store: "Green Basket Grocery", date: "Dec 20, 2026", total: 2450, method: "SSLCommerz", payment: "Paid", status: "Delivered" },
  { id: "ORD-88409", customer: "Tanvir Ahmed", store: "Dhaka Fresh Mart", date: "Dec 20, 2026", total: 1820, method: "bKash", payment: "Paid", status: "Processing" },
  { id: "ORD-88401", customer: "Farhana Karim", store: "Harvest Hub", date: "Dec 19, 2026", total: 940, method: "COD", payment: "Pending", status: "Pending" },
  { id: "ORD-88394", customer: "Imran Hossain", store: "Uttara Organic Co-op", date: "Dec 19, 2026", total: 3110, method: "SSLCommerz", payment: "Refunded", status: "Cancelled" },
];

/* ---------- Analytics: KPI cards + date-range presets ---------- */

/** Stitch rangePresets (analytics script), keyed Today/7/30/90/Year/Custom. */
export const ANALYTICS_RANGE_PRESETS: Record<string, { gov: string; online: string; cod: string; orders: string; aov: string; customers: string }> = {
  today: { gov: "৳1,42,800", online: "৳92,400", cod: "৳31,200", orders: "116", aov: "৳1,231", customers: "108" },
  "7d": { gov: "৳9,48,600", online: "৳6,04,100", cod: "৳2,14,500", orders: "764", aov: "৳1,242", customers: "592" },
  "30d": { gov: "৳38,94,200", online: "৳24,18,200", cod: "৳8,30,400", orders: "3,142", aov: "৳1,239", customers: "1,864" },
  "90d": { gov: "৳1,12,40,800", online: "৳71,10,500", cod: "৳24,12,000", orders: "9,018", aov: "৳1,246", customers: "4,210" },
  year: { gov: "৳4,38,90,400", online: "৳2,84,12,000", cod: "৳91,48,200", orders: "35,410", aov: "৳1,239", customers: "11,940" },
  custom: { gov: "৳38,94,200", online: "৳24,18,200", cod: "৳8,30,400", orders: "3,142", aov: "৳1,239", customers: "1,864" },
};

/** KPI order matches the preset fields: GOV, online, COD, orders, AOV, customers. */
export const ANALYTICS_KPIS: AnalyticsKpi[] = [
  { label: "Gross Order Value (GOV)", value: "৳38,94,200", delta: "+14.8%", hint: "All placed orders before cancellations" },
  { label: "Confirmed Online Payments", value: "৳24,18,200", delta: "+18.2%", hint: "Server-verified SSLCommerz & Stripe" },
  { label: "COD Collections", value: "৳8,30,400", delta: "+6.4%", hint: "Confirmed cash on delivery" },
  { label: "Total Orders", value: "3,142", delta: "+11.9%", hint: "Completed & in-flight orders" },
  { label: "Average Order Value", value: "৳1,239", delta: "+2.6%", hint: "GOV divided by total orders" },
  { label: "Active Customers", value: "1,864", delta: "+9.3%", hint: "Placed at least 1 order in window" },
];

/* ---------- Analytics: trend chart (Stitch trendSeries) ---------- */

export const ANALYTICS_TREND: Record<"daily" | "weekly" | "monthly", AnalyticsTrendPoint[]> = {
  daily: [
    { label: "14 Dec", current: 112000, previous: 98000, orders: 92 },
    { label: "15 Dec", current: 124500, previous: 105000, orders: 101 },
    { label: "16 Dec", current: 118000, previous: 109000, orders: 96 },
    { label: "17 Dec", current: 136400, previous: 114000, orders: 112 },
    { label: "18 Dec", current: 149200, previous: 122000, orders: 121 },
    { label: "19 Dec", current: 162800, previous: 131000, orders: 134 },
    { label: "20 Dec", current: 145700, previous: 128000, orders: 118 },
  ],
  weekly: [
    { label: "Wk 46", current: 742000, previous: 660000, orders: 610 },
    { label: "Wk 47", current: 798000, previous: 695000, orders: 648 },
    { label: "Wk 48", current: 854000, previous: 740000, orders: 690 },
    { label: "Wk 49", current: 912000, previous: 788000, orders: 736 },
    { label: "Wk 50", current: 984000, previous: 832000, orders: 795 },
    { label: "Wk 51", current: 1048000, previous: 890000, orders: 845 },
  ],
  monthly: [
    { label: "Jul", current: 2640000, previous: 2180000, orders: 2120 },
    { label: "Aug", current: 2890000, previous: 2340000, orders: 2310 },
    { label: "Sep", current: 3120000, previous: 2590000, orders: 2520 },
    { label: "Oct", current: 3380000, previous: 2840000, orders: 2740 },
    { label: "Nov", current: 3610000, previous: 3090000, orders: 2910 },
    { label: "Dec", current: 3894200, previous: 3390000, orders: 3142 },
  ],
};

/* ---------- Analytics: customer analytics ---------- */

export const NEW_VS_RETURNING = {
  active: 1864,
  returning: { count: 1193, pct: 64 },
  fresh: { count: 671, pct: 36 },
  repeatRate: "58.4%",
  repeatDelta: "+3.1% vs prior",
  avgOrders: "2.4",
  registrationsNote: "+482 this month",
} as const;

/** Monthly registration mini-bars (Stitch heights: 45/55/62/70/82/100%). */
export const REGISTRATIONS_TREND = [
  { label: "Jul", pct: 45 },
  { label: "Aug", pct: 55 },
  { label: "Sep", pct: 62 },
  { label: "Oct", pct: 70 },
  { label: "Nov", pct: 82 },
  { label: "Dec", pct: 100 },
];

/* ---------- Analytics: fulfilment vs payment breakdowns ---------- */

export const FULFILMENT_BREAKDOWN: BreakdownRow[] = [
  { label: "Delivered", value: "2,418 (77.0%)", pct: 77.0, barClass: "bg-brand" },
  { label: "Out for Delivery", value: "284 (9.0%)", pct: 9.0, barClass: "bg-forest" },
  { label: "Processing & Packed", value: "196 (6.2%)", pct: 6.2, barClass: "bg-brand/50" },
  { label: "Pending Store Ack", value: "102 (3.3%)", pct: 3.3, barClass: "bg-amber-400" },
  { label: "Cancelled", value: "142 (4.5%)", pct: 4.5, barClass: "bg-error" },
];

export const PAYMENT_BREAKDOWN: BreakdownRow[] = [
  { label: "Paid (Online Verified)", value: "৳24,18,200", pct: 62.1, barClass: "bg-brand" },
  { label: "COD Collected", value: "৳8,30,400", pct: 21.3, barClass: "bg-forest" },
  { label: "COD Pending Delivery", value: "৳4,12,800", pct: 10.6, barClass: "bg-amber-400" },
  { label: "Refunded", value: "৳64,200", pct: 1.6, barClass: "bg-neutral-400" },
  { label: "Failed / Uncaptured", value: "৳1,68,600", pct: 4.4, barClass: "bg-error" },
];

/* ---------- Analytics: store ranking, products, category share ---------- */

export const STORE_RANKING: StoreRankingRow[] = [
  { rank: 1, name: "GreenLeaf Organics", category: "Organic Produce", orders: 942, revenue: 1124600, fulfilment: "98.4%", avgPrep: "14 min", status: "Top Performer" },
  { rank: 2, name: "Shwapno Fresh Mart", category: "Daily Groceries", orders: 816, revenue: 918400, fulfilment: "96.8%", avgPrep: "16 min", status: "Healthy" },
  { rank: 3, name: "Dhaka Daily Basket", category: "Dairy & Bakery", orders: 614, revenue: 642100, fulfilment: "95.2%", avgPrep: "18 min", status: "Healthy" },
  { rank: 4, name: "Bengal Harvest Co.", category: "Pantry & Grains", orders: 438, revenue: 364900, fulfilment: "91.5%", avgPrep: "24 min", status: "Watch" },
  { rank: 5, name: "Sylhet Agro Fresh", category: "Fruits & Herbs", orders: 332, revenue: 198600, fulfilment: "94.9%", avgPrep: "19 min", status: "Healthy" },
];

export const ADMIN_TOP_PRODUCTS: AdminTopProduct[] = [
  { name: "Organic Roma Tomatoes (1kg)", category: "Fresh Vegetables", store: "GreenLeaf Organics", revenue: 284400, units: 1580 },
  { name: "Farm Fresh Full Cream Milk (1L)", category: "Dairy & Eggs", store: "Dhaka Daily Basket", revenue: 241800, units: 1860 },
  { name: "Ripe Hass Avocados (Pack of 3)", category: "Fresh Fruits", store: "Sylhet Agro Fresh", revenue: 196500, units: 655 },
  { name: "Artisan Country Sourdough Loaf", category: "Bakery", store: "Dhaka Daily Basket", revenue: 164200, units: 512 },
];

export const CATEGORY_REVENUE_SHARE: CategoryShareRow[] = [
  { label: "Fresh Vegetables & Herbs", pct: 34, barClass: "bg-forest" },
  { label: "Dairy, Eggs & Chilled", pct: 24, barClass: "bg-brand" },
  { label: "Fresh Fruits", pct: 19, barClass: "bg-brand/50" },
  { label: "Pantry, Rice & Grains", pct: 14, barClass: "bg-amber-400" },
  { label: "Bakery & Beverages", pct: 9, barClass: "bg-error" },
];

export const MARKETPLACE_STOCK = { activeSkus: 1428, lowStock: 46, outOfStock: 19 } as const;
