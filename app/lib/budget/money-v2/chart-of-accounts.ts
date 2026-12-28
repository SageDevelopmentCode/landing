/**
 * How v2 organises money: expense categories roll up into cost groups, Stripe payment types roll up
 * into revenue streams, and messy vendor / payment-method text is cleaned up for display.
 * Nothing here changes stored values.
 */

export type CostGroupId =
  | "people"
  | "facilities"
  | "program"
  | "growth"
  | "unsorted"
  | "property"
  | "owner"
  | "aside";

/**
 * `operating`: what the school costs to run. `below`: real cash out that isn't a running cost.
 * `aside`: moved to savings, so never a cost.
 */
export type CostSection = "operating" | "below" | "aside";

export type CostGroup = {
  id: CostGroupId;
  label: string;
  emoji: string;
  section: CostSection;
  categories: string[];
};

export const COST_GROUPS: CostGroup[] = [
  {
    id: "people",
    label: "People",
    emoji: "👩‍🏫",
    section: "operating",
    categories: ["Teacher Pay", "Staff Pay", "Contractor / 1099", "Payroll Taxes"],
  },
  {
    id: "facilities",
    label: "Facilities",
    emoji: "🏠",
    section: "operating",
    categories: ["Rent", "Utilities", "Maintenance & Repairs", "Insurance"],
  },
  {
    id: "program",
    label: "Classroom & program",
    emoji: "📚",
    section: "operating",
    categories: ["Supplies & Materials", "Curriculum", "Field Trips", "Food & Meals"],
  },
  {
    id: "growth",
    label: "Growth & admin",
    emoji: "📣",
    section: "operating",
    categories: [
      "Marketing",
      "Technology & Software",
      "Professional Services",
      "Administrative",
      "Fuel & Transportation",
      "Other",
    ],
  },
  // Any category without a home lands here, so it is visible and still counted.
  { id: "unsorted", label: "Unsorted", emoji: "❓", section: "operating", categories: [] },
  {
    id: "property",
    label: "Equipment & property",
    emoji: "🏡",
    section: "below",
    categories: ["Furniture & Equipment", "Property Purchase", "Security Deposit"],
  },
  { id: "owner", label: "Owner pay", emoji: "🌻", section: "below", categories: ["Owner Pay"] },
  { id: "aside", label: "Set aside", emoji: "🏦", section: "aside", categories: ["Savings"] },
];

/** Income names that show up in the expense category list. Spending filed here is a mistake. */
export const INCOME_CATEGORIES = ["Tuition", "Donations"];

const GROUP_BY_CATEGORY = new Map(
  COST_GROUPS.flatMap((g) => g.categories.map((c) => [c, g] as const)),
);
const GROUP_BY_ID = new Map(COST_GROUPS.map((g) => [g.id, g] as const));

export const costGroup = (id: CostGroupId): CostGroup => GROUP_BY_ID.get(id)!;

export const groupOfCategory = (category: string): CostGroup =>
  GROUP_BY_CATEGORY.get(category) ?? costGroup("unsorted");

export type StreamId = "tuition" | "summer" | "homeschool" | "extras" | "fees" | "other";

export type Stream = { id: StreamId; label: string; emoji: string; types: string[] };

export const STREAMS: Stream[] = [
  {
    id: "tuition",
    label: "School-year tuition",
    emoji: "🎓",
    types: ["school_year_tuition", "tuition", "custom_tuition"],
  },
  { id: "summer", label: "Summer", emoji: "☀️", types: ["summer_tuition", "summer"] },
  { id: "homeschool", label: "Homeschool", emoji: "🏡", types: ["homeschool_dropin", "homeschool"] },
  {
    id: "extras",
    label: "Extras",
    emoji: "🎨",
    types: [
      "fun_friday_tuition",
      "fun_friday",
      "aftercare_tuition",
      "aftercare",
      "extended_care",
      "beach_bash_fee",
      "field_trip_fee",
      "event",
    ],
  },
  {
    id: "fees",
    label: "Fees",
    emoji: "🧾",
    types: ["registration_fee", "supply_fee", "shadow_day_fee", "late_fee", "uniform_fee"],
  },
  { id: "other", label: "Other", emoji: "🎁", types: [] },
];

const STREAM_BY_TYPE = new Map(STREAMS.flatMap((s) => s.types.map((t) => [t, s] as const)));
const OTHER_STREAM = STREAMS[STREAMS.length - 1];

export const streamOfType = (paymentType: string): Stream =>
  STREAM_BY_TYPE.get(paymentType) ?? OTHER_STREAM;

/** First match wins. Without an alias, the name is shown as typed, tidied up. */
const VENDOR_ALIASES: [RegExp, string][] = [
  [/amazon|amzn/i, "Amazon"],
  [/facebook|facebk/i, "Facebook Ads"],
  [/h-?e-?b\b.*\bgas\b/i, "H-E-B Gas"],
  [/\bh-?e-?b\b/i, "H-E-B"],
  [/home depot/i, "Home Depot"],
  [/walmart|wal-mart/i, "Walmart"],
  [/\btarget\b/i, "Target"],
  [/dollar tree/i, "Dollar Tree"],
  [/doordash/i, "DoorDash"],
  [/tractor supply/i, "Tractor Supply"],
  [/green mountain|electric bill/i, "Green Mountain Energy"],
  [/checkr/i, "Checkr"],
  [/amex adjustment/i, "Amex adjustment"],
  [/independence title/i, "Independence Title"],
  [/owner'?s? (pay|salary|draw)/i, "Owner pay"],
];

const PEOPLE = ["Zelinda", "Joy", "Edith", "Craig", "Darleen"];

export function vendorOf(name: string, category: string): string {
  if (groupOfCategory(category).id === "people") {
    const person = PEOPLE.find((p) => new RegExp(`\\b${p}\\b`, "i").test(name));
    if (person) return person;
  }
  if (category === "Rent" && /\brent\b/i.test(name)) return "Rent";
  const alias = VENDOR_ALIASES.find(([pattern]) => pattern.test(name));
  if (alias) return alias[1];
  return name.replace(/\s+/g, " ").trim() || "No name";
}

export const PERSONAL_ACCOUNT = "Zelle, Venmo & personal cards";

/** About 30 spellings of payment method, grouped by which account the money left. */
export function accountOf(paymentMethod: string | null): string {
  const m = (paymentMethod ?? "").trim();
  if (!m) return "Not recorded";
  if (/mercury|merucy/i.test(m)) return /\bcc\b|card/i.test(m) ? "Mercury card" : "Mercury bank";
  if (/amex|american express/i.test(m)) return "Amex";
  if (/zelle|venmo|capital one|personal|cash/i.test(m)) return PERSONAL_ACCOUNT;
  return "Other";
}
