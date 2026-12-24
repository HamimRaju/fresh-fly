/**
 * Phase-1 mock store data for Admin (converted from Stitch
 * freshfly_admin_store_management).
 * TODO(phase-2): replace with GET /api/admin/stores — admin rights and
 * store operating status must be enforced server-side.
 */
export type StoreOperatingStatus = "Active" | "Inactive" | "Pending Review";

export const ADMIN_STORE_CATEGORIES = [
  "Organic & Produce",
  "Full-Line Grocery",
  "Specialty & Produce",
  "Neighborhood Mart",
  "Meat & Seafood",
] as const;

export interface AdminStore {
  id: string;
  name: string;
  category: string;
  description: string;
  managerName: string;
  managerEmail: string;
  managerPhone: string;
  managerVerified: boolean;
  /** "" when unassigned. */
  managerStatus: string;
  locationShort: string;
  address: string;
  areaCity: string;
  coords: string;
  totalProducts: number;
  availProducts: number;
  oosProducts: number;
  totalOrders: number;
  completedOrders: number;
  revenue: string;
  operatingStatus: StoreOperatingStatus;
  registered: string;
  registeredTs: number;
  /** Registration-range bucket: "30d" | "90d" | "2026". */
  dateBucket: string;
  hours: string;
  availability: string;
  activity: string;
}

