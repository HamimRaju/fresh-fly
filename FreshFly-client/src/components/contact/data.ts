/**
 * Static Contact-page content from the approved Stitch design
 * (stitch/freshfly_contact_us.html). No backend needed yet — the form is
 * validated client-side and clearly marked for the Phase-2 API.
 * Images: Stitch's lh3 links are session-bound; local /stitch assets and a
 * verified Unsplash support photo are used instead.
 */

export const CONTACT_IMAGES = {
  supportSpecialist:
    "https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?auto=format&fit=crop&w=1200&q=70",
  produceBasket:
    "/stitch/promo-basket.jpg",
  ctaBasket:
    "/stitch/hero-1.jpg",
} as const;

export const TRUST_HIGHLIGHTS = [
  { icon: "support_agent", label: "Friendly Customer Support" },
  { icon: "bolt", label: "Quick Assistance" },
  { icon: "verified", label: "Reliable Service" },
] as const;

export interface ContactChannel {
  icon: string;
  tag: string;
  title: string;
  copy: string;
}

/** Three direct-channel cards; contact values are rendered per card. */
export const CONTACT_CHANNELS: Record<"support" | "partners" | "location", ContactChannel> = {
  support: {
    icon: "headset_mic",
    tag: "Orders",
    title: "Customer Support",
    copy: "For order and shopping assistance.",
  },
  partners: {
    icon: "work",
    tag: "Partners",
    title: "Business Partnerships",
    copy: "For grocery store and partnership inquiries.",
  },
  location: {
    icon: "location_on",
    tag: "Hub",
    title: "Our Location",
    copy: "Connecting local grocery stores and customers.",
  },
};

export const CONTACT_SUBJECTS = [
  "General Inquiry",
  "Order Support",
  "Delivery Issue",
  "Payment Issue",
  "Partnership Inquiry",
  "Other",
] as const;

export const FAQS = [
  {
    q: "How can I place an order on FreshFly?",
    a: "Browse categories or search for your favorite groceries in the FreshFly Shop, add items to your cart, choose your delivery slot, and complete checkout in just a few taps.",
  },
  {
    q: "How can I track my grocery order?",
    a: "Once your order is confirmed, you receive real-time status updates from store packing to courier dispatch until your groceries arrive at your doorstep.",
  },
  {
    q: "What payment methods are available?",
    a: "FreshFly supports debit and credit cards, popular mobile wallets, and cash on delivery for flexible everyday grocery checkout.",
  },
  {
    q: "Can I cancel an order?",
    a: "Yes, you can request a cancellation before your order is packed for dispatch. If it is already on the way, reach out to our support team for quick assistance.",
  },
  {
    q: "How can I become a grocery partner?",
    a: 'Select "Partnership Inquiry" in the contact form above or email business@freshfly.com with your store details and neighborhood coverage.',
  },
  {
    q: "How can I contact customer support?",
    a: "Send us a message using the form on this page or email support@freshfly.com anytime. Our team responds promptly to help with orders and deliveries.",
  },
];
