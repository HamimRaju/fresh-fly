import { PRODUCTS, type Product } from "./shop-data";

/**
 * Phase-1 isolated mock data for AI Grocery Shopping Assistant & Meal Planner.
 * Grounded in real `PRODUCTS` from `shop-data.ts` so "Add to Cart" adds live
 * items to the shared CartProvider and links go to real `/shop/[id]` routes.
 *
 * TODO(phase-2): replace with REST API calls (POST /api/ai/ask, meal-planner endpoints)
 * backed by Gemini on FreshFly-server per docs/AI_ASSISTANT.md.
 */

function findProduct(id: string): Product {
  const found = PRODUCTS.find((p) => p.id === id);
  if (!found) {
    throw new Error(`Missing catalogue product "${id}" for AI mock data`);
  }
  return found;
}

/* -------------------------------------------------------------------------- */
/*  AI Grocery Shopping Assistant types & mock data                           */
/* -------------------------------------------------------------------------- */

export type AssistantPreviewState =
  | "rich"
  | "welcome"
  | "typing"
  | "empty"
  | "error"
  | "limit"
  | "unavailable";

export const ASSISTANT_SUGGESTED_PROMPTS: string[] = [
  "Build a weekly grocery list for my family.",
  "Suggest healthy breakfast groceries.",
  "Find alternatives to expensive products.",
  "What can I cook with potatoes and eggs?",
  "Help me plan groceries within ৳2,000.",
  "Explain grocery quantities and units.",
];

export interface AssistantRecommendation {
  product: Product;
  badge: "In Stock" | "Low Stock";
}

export const BREAKFAST_RECOMMENDATIONS: AssistantRecommendation[] = [
  { product: findProduct("milk"), badge: "In Stock" },
  { product: findProduct("eggs"), badge: "In Stock" },
  { product: findProduct("tomatoes"), badge: "In Stock" },
  { product: findProduct("spinach"), badge: "Low Stock" },
];

export interface AlternativeComparison {
  savingsLabel: string;
  original: {
    name: string;
    unit: string;
    store: string;
    price: number;
    status: string;
  };
  alternative: Product;
  alternativeNote: string;
}

export const ALTERNATIVE_COMPARISON: AlternativeComparison = {
  savingsLabel: "Save ৳ 190",
  original: {
    name: "Imported Hass Avocados",
    unit: "Pack of 3 (~450g)",
    store: "FreshFly Imported",
    price: 470,
    status: "In Stock",
  },
  alternative: findProduct("avocado"),
  alternativeNote:
    "Note: This local Fresh Mart listing is priced lower per basket. Review the exact unit size and store availability before adding to your cart.",
};

export interface AssistantListItem {
  id: string;
  product: Product;
  qty: number;
  checked: boolean;
}

export const INITIAL_ASSISTANT_LIST: AssistantListItem[] = [
  { id: "al-tomatoes", product: findProduct("tomatoes"), qty: 2, checked: true },
  { id: "al-eggs", product: findProduct("eggs"), qty: 2, checked: true },
  { id: "al-milk", product: findProduct("milk"), qty: 4, checked: true },
  { id: "al-bread", product: findProduct("bread"), qty: 2, checked: true },
  { id: "al-avocado", product: findProduct("avocado"), qty: 1, checked: true },
];

export interface MealSuggestionInfo {
  title: string;
  subtitle: string;
  prepTime: string;
  ingredients: string[];
  unitGuide: { term: string; detail: string }[];
  productIds: string[];
  bundleLabel: string;
}

export const MEAL_SUGGESTION: MealSuggestionInfo = {
  title: "Spiced Potato & Egg Skillet",
  subtitle: "A quick weeknight meal using FreshFly pantry staples.",
  prepTime: "Est. Prep: 20 mins",
  ingredients: [
    "Potatoes — 500g (diced)",
    "Premium Eggs — 4 pcs",
    "Organic Tomatoes — 250g (chopped)",
    "Organic Spinach — 125g (half pack)",
  ],
  unitGuide: [
    { term: "kg vs g:", detail: "1 kg = 1,000g (500g feeds ~3)" },
    { term: "L vs ml:", detail: "1 L = 1,000 ml (4 glasses)" },
    { term: "pcs vs pack:", detail: "Eggs by piece; greens by pack weight" },
  ],
  productIds: ["eggs", "tomatoes", "spinach"],
  bundleLabel: "Add Available Ingredients to Cart",
};

export interface UserChatEntry {
  id: string;
  prompt: string;
  reply: string;
  matchedProducts: Product[];
}

