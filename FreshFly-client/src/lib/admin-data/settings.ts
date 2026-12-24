/**
 * Phase-1 mock data for the Admin Settings screen — converted from the
 * Stitch admin_profile_settings panel (notification groups, active
 * sessions, platform preferences, and administrative activity rows).
 * Default on/off states match the Stitch checkboxes.
 * TODO(phase-2): replace with GET/PATCH /api/admin/settings — password
 * change and session revocation go through Better Auth server-side;
 * never handle passwords in client-only code in production.
 */

export type NotificationGroup = "Account & Security" | "Marketplace Operations" | "Platform Activity";

export interface AdminNotificationPref {
  key: string;
  title: string;
  desc: string;
  group: NotificationGroup;
  /** Set for the rows Stitch labels "Important …". */
  importance?: "Important";
  defaultEnabled: boolean;
}

export const ADMIN_NOTIFICATION_PREFS: AdminNotificationPref[] = [
  {
    key: "loginAlerts",
    title: "Login & Security Alerts",
    desc: "Notify on new device sign-ins and password changes.",
    group: "Account & Security",
    defaultEnabled: true,
  },
  {
    key: "accountNotifications",
    title: "Important Account Notifications",
    desc: "Critical updates affecting administrator access.",
    group: "Account & Security",
    importance: "Important",
    defaultEnabled: true,
  },
  {
    key: "managerRegistrations",
    title: "New Store Manager Registrations",
    desc: "Alert when a new store manager requests onboarding review.",
    group: "Marketplace Operations",
    defaultEnabled: true,
  },
  {
    key: "storeStatusChanges",
    title: "Store Status Changes",
    desc: "Notifications when a store is activated, paused, or flagged.",
    group: "Marketplace Operations",
    defaultEnabled: true,
  },
  {
    key: "orderActivity",
    title: "Important Order Activity",
    desc: "High-value orders or delayed fulfillment escalations.",
    group: "Marketplace Operations",
    importance: "Important",
    defaultEnabled: false,
  },
  {
    key: "paymentIssues",
    title: "Payment Verification Issues",
    desc: "Gateway webhook timeouts or IPN verification mismatches.",
    group: "Marketplace Operations",
    defaultEnabled: true,
  },
  {
    key: "refundUpdates",
    title: "Refund Updates",
    desc: "Completed or failed gateway refund settlements.",
    group: "Marketplace Operations",
    defaultEnabled: true,
  },
  {
    key: "systemAnnouncements",
    title: "System Announcements",
    desc: "Scheduled maintenance windows and release notes.",
    group: "Platform Activity",
    defaultEnabled: true,
  },
  {
    key: "supportRequests",
    title: "Support Requests",
    desc: "Escalated store manager or customer support tickets.",
    group: "Platform Activity",
    defaultEnabled: true,
  },
  {
    key: "operationalAlerts",
    title: "Operational Alerts",
    desc: "Automated health warnings across delivery zones.",
    group: "Platform Activity",
    defaultEnabled: false,
  },
];

export const ADMIN_NOTIFICATION_GROUPS: NotificationGroup[] = [
  "Account & Security",
  "Marketplace Operations",
  "Platform Activity",
];

export interface AdminSession {
  id: string;
  device: string;
  location: string;
  when: string;
  current: boolean;
}

/** Active Sessions rows from the Stitch Security panel. */
export const ADMIN_SESSIONS: AdminSession[] = [
  { id: "s1", device: "Chrome on macOS", location: "Dhaka, Bangladesh", when: "Active now", current: true },
  { id: "s2", device: "Safari on iPhone 15", location: "Dhaka, Bangladesh", when: "Last active 2 hours ago", current: false },
  { id: "s3", device: "Mobile Firefox on Windows 11", location: "Chattogram, Bangladesh", when: "Last active yesterday", current: false },
];

/** Platform Preferences panel options (Stitch selects + read-only fields). */
export const PLATFORM_PREFS = {
  landingOptions: [
    "Marketplace Overview",
    "Marketplace Analytics",
    "Marketplace Orders",
    "Transactions & Payments",
  ],
  dateRangeOptions: ["Today", "Last 7 Days", "Last 30 Days", "Last 90 Days"],
  languageOptions: ["English (Supported)"],
  densityOptions: ["Comfortable", "Compact"],
  currency: "BDT (৳)",
  timezone: "Asia/Dhaka (UTC+06:00)",
} as const;

export interface AdminActivity {
  activity: string;
  resource: string;
  datetime: string;
  result: string;
}

/** Administrative Activity rows from the Stitch panel. */
export const ADMIN_ACTIVITY: AdminActivity[] = [
  { activity: "Manager activated", resource: "Rafiqul Islam (GreenLeaf Organics)", datetime: "20 Dec 2026, 09:42 AM", result: "Completed" },
  { activity: "Store deactivated", resource: "Mirpur Express Grocer", datetime: "19 Dec 2026, 04:15 PM", result: "Updated" },
  { activity: "Product listing reviewed", resource: "Organic Honey 500g (SKU-4410)", datetime: "18 Dec 2026, 02:10 PM", result: "Approved" },
  { activity: "Account settings updated", resource: "Notification Preferences", datetime: "15 Dec 2026, 11:05 AM", result: "Saved" },
];
