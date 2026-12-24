/**
 * Phase-1 mock content for the Help & Support Center (converted from
 * stitch/freshfly_customer_support_help_center.html). FAQ answers mirror the
 * customer flows already implemented (/orders, /profile, /wishlist).
 * TODO(phase-2): replace tickets/FAQs with GET /api/support/*.
 */

export const SUPPORT_CATEGORY_OPTIONS = [
  "Orders & Delivery",
  "Payments & Refunds",
  "Products & Availability",
  "Cart & Wishlist",
  "Account & Security",
  "Coupons & Offers",
] as const;

export type SupportCategory = (typeof SUPPORT_CATEGORY_OPTIONS)[number];

export const POPULAR_SEARCHES = [
  { label: "Track order", query: "track my order" },
  { label: "Cancel order", query: "can I cancel" },
  { label: "Refund status", query: "refund" },
  { label: "Reset password", query: "reset my password" },
] as const;

export interface SupportTopic {
  category: SupportCategory;
  blurb: string;
  question: string;
}

export const SUPPORT_TOPICS: SupportTopic[] = [
  { category: "Orders & Delivery", blurb: "Tracking, cancellations, and delivery windows.", question: "How can I track my order?" },
  { category: "Payments & Refunds", blurb: "SSLCommerz, Cash on Delivery, and refund timelines.", question: "How can I check my refund status?" },
  { category: "Products & Availability", blurb: "Stock updates, seasonal produce, and pricing.", question: "How do I know if a product is available?" },
  { category: "Cart & Wishlist", blurb: "Saved groceries, quantities, and checkout prep.", question: "How can I remove an item from my wishlist?" },
  { category: "Account & Security", blurb: "Profile updates, passwords, and Dhaka addresses.", question: "How do I reset my password?" },
  { category: "Coupons & Offers", blurb: "Applying promo codes like FRESH10 at checkout.", question: "Ask about a promo code" },
];

export interface Faq {
  id: string;
  category: SupportCategory | "Products & Shopping" | "Account";
  question: string;
  answer: string;
}

export const FAQS: Faq[] = [
  {
    id: "track", category: "Orders & Delivery", question: "How can I track my order?",
    answer: "Open My Orders and select Track Order or View Details on any active order to see its confirmed fulfillment milestones.",
  },
  {
    id: "cancel", category: "Orders & Delivery", question: "Can I cancel an order?",
    answer: "Yes — orders in Processing or Confirmed status can be cancelled from the Order Details page before dispatch.",
  },
  {
    id: "delayed", category: "Orders & Delivery", question: "What should I do if my order is delayed?",
    answer: "Check the latest milestone in Order Details. If your delivery window has passed, submit an Order Support request below with your Order ID.",
  },
  {
    id: "damaged", category: "Orders & Delivery", question: "What if an item is missing or damaged?",
    answer: "Use the support form below, select Orders & Delivery, include your Order ID, and attach a photo if an item arrived damaged.",
  },
  {
    id: "pay-methods", category: "Payments & Refunds", question: "Which payment methods are supported?",
    answer: "FreshFly supports online payments via SSLCommerz (cards, bKash, Nagad, mobile banking) as well as Cash on Delivery in eligible areas.",
  },
  {
    id: "pay-fails", category: "Payments & Refunds", question: "What happens if an online payment fails?",
    answer: "Your order remains in Processing with a Pending or Failed payment badge. You can safely retry payment from My Orders or Order Details.",
  },
  {
    id: "refund", category: "Payments & Refunds", question: "How can I check my refund status?",
    answer: "Open the cancelled order in Order Details to view the Payment Status badge (Refunded) and confirmed refund reference.",
  },
  {
    id: "cod", category: "Payments & Refunds", question: "Can I pay with Cash on Delivery?",
    answer: "Yes, select Cash on Delivery during checkout to pay in BDT when your groceries arrive.",
  },
  {
    id: "available", category: "Products & Shopping", question: "How do I know if a product is available?",
    answer: "Each product card in the Shop and My Wishlist displays live availability (In Stock, Out of Stock, or Unavailable).",
  },
  {
    id: "price", category: "Products & Shopping", question: "Why did a product price change?",
    answer: "Fresh produce prices reflect daily farm harvests and seasonal promotions. Wishlist cards highlight any price changes since you saved the item.",
  },
  {
    id: "wishlist-remove", category: "Products & Shopping", question: "How can I remove an item from my wishlist?",
    answer: "Click the close (×) icon on any wishlist card, or select multiple items and choose Remove from the toolbar.",
  },
  {
    id: "profile-update", category: "Account", question: "How can I update my profile?",
    answer: "Go to Profile Settings and select Edit Information to update your name, phone, or photo.",
  },
  {
    id: "password", category: "Account", question: "How do I reset my password?",
    answer: "Use the Security & Password section in Profile Settings, or visit the Forgot Password page.",
  },
  {
    id: "address", category: "Account", question: "How can I manage delivery addresses?",
    answer: "Open Profile Settings to add, edit, delete, or set a default Bangladesh delivery address.",
  },
];

export type TicketStatus = "In Progress" | "Resolved" | "Open";

export interface SupportTicket {
  id: string;
  subject: string;
  category: string;
  date: string;
  status: TicketStatus;
  note: string;
}

export const SAMPLE_TICKETS: SupportTicket[] = [
  {
    id: "#SUP-1084", subject: "Missing spinach bundle in #FF-2026-1041", category: "Orders & Delivery",
    date: "18 Dec 2026", status: "In Progress",
    note: "Hub team is verifying the packing weight log for order #FF-2026-1041.",
  },
  {
    id: "#SUP-1062", subject: "SSLCommerz payment confirmation check", category: "Payments & Refunds",
    date: "12 Dec 2026", status: "Resolved",
    note: "Verified single charge settled; duplicate authorization released automatically.",
  },
];

export const SUPPORT_CONTACT = {
  email: "support@freshfly.com",
  phone: "[+880 1XXX-XXXXXX placeholder]",
  hours: "[Operating hours configured by store]",
  sla: "[Response SLA configured by store]",
} as const;