/** Simple keyword-based Phase-1 mock responder grounded in `PRODUCTS`. */
export function buildMockAssistantReply(prompt: string): UserChatEntry {
  const q = prompt.toLowerCase();
  const matched = PRODUCTS.filter(
    (p) =>
      p.inStock &&
      (q.includes(p.name.toLowerCase()) ||
        q.includes(p.category.toLowerCase().split(" ")[0] ?? "") ||
        (q.includes("breakfast") && ["milk", "eggs", "bread", "orange-juice"].includes(p.id)) ||
        (q.includes("budget") && p.price <= 150) ||
        (q.includes("salad") && ["avocado", "tomatoes", "spinach"].includes(p.id)) ||
        (q.includes("fruit") && p.category === "Fruits") ||
        (q.includes("egg") && ["eggs", "tomatoes", "spinach"].includes(p.id))),
  ).slice(0, 2);

  let reply: string;
  if (q.includes("unit") || q.includes("quantity") || q.includes("kg")) {
    reply =
      "Quick guide: 1 kg = 1,000 g (500 g of vegetables usually covers 2–3 servings), 1 litre = 1,000 ml (~4 glasses), and eggs are priced per pack/dozen. Verify each product's unit before checkout.";
  } else if (q.includes("alternative") || q.includes("cheaper") || q.includes("swap")) {
    reply =
      "To keep your basket within budget, compare local Fresh Mart or Store One listings against imported packs. Here are in-stock FreshFly items you can swap in directly:";
  } else if (matched.length > 0) {
    reply =
      "Based on our Phase-1 mock catalogue, here are matching in-stock FreshFly items. Live Gemini responses will connect via FreshFly-server in Phase 2.";
  } else {
    reply =
      "I couldn't find an exact match for that item in our current mock catalogue. Try browsing the FreshFly Shop for fruits, vegetables, dairy, bakery, or beverages.";
  }

  return {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    prompt,
    reply,
    matchedProducts: matched,
  };
}

/* -------------------------------------------------------------------------- */
/*  AI Shopping Lists & Meal Planning types & mock data                       */
/* -------------------------------------------------------------------------- */

export const PLANNER_DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export type PlannerDay = (typeof PLANNER_DAYS)[number];

export type PlanUiState =
  | "success"
  | "generating-plan"
  | "generating-list"
  | "empty-plan"
  | "no-match"
  | "partial-unavailable"
  | "price-changed"
  | "ai-error"
  | "ai-limit"
  | "list-saved"
  | "added-to-cart";

export interface MealPlanItem {
  id: string;
  slot: "Breakfast" | "Lunch" | "Dinner" | "Snack";
  name: string;
  desc: string;
  ingredients: string;
  servings: number;
  image: string;
}

export type MealsByDay = Record<PlannerDay, MealPlanItem[]>;

const prodImg = (id: string) => findProduct(id).image;

