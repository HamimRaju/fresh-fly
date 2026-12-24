/**
 * Phase-1 mock support tickets for the Admin Help & Support screen —
 * converted faithfully from stitch admin_help_support_management
 * (demo ticket array in the Stitch script).
 * TODO(phase-2): replace with GET/PATCH /api/admin/support-tickets —
 * admin rights and ticket ownership must be enforced server-side.
 */

export type TicketRequesterType = "Customer" | "Store Manager";
export type TicketPriority = "Urgent" | "High" | "Normal" | "Low";
export type TicketStatus = "Open" | "In Progress" | "Resolved";

/** `public` = admin reply visible to the requester; `internal` = admin-only note. */
export interface TicketMessage {
  sender: string;
  from: "requester" | "public" | "internal";
  text: string;
  time: string;
  attachment?: string;
}

export interface AdminTicket {
  id: string;
  requester: string;
  requesterType: TicketRequesterType;
  subject: string;
  category: string;
  priority: TicketPriority;
  /** Sort helper: higher = more urgent (converted from the Stitch array). */
  priorityRank: number;
  status: TicketStatus;
  created: string;
  updated: string;
  /** Epoch seconds of creation, for Newest/Oldest/Date filters. */
  ts: number;
  context: string;
  orderRef?: string;
  messages: TicketMessage[];
}

export const SUPPORT_CATEGORIES = [
  "Order & Delivery",
  "Payment & Refund",
  "Store Operations",
  "Account & Access",
] as const;

export const TICKET_PRIORITIES: TicketPriority[] = ["Urgent", "High", "Normal", "Low"];
export const TICKET_STATUSES: TicketStatus[] = ["Open", "In Progress", "Resolved"];

/** Demo rows from admin_help_support_management.js (lines 65–154). */
export const ADMIN_TICKETS: AdminTicket[] = [
  {
    id: "SUP-4091",
    subject: "SSLCommerz IPN delayed for Order #FF-90480",
    requester: "Tariqul Islam",
    requesterType: "Customer",
    category: "Payment & Refund",
    priority: "Urgent",
    priorityRank: 4,
    status: "Open",
    created: "20 Dec 2026, 10:12 AM",
    updated: "10m ago",
    ts: 1797761520,
    context: "Order #FF-90480 • GreenLeaf Organics",
    orderRef: "FF-90480",
    messages: [
      {
        sender: "Tariqul Islam",
        from: "requester",
        time: "20 Dec 2026, 10:12 AM",
        text: "My payment was deducted via SSLCommerz, but the order page still shows awaiting payment.",
        attachment: "receipt-90480.png (184 KB)",
      },
    ],
  },
  {
    id: "SUP-4088",
    subject: "Request to update store pickup hours for weekend",
    requester: "Rafiqul Islam",
    requesterType: "Store Manager",
    category: "Store Operations",
    priority: "Normal",
    priorityRank: 2,
    status: "In Progress",
    created: "20 Dec 2026, 08:40 AM",
    updated: "42m ago",
    ts: 1797756000,
    context: "Store: GreenLeaf Organics",
    messages: [
      {
        sender: "Rafiqul Islam",
        from: "requester",
        time: "20 Dec 2026, 08:40 AM",
        text: "We would like to extend Friday & Saturday dispatch hours until 10:00 PM.",
      },
      {
        sender: "Sarah Chen",
        from: "public",
        time: "20 Dec 2026, 09:15 AM",
        text: "Reviewing your rider zone coverage for the extended evening window.",
      },
    ],
  },
  {
    id: "SUP-4084",
    subject: "Missing organic tomatoes from delivered basket",
    requester: "Nusrat Jahan",
    requesterType: "Customer",
    category: "Order & Delivery",
    priority: "High",
    priorityRank: 3,
    status: "In Progress",
    created: "19 Dec 2026, 06:15 PM",
    updated: "3h ago",
    ts: 1797704100,
    context: "Order #FF-90455 • Dhaka Daily Basket",
    orderRef: "FF-90455",
    messages: [
      {
        sender: "Nusrat Jahan",
        from: "requester",
        time: "19 Dec 2026, 06:15 PM",
        text: "Order arrived on time, but the 1kg Roma tomatoes pack was missing from the bag.",
        attachment: "bag-photo.jpg (310 KB)",
      },
      {
        sender: "Sarah Chen",
        from: "internal",
        time: "19 Dec 2026, 07:02 PM",
        text: "Checked store packing log; Dhaka Daily Basket confirmed 1 item short-packed. Eligible for partial refund.",
      },
    ],
  },
  {
    id: "SUP-4079",
    subject: "Unable to reset store manager 2FA recovery email",
    requester: "Kamrul Hasan",
    requesterType: "Store Manager",
    category: "Account & Access",
    priority: "Normal",
    priorityRank: 2,
    status: "Open",
    created: "19 Dec 2026, 11:20 AM",
    updated: "1d ago",
    ts: 1797679200,
    context: "Store: Bengal Harvest Co.",
    messages: [
      {
        sender: "Kamrul Hasan",
        from: "requester",
        time: "19 Dec 2026, 11:20 AM",
        text: "Our secondary manager left the team and we need to update the recovery email.",
      },
    ],
  },
  {
    id: "SUP-4072",
    subject: "Refund confirmation for cancelled order #FF-90450",
    requester: "Nadia Karim",
    requesterType: "Customer",
    category: "Payment & Refund",
    priority: "Low",
    priorityRank: 1,
    status: "Resolved",
    created: "15 Dec 2026, 11:30 AM",
    updated: "5d ago",
    ts: 1797334200,
    context: "Order #FF-90450 • Dhaka Daily Basket",
    orderRef: "FF-90450",
    messages: [
      {
        sender: "Nadia Karim",
        from: "requester",
        time: "15 Dec 2026, 11:30 AM",
        text: "Just confirming when the ৳700 refund will reflect on my card.",
      },
      {
        sender: "Sarah Chen",
        from: "public",
        time: "15 Dec 2026, 12:05 PM",
        text: "Your ৳700 refund was settled by SSLCommerz on 15 Dec. It typically posts within 2–3 banking days.",
      },
    ],
  },
];
