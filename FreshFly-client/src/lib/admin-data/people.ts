/**
 * Phase-1 mock people data for Admin (converted from Stitch
 * freshfly_admin_users_customers + freshfly_admin_store_manager_management).
 * TODO(phase-2): replace with GET /api/admin/customers and
 * GET /api/admin/store-managers — admin rights enforced server-side.
 */
export type CustomerStatus = "Active" | "Suspended";

export interface CustomerRecentOrder {
  id: string;
  date: string;
  total: number;
  status: string;
}

export interface CustomerAddress {
  label: string;
  isDefault: boolean;
}

export interface AdminCustomer {
  id: string;
  name: string;
  email: string;
  phone: string;
  registered: string;
  /** YYYYMMDD — powers newest/oldest sort + joined-range filters. */
  registeredTs: number;
  status: CustomerStatus;
  orders: number;
  spending: number;
  lastOrder: string;
  addresses: CustomerAddress[];
  recentOrders: CustomerRecentOrder[];
}

export const ADMIN_CUSTOMERS: AdminCustomer[] = [
  {
    id: "CUS-1042",
    name: "Nadia Rahman",
    email: "nadia.rahman@example.com",
    phone: "+880 1711-004821",
    registered: "Mar 14, 2026",
    registeredTs: 20260314,
    status: "Active",
    orders: 14,
    spending: 28450,
    lastOrder: "Dec 20",
    recentOrders: [
      { id: "ORD-88412", date: "Dec 20, 2026", total: 2450, status: "Delivered" },
      { id: "ORD-88105", date: "Dec 11, 2026", total: 1920, status: "Delivered" },
    ],
    addresses: [
      { label: "House 24, Road 11, Banani, Dhaka", isDefault: true },
      { label: "Level 4, Gulshan Avenue, Dhaka", isDefault: false },
    ],
  },
  {
    id: "CUS-1039",
    name: "Tanvir Ahmed",
    email: "tanvir.ahmed@example.com",
    phone: "+880 1819-442190",
    registered: "May 02, 2026",
    registeredTs: 20260502,
    status: "Active",
    orders: 8,
    spending: 14200,
    lastOrder: "Dec 20",
    recentOrders: [{ id: "ORD-88409", date: "Dec 20, 2026", total: 1820, status: "Processing" }],
    addresses: [{ label: "Apt 5B, Road 7A, Dhanmondi, Dhaka", isDefault: true }],
  },
  {
    id: "CUS-1035",
    name: "Farhana Karim",
    email: "farhana.k@example.com",
    phone: "+880 1912-883412",
    registered: "Aug 19, 2026",
    registeredTs: 20260819,
    status: "Active",
    orders: 3,
    spending: 4120,
    lastOrder: "Dec 19",
    recentOrders: [{ id: "ORD-88401", date: "Dec 19, 2026", total: 940, status: "Pending" }],
    addresses: [{ label: "Sector 7, Road 12, Uttara, Dhaka", isDefault: true }],
  },
  {
    id: "CUS-1028",
    name: "Imran Hossain",
    email: "imran.h@example.com",
    phone: "+880 1675-221904",
    registered: "Nov 28, 2026",
    registeredTs: 20261128,
    status: "Active",
    orders: 0,
    spending: 0,
    lastOrder: "—",
    recentOrders: [],
    addresses: [],
  },
  {
    id: "CUS-1019",
    name: "Sadia Chowdhury",
    email: "sadia.c@example.com",
    phone: "+880 1755-908321",
    registered: "Jan 21, 2026",
    registeredTs: 20260121,
    status: "Suspended",
    orders: 11,
    spending: 19650,
    lastOrder: "Nov 04",
    recentOrders: [{ id: "ORD-86920", date: "Nov 04, 2026", total: 1450, status: "Delivered" }],
    addresses: [{ label: "Block C, Bashundhara R/A, Dhaka", isDefault: true }],
  },
];