export const INITIAL_MEALS_BY_DAY: MealsByDay = {
  Monday: [
    {
      id: "m1",
      slot: "Breakfast",
      name: "Avocado & Poached Egg Toast",
      desc: "Brown bread topped with sliced avocado and soft-poached eggs.",
      ingredients: "Brown bread, avocado, eggs, spinach",
      servings: 2,
      image: prodImg("avocado"),
    },
    {
      id: "m2",
      slot: "Lunch",
      name: "Herbed Broccoli & Egg Bowl",
      desc: "Steamed broccoli florets with soft-boiled eggs and toasted bread.",
      ingredients: "Broccoli, eggs, olive oil, garlic",
      servings: 2,
      image: prodImg("broccoli"),
    },
    {
      id: "m3",
      slot: "Dinner",
      name: "Tomato Spinach Pasta",
      desc: "Light weeknight pasta tossed with organic tomatoes and baby spinach.",
      ingredients: "Whole wheat pasta, tomatoes, spinach",
      servings: 2,
      image: prodImg("tomatoes"),
    },
    {
      id: "m4",
      slot: "Snack",
      name: "Fresh Berry & Milk Cup",
      desc: "Chilled sweet strawberries over oats and farm fresh milk.",
      ingredients: "Strawberries, milk, rolled oats",
      servings: 2,
      image: prodImg("strawberries"),
    },
  ],
  Tuesday: [
    {
      id: "m5",
      slot: "Breakfast",
      name: "Fresh Fruit & Milk Oats",
      desc: "Warm rolled oats with farm fresh milk and sweet strawberries.",
      ingredients: "Rolled oats, milk, strawberries",
      servings: 2,
      image: prodImg("milk"),
    },
    {
      id: "m6",
      slot: "Lunch",
      name: "Avocado Garden Salad",
      desc: "Crisp organic spinach, tomatoes, and avocado with lemon dressing.",
      ingredients: "Spinach, avocado, tomatoes",
      servings: 2,
      image: prodImg("spinach"),
    },
    {
      id: "m7",
      slot: "Dinner",
      name: "Roasted Broccoli & Herb Bread",
      desc: "Garlic-roasted broccoli served alongside warm toasted brown bread.",
      ingredients: "Broccoli, brown bread, lemon",
      servings: 2,
      image: prodImg("broccoli"),
    },
  ],
  Wednesday: [
    {
      id: "m8",
      slot: "Breakfast",
      name: "Scrambled Eggs & Orange Juice",
      desc: "Fluffy premium eggs with brown bread toast and fresh orange juice.",
      ingredients: "Eggs, brown bread, orange juice",
      servings: 2,
      image: prodImg("eggs"),
    },
    {
      id: "m9",
      slot: "Lunch",
      name: "Lentil & Spinach Stew",
      desc: "Comforting red lentil stew finished with fresh organic spinach leaves.",
      ingredients: "Red lentils, spinach, tomatoes",
      servings: 2,
      image: prodImg("spinach"),
    },
    {
      id: "m10",
      slot: "Dinner",
      name: "Tomato & Egg Flatbread",
      desc: "Warm toast topped with sautéed tomatoes, eggs, and fresh greens.",
      ingredients: "Brown bread, tomatoes, eggs",
      servings: 2,
      image: prodImg("bread"),
    },
  ],
  Thursday: [
    {
      id: "m11",
      slot: "Breakfast",
      name: "Strawberry Smoothie Bowl",
      desc: "Blended strawberries and farm fresh milk topped with oats.",
      ingredients: "Strawberries, milk, oats",
      servings: 2,
      image: prodImg("strawberries"),
    },
    {
      id: "m12",
      slot: "Lunch",
      name: "Egg & Avocado Rice Bowl",
      desc: "Steamed rice topped with sliced avocado and soft-boiled eggs.",
      ingredients: "Avocado, eggs, rice",
      servings: 2,
      image: prodImg("avocado"),
    },
    {
      id: "m13",
      slot: "Dinner",
      name: "Garlic Broccoli Stir-Fry",
      desc: "Quick wok-tossed broccoli and organic tomatoes with light seasoning.",
      ingredients: "Broccoli, tomatoes, soy sauce",
      servings: 2,
      image: prodImg("broccoli"),
    },
  ],
  Friday: [
    {
      id: "m14",
      slot: "Breakfast",
      name: "Brown Bread Toast & Juice",
      desc: "Crisp toasted slices with chilled fresh orange juice.",
      ingredients: "Brown bread, orange juice",
      servings: 2,
      image: prodImg("orange-juice"),
    },
    {
      id: "m15",
      slot: "Lunch",
      name: "Tomato Basil Soup & Bread",
      desc: "Slow-simmered organic tomato soup with warm toasted bread.",
      ingredients: "Tomatoes, brown bread, garlic",
      servings: 2,
      image: prodImg("tomatoes"),
    },
    {
      id: "m16",
      slot: "Dinner",
      name: "Spinach & Egg Frittata",
      desc: "Pan-set frittata loaded with organic spinach and sweet tomatoes.",
      ingredients: "Eggs, spinach, tomatoes",
      servings: 2,
      image: prodImg("eggs"),
    },
  ],
  Saturday: [
    {
      id: "m17",
      slot: "Breakfast",
      name: "Weekend Egg & Avocado Plate",
      desc: "Two-egg omelette with sliced avocado and fresh strawberries.",
      ingredients: "Eggs, avocado, strawberries",
      servings: 2,
      image: prodImg("avocado"),
    },
    {
      id: "m18",
      slot: "Lunch",
      name: "Spinach & Tomato Tartines",
      desc: "Open-faced toasted bread layered with greens and herbs.",
      ingredients: "Spinach, tomatoes, brown bread",
      servings: 2,
      image: prodImg("spinach"),
    },
    {
      id: "m19",
      slot: "Dinner",
      name: "Family Tomato & Egg Curry",
      desc: "Mild spiced curry simmered with organic tomatoes and boiled eggs.",
      ingredients: "Eggs, tomatoes, spices",
      servings: 4,
      image: prodImg("tomatoes"),
    },
  ],
  Sunday: [
    {
      id: "m20",
      slot: "Breakfast",
      name: "Milk Porridge & Berries",
      desc: "Creamy morning porridge topped with fresh strawberries.",
      ingredients: "Milk, oats, strawberries",
      servings: 2,
      image: prodImg("strawberries"),
    },
    {
      id: "m21",
      slot: "Lunch",
      name: "Herbed Broccoli & Toast",
      desc: "Sunday steamed broccoli with garlic oil and crusty brown bread.",
      ingredients: "Broccoli, brown bread",
      servings: 2,
      image: prodImg("broccoli"),
    },
    {
      id: "m22",
      slot: "Dinner",
      name: "Light Avocado Tomato Toast",
      desc: "Easy Sunday evening toast with avocado and organic tomatoes.",
      ingredients: "Brown bread, avocado, tomatoes",
      servings: 2,
      image: prodImg("bread"),
    },
  ],
};

