import type { CostGroupId, StreamId } from "@/app/lib/budget/money-v2/chart-of-accounts";

/**
 * Chart colours for v2. The in/out pair and the five-colour set both pass the colour-blind check on
 * white (adjacent ΔE ≥ 12). The lighter ones are under 3:1 contrast, so every chart also has labels
 * and a table. Grey is only for "Other", "Unsorted" and owner pay.
 */
export const IN_COLOR = "#2f7a4d";
export const OUT_COLOR = "#ec8573";
export const RESULT_COLOR = "#2b2a26";

export const GROUP_COLOR: Record<CostGroupId, string> = {
  people: "#3b78c2",
  facilities: "#e0a100",
  program: "#8a4fa8",
  growth: "#17a398",
  property: "#a86a2c",
  owner: "#77736a",
  unsorted: "#b8b3a7",
  aside: "#b8b3a7",
};

export const STREAM_COLOR: Record<StreamId, string> = {
  tuition: "#3b78c2",
  summer: "#e0a100",
  homeschool: "#8a4fa8",
  extras: "#17a398",
  fees: "#a86a2c",
  other: "#b8b3a7",
};

/** Light → dark, for the daily calendar. Text turns white on the last two steps. */
export const IN_RAMP = ["#e6f4ea", "#bfe2c9", "#8cc7a0", "#3f8a5e", "#25633e"];
export const OUT_RAMP = ["#fdeeea", "#f9d3cb", "#f2a99b", "#bb5544", "#94392b"];

const whole = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/** "$24,670": for headlines, tiles and charts. */
export const usd = (cents: number): string => whole.format(Math.round(cents / 100) || 0).replace("-", "−");
/** "$24,670.00": for transactions and the statement. */
export const usdExact = (cents: number): string => exact.format(cents / 100 || 0).replace("-", "−");
/** "$24k": for axes. */
export const usdShort = (cents: number): string => {
  const dollars = Math.abs(cents / 100);
  const sign = cents < 0 ? "−" : "";
  if (dollars >= 1000) return `${sign}$${Number((dollars / 1000).toFixed(dollars < 10000 ? 1 : 0))}k`;
  return `${sign}$${Math.round(dollars)}`;
};
export const percent = (part: number, whole: number): string => {
  if (whole <= 0) return "—";
  const value = (part / whole) * 100;
  return value > 0 && value < 1 ? "<1%" : `${Math.round(value)}%`.replace("-", "−");
};
export const plural = (n: number, one: string, many = `${one}s`): string => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
