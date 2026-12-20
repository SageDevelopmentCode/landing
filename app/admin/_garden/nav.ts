import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Archive,
  BarChart2,
  BookOpen,
  Building2,
  Camera,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  DollarSign,
  Eye,
  FileSignature,
  FileText,
  LayoutDashboard,
  MapPin,
  Megaphone,
  MessageSquare,
  PenLine,
  School,
  Shield,
  SlidersHorizontal,
  Ticket,
  TrendingUp,
  Users,
  Wallet,
  ImageIcon,
} from "lucide-react";

export type AdminNavItem = {
  name: string;
  href: string;
  icon: LucideIcon;
  /** Opens in a new tab (outside the admin portal). */
  newTab?: boolean;
  /** Which count from the layout shows as a badge on this link. */
  badge?: "pendingApplications";
};

export type AdminNavGroup = {
  /** Stable key for the open/closed state in localStorage. */
  id: string;
  /** Visible group name. `null` = always-open top block with no header. */
  label: string | null;
  items: AdminNavItem[];
};

/**
 * Admin sidebar links, grouped by job. Names and hrefs are the real page names: keep them in step
 * with the pages. To add a page, add an item to the group it belongs to (see admin.md › Nav).
 */
export const ADMIN_NAV: AdminNavGroup[] = [
  {
    id: "top",
    label: null,
    items: [{ name: "Dashboard", href: "/admin", icon: LayoutDashboard }],
  },
  {
    id: "families",
    label: "Families",
    items: [
      { name: "Leads", href: "/admin/leads", icon: TrendingUp },
      { name: "Pipeline", href: "/admin/pipeline", icon: Activity },
      { name: "Applications", href: "/admin/applications", icon: ClipboardList, badge: "pendingApplications" },
      { name: "People", href: "/admin/people", icon: Users },
      { name: "Family Map", href: "/admin/family-map", icon: MapPin },
      { name: "Family Preferences", href: "/admin/preferences", icon: SlidersHorizontal },
      { name: "Photo Permissions", href: "/admin/photo-permissions", icon: ImageIcon },
    ],
  },
  {
    id: "money",
    label: "Money",
    items: [
      { name: "Transactions", href: "/admin/transactions", icon: CreditCard },
      { name: "Manual Payments", href: "/admin/payments", icon: PenLine },
      { name: "Tuition Codes", href: "/admin/payments/tuition-codes", icon: Ticket },
      { name: "SY Payments", href: "/admin/school-year-payments", icon: School },
      { name: "SY Commitments", href: "/admin/school-year-commitments", icon: ClipboardCheck },
      { name: "Budget", href: "/admin/budget", icon: DollarSign },
      { name: "Payroll", href: "/admin/payroll", icon: Wallet },
    ],
  },
  {
    id: "school",
    label: "School",
    items: [
      { name: "Programs", href: "/admin/programs", icon: BookOpen },
      { name: "PTC Schedule", href: "/admin/parent-teacher-conferences", icon: CalendarDays },
      { name: "Oversight", href: "/admin/oversight", icon: BarChart2 },
      { name: "New Property", href: "/admin/new-property", icon: Building2 },
      { name: "Staff photos", href: "/admin/staff-photos", icon: Camera },
    ],
  },
  {
    id: "messages",
    label: "Messages",
    items: [
      { name: "Messages", href: "/admin/messages", icon: MessageSquare },
      { name: "DM Monitor", href: "/admin/moderation", icon: Shield },
      { name: "Marketing", href: "/admin/marketing", icon: Megaphone },
    ],
  },
  {
    id: "tools",
    label: "Tools",
    items: [
      { name: "Impersonate", href: "/admin/impersonate", icon: Eye },
      { name: "Contract PDFs", href: "/admin/contract-downloads", icon: FileText },
      { name: "Contractor Agreements", href: "/admin/contractor-agreements", icon: FileSignature },
      { name: "Archive", href: "/admin/archive", icon: Archive },
    ],
  },
];

/** Pinned under the groups: leaves the admin portal. */
export const ADMIN_NAV_EXTERNAL: AdminNavItem[] = [
  { name: "Teacher View", href: "/teacher/dashboard", icon: School, newTab: true },
];

const ALL_HREFS = ADMIN_NAV.flatMap((g) => g.items.map((i) => i.href));

/**
 * The one nav href that matches the current path. The longest match wins, so
 * /admin/payments/tuition-codes lights up Tuition Codes only, not Manual Payments too.
 */
export function activeHref(pathname: string | null): string | null {
  if (!pathname) return null;
  if (pathname === "/admin") return "/admin";
  let best: string | null = null;
  for (const href of ALL_HREFS) {
    if (href === "/admin") continue;
    if (pathname === href || pathname.startsWith(`${href}/`)) {
      if (!best || href.length > best.length) best = href;
    }
  }
  return best;
}

/** The group holding the current page (it is always shown open). */
export function activeGroupId(href: string | null): string | null {
  if (!href) return null;
  return ADMIN_NAV.find((g) => g.items.some((i) => i.href === href))?.id ?? null;
}