export const SHOPPING_LIST_CATEGORIES = [
  "Fruits",
  "Vegetables",
  "Dairy & Eggs",
  "Bakery",
  "Pantry Essentials",
  "Beverages",
] as const;

export type ShoppingListCategory = (typeof SHOPPING_LIST_CATEGORIES)[number];

export interface SmartShoppingItem {
  id: string;
  category: ShoppingListCategory;
  ingredient: string;
  qty: number;
  productId: string | null;
  matchedName: string | null;
  unit: string | null;
  store: string | null;
  price: number | null;
  oldPrice: number | null;
  purchased: boolean;
  image: string | null;
}

function matchedItem(
  id: string,
  productId: string,
  ingredient: string,
  qty: number,
  purchased = false,
): SmartShoppingItem {
  const p = findProduct(productId);
  return {
    id,
    category: p.category as ShoppingListCategory,
    ingredient,
    qty,
    productId: p.id,
    matchedName: p.name,
    unit: p.unit,
    store: p.store,
    price: p.price,
    oldPrice: p.oldPrice ?? null,
    purchased,
    image: p.image,
  };
}

export const INITIAL_SHOPPING_ITEMS: SmartShoppingItem[] = [
  matchedItem("si-avocado", "avocado", "Fresh Avocados (2 kg)", 2, false),
  matchedItem("si-strawberries", "strawberries", "Sweet Strawberries (1 kg)", 2, false),
  matchedItem("si-spinach", "spinach", "Organic Spinach (500 g)", 2, false),
  matchedItem("si-broccoli", "broccoli", "Fresh Broccoli (1 kg)", 2, false),
  matchedItem("si-tomatoes", "tomatoes", "Organic Tomatoes (2 kg)", 2, false),
  matchedItem("si-eggs", "eggs", "Premium Eggs (24 pcs)", 2, false),
  matchedItem("si-milk", "milk", "Farm Fresh Milk (2 litres)", 2, true),
  matchedItem("si-bread", "bread", "Brown Bread (2 packs)", 2, false),
  {
    id: "si-lentils",
    category: "Pantry Essentials",
    ingredient: "Red Lentils / Masoor Dal (500 g)",
    qty: 1,
    productId: null,
    matchedName: null,
    unit: null,
    store: null,
    price: null,
    oldPrice: null,
    purchased: false,
    image: null,
  },
  matchedItem("si-juice", "orange-juice", "Fresh Orange Juice (1 litre)", 1, true),
];

export interface SavedShoppingListRecord {
  id: string;
  name: string;
  date: string;
  items: number;
  subtotal: number;
}

export const INITIAL_SAVED_LISTS: SavedShoppingListRecord[] = [
  { id: "sl-1", name: "Week of Dec 21 — Family Plan", date: "20 Dec 2026", items: 10, subtotal: 2150 },
  { id: "sl-2", name: "Quick 3-Day High Protein", date: "14 Dec 2026", items: 6, subtotal: 1290 },
  { id: "sl-3", name: "Budget Weekday Essentials", date: "07 Dec 2026", items: 8, subtotal: 1040 },
];

const UNAVAILABLE_PREVIEW_IDS = new Set(["si-strawberries", "si-eggs", "si-bread"]);

export function isItemUnavailable(item: SmartShoppingItem, state: PlanUiState): boolean {
  const unmatched = state === "no-match" || !item.matchedName;
  return !unmatched && state === "partial-unavailable" && UNAVAILABLE_PREVIEW_IDS.has(item.id);
}

