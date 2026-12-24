import { Award, BadgePercent, CreditCard, Heart, Leaf, Package, ShieldCheck, ShoppingBasket, Sun, Ticket, Truck, type LucideIcon } from "lucide-react";

export interface HeroSlide {
  image: string;
  label: string;
  line1: string;
  line2: string;
}

export const HERO_SLIDES: HeroSlide[] = [
  { image: "/stitch/hero-1.jpg", label: "Fresh Produce", line1: "Groceries at your door,", line2: "before dinner." },
  { image: "/stitch/hero-2.jpg", label: "Pantry Staples", line1: "Pantry staples,", line2: "stocked right." },
  { image: "/stitch/hero-3.jpg", label: "Same-Day Delivery", line1: "Fresh tonight,", line2: "zero errands." },
];

export interface Perk { icon: LucideIcon; title: string; description: string; }

export const PERKS: Perk[] = [
  { icon: Truck, title: "Free Delivery", description: "Free delivery on selected orders." },
  { icon: BadgePercent, title: "Extra 50% Off", description: "Enjoy additional savings on selected brands." },
  { icon: Ticket, title: "Exclusive Voucher", description: "Unlock special grocery shopping vouchers." },
  { icon: Sun, title: "Summer Sale", description: "Fresh seasonal products at special prices." },
  { icon: Award, title: "Loyalty Rewards", description: "Earn rewards every time you shop." },
  { icon: BadgePercent, title: "Promo Codes", description: "Apply exclusive promo codes at checkout." },
];

export interface Feature { icon: LucideIcon; title: string; description: string; }

export const FEATURES: Feature[] = [
  { icon: Leaf, title: "Farm-Fresh Sourcing", description: "Discover fresh fruits and vegetables carefully selected for everyday quality." },
  { icon: ShieldCheck, title: "Quality Checked", description: "Products are selected with attention to freshness, quality, and condition." },
  { icon: ShoppingBasket, title: "Wide Product Selection", description: "Explore fruits, vegetables, dairy, bakery, and everyday grocery essentials." },
  { icon: BadgePercent, title: "Affordable Prices", description: "Enjoy competitive grocery prices and exciting discounts on selected products." },
  { icon: Package, title: "Careful Packaging", description: "Your grocery items are handled and packed with care before delivery." },
  { icon: CreditCard, title: "Secure Checkout", description: "Shop confidently with convenient and secure payment options." },
  { icon: Truck, title: "Fast Delivery", description: "Get your grocery essentials delivered conveniently to your doorstep." },
  { icon: Heart, title: "Customer Satisfaction", description: "We focus on a convenient, reliable, and enjoyable grocery shopping experience." },
];

export interface JourneyStep { image: string; title: string; description: string; }

export const STEPS: JourneyStep[] = [
  { image: "/stitch/step-farm.jpg", title: "Fresh From the Farm", description: "Our journey begins with farmers harvesting fresh vegetables and quality produce directly from the fields." },
  { image: "/stitch/step-transport.jpg", title: "On the Way to FreshFly", description: "Freshly harvested products are carefully transported to our grocery partners for sorting and preparation." },
  { image: "/stitch/step-order.jpg", title: "Order Your Groceries", description: "Explore your favorite products, add them to your cart, and place your grocery order in just a few simple steps." },
  { image: "/stitch/step-delivery.jpg", title: "Delivered to Your Door", description: "Our delivery partner brings your selected groceries straight to your doorstep, ready for your everyday needs." },
];

export interface Testimonial { avatar: string; quote: string; name: string; role: string; }

export const TESTIMONIALS: Testimonial[] = [
  { avatar: "/stitch/avatar-maya.jpg", quote: "The avocados and strawberries always arrive perfectly ripe. FreshFly saved me two hours every Sunday.", name: "Maya Lin", role: "Weekly Shopper" },
  { avatar: "/stitch/avatar-daniel.jpg", quote: "Live delivery tracking and local bakery options make FreshFly our go-to for quick weekday dinners.", name: "Daniel Brooks", role: "Verified Customer" },
  { avatar: "/stitch/avatar-sofia.jpg", quote: "Clean packaging, great weekly deals, and super friendly couriers. Everything feels thoughtfully curated.", name: "Sofia Patel", role: "Home Chef" },
];

export const KEN_BURNS = ["animate-ken-burns-1", "animate-ken-burns-2", "animate-ken-burns-3"];
export const LEAF_DELAYS = ["0s", "", "1.2s", "0.6s"];
