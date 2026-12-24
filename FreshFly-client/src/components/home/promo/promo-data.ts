/**
 * Promotional campaign popup content — converted from
 * `stitch/freshfly_promotional_campaign_popup (1).html`.
 * Keep copy/artwork here so the popup component stays presentational.
 */

export const PROMO_IMAGE_ALT =
  "FreshFly grocery basket filled with fresh strawberries, avocados, broccoli, oranges, tomatoes, artisan bread, and milk";

/** Original Stitch artwork; falls back to the local promo basket if it cannot load. */
export const PROMO_IMAGE_SRC =
  "https://lh3.googleusercontent.com/aida/ALJJyrBjV2lRHXGO9tqeple9XxvEUIzXDqdM16B_oAyPLFTyOSTmMPCv1_0vSie_SFrVT-JWJKPMsu6Nmm8-aaZ9rkpTiBoFQgkghlDSIWtNF06mEDeDHf5LH7NUy9dl7FvJe2Bua-a6sy9bBm84MKi1mz8OWz4A7B2-co6Fmi8NFQL4knLBqRMvo9HWbn6yE5N4hn6NyAepWn88Dbd6Go-C2dCnZqxSflyZq5DIdT9F74g2Qyw-Xug8dvqDz3lYSQim";
export const PROMO_IMAGE_FALLBACK_SRC = "/stitch/promo-basket.jpg";

export const PROMO_HEADLINE = "Big savings, fresh living!";
export const PROMO_OFFER = "Up to 50% off";
export const PROMO_SUBHEADLINE = "Your Daily Groceries, Now at Better Prices!";

export interface PromoOffer {
  discount: string;
  label: string;
  /** Material Symbols name, rendered via the shared Icon component. */
  icon: string;
}

export const PROMO_OFFERS: PromoOffer[] = [
  { discount: "40% OFF", label: "Fresh Fruits & Vegetables", icon: "nutrition" },
  { discount: "30% OFF", label: "Dairy & Daily Essentials", icon: "egg_alt" },
  { discount: "25% OFF", label: "Household Products", icon: "cleaning_services" },
];

export type PandaMode = "cheer" | "run" | "jump-cta" | "return";

export interface PandaActivity {
  mode: PandaMode;
  signLabel: string;
  ctaPulse: boolean;
  duration: number;
}

/** Panda choreography from the source script — cycles while the popup is open. */
export const PANDA_ACTIVITIES: PandaActivity[] = [
  { mode: "cheer", signLabel: "50% OFF", ctaPulse: false, duration: 2200 },
  { mode: "run", signLabel: "SHOP NOW!", ctaPulse: false, duration: 1100 },
  { mode: "jump-cta", signLabel: "BUY NOW! 👇", ctaPulse: true, duration: 2600 },
  { mode: "return", signLabel: "SAVE BIG!", ctaPulse: false, duration: 1200 },
];

/** Session-scoped dismissal so the popup does not reappear on every homepage visit. */
export const PROMO_DISMISSED_KEY = "freshfly:promo-dismissed";
