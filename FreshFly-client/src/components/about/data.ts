/**
 * Static About-page content from the approved Stitch design
 * (stitch/freshfly_about_us.html). No backend needed.
 * Images: Stitch's lh3.googleusercontent.com links are session-bound (they
 * redirect to Google sign-in), so we serve the already-exported assets from
 * public/stitch/ instead — same visual identity as the home page.
 */

export const ABOUT_IMAGES = {
  heroBasket:
    "/stitch/promo-basket.jpg",
  farmerGreens:
    "/stitch/step-farm.jpg",
  doorstepDelivery:
    "/stitch/step-delivery.jpg",
  transportToFreshFly:
    "/stitch/step-transport.jpg",
  customerOrder:
    "/stitch/step-order.jpg",
  bentoBasket:
    "https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=1200&q=70",
  ctaBasket:
    "/stitch/hero-1.jpg",
} as const;

export interface CoreValue {
  icon: string;
  title: string;
  copy: string;
}

export const CORE_VALUES: CoreValue[] = [
  {
    icon: "eco",
    title: "Freshness First",
    copy: "We value fresh products and thoughtful grocery selection.",
  },
  {
    icon: "favorite",
    title: "Customer Focus",
    copy: "We put customer convenience and satisfaction at the center of our experience.",
  },
  {
    icon: "verified_user",
    title: "Trust & Reliability",
    copy: "We aim to create a dependable marketplace experience.",
  },
  {
    icon: "trending_up",
    title: "Continuous Improvement",
    copy: "We keep improving how people discover and shop for groceries.",
  },
];

export interface JourneyStep {
  image: string;
  alt: string;
  title: string;
  copy: string;
}

export const JOURNEY_STEPS: JourneyStep[] = [
  {
    image: ABOUT_IMAGES.farmerGreens,
    alt: "Fresh from the Farm",
    title: "Fresh from the Farm",
    copy: "Hand-picked seasonal produce harvested directly from trusted agricultural fields.",
  },
  {
    image: ABOUT_IMAGES.transportToFreshFly,
    alt: "Transport to FreshFly",
    title: "Transport to FreshFly",
    copy: "Carefully sorted and transported to local FreshFly partner stores for quality checks.",
  },
  {
    image: ABOUT_IMAGES.customerOrder,
    alt: "Customer Places an Order",
    title: "Customer Places an Order",
    copy: "Browse curated aisles, fill your basket, and complete checkout in seconds.",
  },
  {
    image: ABOUT_IMAGES.doorstepDelivery,
    alt: "Delivery to Your Door",
    title: "Delivery to Your Door",
    copy: "Friendly couriers deliver your fresh groceries right to your doorstep.",
  },
];

export const STATS = [
  { value: "500+", label: "Grocery Products" },
  { value: "50+", label: "Grocery Categories" },
  { value: "1000+", label: "Happy Customers" },
  { value: "20+", label: "Grocery Partners" },
];

export interface BentoFeature {
  icon: string;
  title: string;
  copy: string;
}

/** WhyChooseFreshFly bento grid — feature 1 (wide, with image) and 6 (strip) are rendered inline. */
export const BENTO_FEATURES: Record<"selection" | "prices" | "delivery" | "ordering", BentoFeature> = {
  selection: {
    icon: "spa",
    title: "Fresh Grocery Selection",
    copy: "Carefully curated produce, dairy, bakery, and pantry essentials picked for peak freshness.",
  },
  prices: {
    icon: "sell",
    title: "Competitive Prices",
    copy: "Fair everyday pricing alongside flash deals and seasonal bundle savings.",
  },
  delivery: {
    icon: "local_shipping",
    title: "Reliable Delivery",
    copy: "Temperature-aware handling and punctual doorstep delivery you can count on.",
  },
  ordering: {
    icon: "touch_app",
    title: "Easy Ordering Experience",
    copy: "Intuitive search, smart category aisles, and effortless one-tap cart updates.",
  },
};