/* -------------------------------------------------------------------------- */
/*  AI Product Recommendations & Alternatives types & mock data               */
/*  Source: stitch/ai_product_recommendations_alternatives_ui.html            */
/*  productId maps each Stitch listing to a live /shop/[id] catalogue item.   */
/* -------------------------------------------------------------------------- */

export type RecommendationSectionKey = "similar" | "budget" | "together" | "meal";

export type RecommendationUiState =
  | "available"
  | "loading"
  | "empty"
  | "catalogue-unavailable"
  | "error"
  | "limit"
  | "out-of-stock"
  | "price-changed"
  | "cart-feedback";

export type RecommendationContext = "pdp" | "shop" | "assistant";

export interface RecommendationItem {
  id: string;
  productId: string;
  section: RecommendationSectionKey;
  name: string;
  store: string;
  category: "produce" | "bakery-eggs" | "dairy-pantry";
  unit: string;
  unitComparable: string;
  price: number;
  originalPrice: number | null;
  discountLabel: string | null;
  savingsVsAnchor: string;
  stock: string;
  outOfStock: boolean;
  priceChangedFrom: number | null;
  reason: string;
  image: string;
}

/** Stitch PRODUCT listings with catalogue `productId` for Add-to-Cart. */
export const RECOMMENDATION_ITEMS: RecommendationItem[] = [
  {
    id: "p1",
    productId: "avocado",
    section: "similar",
    name: "Local Ripened Avocados",
    store: "Dhaka Fresh Market",
    category: "produce",
    unit: "500g pack",
    unitComparable: "৳45 / 100g",
    price: 225,
    originalPrice: 270,
    discountLabel: "17% off",
    savingsVsAnchor: "Save ৳65",
    stock: "In Stock",
    outOfStock: false,
    priceChangedFrom: 210,
    reason: "Same produce category · Lower price per 100g",
    image: findProduct("avocado").image,
  },
  {
    id: "p2",
    productId: "avocado",
    section: "similar",
    name: "Organic Avocado Trio",
    store: "Sunrise Organic Mart",
    category: "produce",
    unit: "3 pcs · ~510g",
    unitComparable: "৳65 / 100g",
    price: 330,
    originalPrice: 360,
    discountLabel: "8% off",
    savingsVsAnchor: "—",
    stock: "Low Stock (4 left)",
    outOfStock: false,
    priceChangedFrom: null,
    reason: "Same category · Larger family pack",
    image: findProduct("avocado").image,
  },
  {
    id: "p3",
    productId: "spinach",
    section: "similar",
    name: "Baby Spinach Leaves",
    store: "Green Valley Grocers",
    category: "produce",
    unit: "250g pack",
    unitComparable: "৳56 / 100g",
    price: 140,
    originalPrice: null,
    discountLabel: null,
    savingsVsAnchor: "Save ৳150",
    stock: "In Stock",
    outOfStock: false,
    priceChangedFrom: null,
    reason: "Same store · Fresh salad produce",
    image: findProduct("spinach").image,
  },
  {
    id: "p4",
    productId: "broccoli",
    section: "budget",
    name: "Fresh Green Broccoli",
    store: "Dhaka Fresh Market",
    category: "produce",
    unit: "400g head",
    unitComparable: "৳30 / 100g",
    price: 120,
    originalPrice: 150,
    discountLabel: "20% off",
    savingsVsAnchor: "Save ৳170",
    stock: "In Stock",
    outOfStock: false,
    priceChangedFrom: null,
    reason: "Under ৳150 · Nutrient-dense produce",
    image: findProduct("broccoli").image,
  },
  {
    id: "p5",
    productId: "tomatoes",
    section: "budget",
    name: "Vine Ripened Tomatoes",
    store: "Green Valley Grocers",
    category: "produce",
    unit: "500g pack",
    unitComparable: "৳22 / 100g",
    price: 110,
    originalPrice: null,
    discountLabel: null,
    savingsVsAnchor: "Save ৳180",
    stock: "In Stock",
    outOfStock: false,
    priceChangedFrom: 95,
    reason: "Same store · Budget produce staple",
    image: findProduct("tomatoes").image,
  },
  {
    id: "p6",
    productId: "red-apples",
    section: "budget",
    name: "Seedless Green Grapes",
    store: "Sunrise Organic Mart",
    category: "produce",
    unit: "500g punnet",
    unitComparable: "৳48 / 100g",
    price: 240,
    originalPrice: 280,
    discountLabel: "14% off",
    savingsVsAnchor: "Save ৳50",
    stock: "In Stock",
    outOfStock: false,
    priceChangedFrom: null,
    reason: "৳50 less than anchor item",
    image: findProduct("red-apples").image,
  },
  {
    id: "p7",
    productId: "bread",
    section: "together",
    name: "Whole Wheat Sourdough Loaf",
    store: "Green Valley Grocers",
    category: "bakery-eggs",
    unit: "450g loaf",
    unitComparable: "৳42 / 100g",
    price: 190,
    originalPrice: null,
    discountLabel: null,
    savingsVsAnchor: "—",
    stock: "In Stock",
    outOfStock: false,
    priceChangedFrom: null,
    reason: "Paired in 62% of avocado orders",
    image: findProduct("bread").image,
  },
  {
    id: "p8",
    productId: "eggs",
    section: "together",
    name: "Farm Fresh Free-Range Eggs",
    store: "Sunrise Organic Mart",
    category: "bakery-eggs",
    unit: "6 pcs",
    unitComparable: "৳27 / pc",
    price: 165,
    originalPrice: 180,
    discountLabel: "8% off",
    savingsVsAnchor: "—",
    stock: "In Stock",
    outOfStock: true,
    priceChangedFrom: null,
    reason: "Frequently bought with sourdough & avocado",
    image: findProduct("eggs").image,
  },
  {
    id: "p9",
    productId: "strawberries",
    section: "together",
    name: "Fresh Strawberries",
    store: "Dhaka Fresh Market",
    category: "produce",
    unit: "250g box",
    unitComparable: "৳56 / 100g",
    price: 140,
    originalPrice: 165,
    discountLabel: "15% off",
    savingsVsAnchor: "—",
    stock: "In Stock",
    outOfStock: false,
    priceChangedFrom: null,
    reason: "Popular breakfast basket addition",
    image: findProduct("strawberries").image,
  },
  {
    id: "p10",
    productId: "orange-juice",
    section: "meal",
    name: "Cold-Pressed Orange Juice",
    store: "Green Valley Grocers",
    category: "dairy-pantry",
    unit: "1 litre bottle",
    unitComparable: "৳24 / 100ml",
    price: 240,
    originalPrice: 275,
    discountLabel: "13% off",
    savingsVsAnchor: "—",
    stock: "In Stock",
    outOfStock: false,
    priceChangedFrom: null,
    reason: "Matched to morning breakfast pairing",
    image: findProduct("orange-juice").image,
  },
  {
    id: "p11",
    productId: "milk",
    section: "meal",
    name: "Pasture-Raised Whole Milk",
    store: "Dhaka Fresh Market",
    category: "dairy-pantry",
    unit: "1 litre carton",
    unitComparable: "৳13 / 100ml",
    price: 130,
    originalPrice: null,
    discountLabel: null,
    savingsVsAnchor: "—",
    stock: "In Stock",
    outOfStock: false,
    priceChangedFrom: null,
    reason: "Matched to breakfast beverage pairing",
    image: findProduct("milk").image,
  },
  {
    id: "p12",
    productId: "avocado",
    section: "meal",
    name: "Sliced Avocado Salad Pack",
    store: "Sunrise Organic Mart",
    category: "produce",
    unit: "220g tray",
    unitComparable: "৳95 / 100g",
    price: 210,
    originalPrice: null,
    discountLabel: null,
    savingsVsAnchor: "Save ৳80",
    stock: "In Stock",
    outOfStock: false,
    priceChangedFrom: null,
    reason: "Ready-to-serve breakfast option",
    image: findProduct("avocado").image,
  },
];

export const DEFAULT_COMPARE_IDS = ["p1", "p2", "p4"];

export const RECOMMENDATION_STORES = [
  "Green Valley Grocers",
  "Dhaka Fresh Market",
  "Sunrise Organic Mart",
] as const;

export const RECOMMENDATION_CONTEXT_COPY: Record<
  RecommendationContext,
  { eyebrow: string; title: string }
> = {
  pdp: {
    eyebrow: "Currently viewing on Product Details",
    title: "Organic Hass Avocados (2 pcs · ~340g) — Green Valley Grocers · ৳290",
  },
  shop: {
    eyebrow: "Shop Page Recommendation Strip",
    title: "Personalized picks based on Fresh Produce & Bakery browsing",
  },
  assistant: {
    eyebrow: "AI Shopping Assistant Inline Cards",
    title: 'Matched to your request: "Find affordable breakfast & avocado swaps"',
  },
};