export type ManagerAccountStatus = "Active" | "Pending" | "Suspended";
export type ManagerStoreStatus = "Active" | "Inactive";

export interface AdminStoreManager {
  id: string;
  name: string;
  email: string;
  phone: string;
  registered: string;
  registeredTs: number;
  accountStatus: ManagerAccountStatus;
  verified: boolean;
  storeName: string;
  storeStatus: ManagerStoreStatus;
  storeAddress: string;
  storeCreated: string;
  products: number;
  totalOrders: number;
  note: string;
  activity: string;
}

export const ADMIN_STORE_MANAGERS: AdminStoreManager[] = [
  {
    id: "MGR-204",
    name: "Alex Morgan",
    // Stitch used a legacy brand domain; renamed to FreshFly per AGENTS.md.
    email: "alex.morgan@freshbasket.example",
    phone: "+880 1712-908411",
    registered: "Feb 12, 2026",
    registeredTs: 20260212,
    accountStatus: "Active",
    verified: true,
    // Stitch store name used the legacy brand; renamed per AGENTS.md.
    storeName: "Fresh Basket Grocery",
    storeStatus: "Active",
    storeAddress: "Road 71, Gulshan 2, Dhaka",
    storeCreated: "Feb 2026",
    products: 124,
    totalOrders: 642,
    activity: "Processed 18 orders in the last 7 days with a 99.1% fulfilment rate.",
    note: "Trade license verified during onboarding.",
  },
  {
    id: "MGR-201",
    name: "Tariqul Islam",
    email: "tariqul@bananiorganic.example",
    phone: "+880 1811-552093",
    registered: "Apr 04, 2026",
    registeredTs: 20260404,
    accountStatus: "Active",
    verified: true,
    storeName: "Banani Organic Hub",
    storeStatus: "Inactive",
    storeAddress: "Block E, Banani, Dhaka",
    storeCreated: "Apr 2026",
    products: 68,
    totalOrders: 215,
    activity: "Manager account is active; store is temporarily paused for inventory restocking.",
    note: "Store scheduled to reopen next week.",
  },
  {
    id: "MGR-198",
    name: "Mehnaz Sultana",
    email: "mehnaz@mirpurfresh.example",
    phone: "+880 1914-773120",
    registered: "Dec 17, 2026",
    registeredTs: 20261217,
    accountStatus: "Pending",
    verified: true,
    storeName: "Mirpur Fresh Basket",
    storeStatus: "Inactive",
    storeAddress: "Section 11, Mirpur, Dhaka",
    storeCreated: "Dec 2026",
    products: 0,
    totalOrders: 0,
    activity: "Application submitted Dec 17, 2026. Awaiting admin verification.",
    note: "Submitted store registration documents.",
  },
  {
    id: "MGR-195",
    name: "Rafiq Hasan",
    email: "rafiq.hasan@example.com",
    phone: "+880 1611-334908",
    registered: "Dec 19, 2026",
    registeredTs: 20261219,
    accountStatus: "Pending",
    verified: false,
    storeName: "",
    storeStatus: "Inactive",
    storeAddress: "",
    storeCreated: "",
    products: 0,
    totalOrders: 0,
    activity: "New manager account registered; no store profile created yet.",
    note: "Email verification pending.",
  },
  {
    id: "MGR-182",
    name: "Kamrul Chowdhury",
    email: "kamrul@oldtowngrocers.example",
    phone: "+880 1755-881204",
    registered: "Jan 19, 2026",
    registeredTs: 20260119,
    accountStatus: "Suspended",
    verified: true,
    storeName: "Old Town Grocers",
    storeStatus: "Inactive",
    storeAddress: "Wari, Dhaka",
    storeCreated: "Jan 2026",
    products: 42,
    totalOrders: 118,
    activity: "Account suspended following repeated fulfilment delays.",
    note: "Suspended Nov 30, 2026 pending compliance review.",
  },
];