export const ADMIN_STORES: AdminStore[] = [
  {
    id: "STR-401",
    name: "GreenLeaf Organics",
    category: "Organic & Produce",
    description:
      "Certified organic vegetables, seasonal fruits, and cold-pressed essentials sourced from Gazipur and Manikganj farms.",
    managerName: "Tanvir Ahmed",
    managerEmail: "tanvir@greenleaforganics.bd",
    managerPhone: "+880 1711-234567",
    managerVerified: true,
    managerStatus: "Active",
    locationShort: "Banani, Dhaka",
    address: "House 42, Road 11, Block F",
    areaCity: "Banani, Dhaka 1213",
    coords: "23.7937° N, 90.4066° E",
    totalProducts: 184,
    availProducts: 172,
    oosProducts: 12,
    totalOrders: 1420,
    completedOrders: 1388,
    revenue: "৳ 18,45,200",
    operatingStatus: "Active",
    registered: "14 Jan 2026",
    registeredTs: 1768348800,
    dateBucket: "2026",
    hours: "07:30 AM – 10:30 PM Daily",
    availability: "Open for instant & scheduled delivery",
    activity: "Inventory sync verified on 18 Dec 2026 by Ops Admin",
  },
  {
    id: "STR-402",
    name: "Shwapno Fresh Mart",
    category: "Full-Line Grocery",
    description:
      "Neighborhood full-line grocery carrying pantry staples, dairy, bakery, and fresh produce for Dhanmondi households.",
    managerName: "Nusrat Jahan",
    managerEmail: "nusrat@shwapnofresh.bd",
    managerPhone: "+880 1819-334455",
    managerVerified: true,
    managerStatus: "Active",
    locationShort: "Dhanmondi 27, Dhaka",
    address: "Plot 19, Satmasjid Road",
    areaCity: "Dhanmondi 27, Dhaka 1209",
    coords: "23.7516° N, 90.3712° E",
    totalProducts: 312,
    availProducts: 298,
    oosProducts: 14,
    totalOrders: 2190,
    completedOrders: 2140,
    revenue: "৳ 27,90,450",
    operatingStatus: "Active",
    registered: "28 Nov 2026",
    registeredTs: 1795824000,
    dateBucket: "30d",
    hours: "08:00 AM – 11:00 PM Daily",
    availability: "Open for delivery",
    activity: "Storefront hours updated on 15 Dec 2026",
  },
  {
    id: "STR-403",
    name: "Bengal Harvest Co.",
    category: "Specialty & Produce",
    description:
      "Curated specialty produce, artisanal honey, and organic grains awaiting final storefront readiness review.",
    managerName: "Farhan Chowdhury",
    managerEmail: "farhan@bengalharvest.bd",
    managerPhone: "+880 1912-556677",
    managerVerified: true,
    managerStatus: "Pending",
    locationShort: "Gulshan 2, Dhaka",
    address: "Suite 2, Road 71, Gulshan Avenue",
    areaCity: "Gulshan 2, Dhaka 1212",
    coords: "",
    totalProducts: 46,
    availProducts: 46,
    oosProducts: 0,
    totalOrders: 0,
    completedOrders: 0,
    revenue: "",
    operatingStatus: "Pending Review",
    registered: "12 Dec 2026",
    registeredTs: 1797033600,
    dateBucket: "30d",
    hours: "09:00 AM – 09:00 PM (Proposed)",
    availability: "Hidden from customers until activated",
    activity: "Application submitted 12 Dec 2026 — awaiting zone verification",
  },
  {
    id: "STR-404",
    name: "Dhaka Daily Basket",
    category: "Neighborhood Mart",
    description:
      "Everyday dairy, eggs, bread, and quick-cook groceries serving Uttara Sector 7 and nearby blocks.",
    managerName: "Mehedi Hasan",
    managerEmail: "mehedi@dailybasket.bd",
    managerPhone: "+880 1675-889900",
    managerVerified: true,
    managerStatus: "Active",
    locationShort: "Uttara Sector 7, Dhaka",
    address: "House 14, Sonargaon Janapath",
    areaCity: "Uttara Sector 7, Dhaka 1230",
    coords: "23.8695° N, 90.3982° E",
    totalProducts: 148,
    availProducts: 120,
    oosProducts: 28,
    totalOrders: 640,
    completedOrders: 625,
    revenue: "৳ 7,12,800",
    operatingStatus: "Inactive",
    registered: "04 Oct 2026",
    registeredTs: 1791072000,
    dateBucket: "90d",
    hours: "08:00 AM – 10:00 PM",
    availability: "Temporarily paused for cold-storage maintenance",
    activity: "Deactivated by Ops Admin on 10 Dec 2026 (maintenance window)",
  },
  {
    id: "STR-405",
    name: "Padma Fish & Greens",
    category: "Meat & Seafood",
    description:
      "Fresh river fish, dressed poultry, and leafy greens packaged with chilled delivery handling.",
    managerName: "Sadia Rahman",
    managerEmail: "sadia@padmafish.bd",
    managerPhone: "+880 1755-443322",
    managerVerified: false,
    managerStatus: "Suspended",
    locationShort: "Mirpur 11, Dhaka",
    address: "Block C, Avenue 3, Mirpur 11",
    areaCity: "Mirpur 11, Dhaka 1216",
    coords: "23.8191° N, 90.3654° E",
    totalProducts: 92,
    availProducts: 0,
    oosProducts: 92,
    totalOrders: 418,
    completedOrders: 392,
    revenue: "৳ 5,64,100",
    operatingStatus: "Inactive",
    registered: "19 Aug 2026",
    registeredTs: 1787097600,
    dateBucket: "2026",
    hours: "07:00 AM – 09:00 PM",
    availability: "Inactive — cold-chain compliance audit in progress",
    activity: "Deactivated 02 Dec 2026 pending cold-chain inspection",
  },
  {
    id: "STR-406",
    name: "Bashundhara Grocers",
    category: "Full-Line Grocery",
    description:
      "Newly onboarded storefront in Bashundhara R/A awaiting manager assignment and initial catalog upload.",
    managerName: "",
    managerEmail: "",
    managerPhone: "",
    managerVerified: false,
    managerStatus: "",
    locationShort: "Bashundhara R/A, Dhaka",
    address: "Plot 88, Block D, Bashundhara R/A",
    areaCity: "Bashundhara R/A, Dhaka 1229",
    coords: "",
    totalProducts: 0,
    availProducts: 0,
    oosProducts: 0,
    totalOrders: 0,
    completedOrders: 0,
    revenue: "",
    operatingStatus: "Pending Review",
    registered: "17 Dec 2026",
    registeredTs: 1797465600,
    dateBucket: "30d",
    hours: "Not configured",
    availability: "Unassigned — awaiting manager onboarding",
    activity: "Store record created 17 Dec 2026",
  },
];
