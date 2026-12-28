/**
 * Periods are sorted lists of month keys ("2026-11"), so any mix of months works, even with gaps.
 * Dates are Austin dates: a payment at 9pm on the 31st belongs to that month, not the next one.
 */

const AUSTIN = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Chicago",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Timestamp → Austin calendar date, "YYYY-MM-DD". */
export const austinDate = (at: string | Date): string =>
  AUSTIN.format(typeof at === "string" ? new Date(at) : at);

/** Timestamp → Austin month key, "YYYY-MM". Never slice a stored timestamp: it is in UTC. */
export const austinMonth = (at: string | Date): string => austinDate(at).slice(0, 7);

const pad = (n: number) => String(n).padStart(2, "0");
const parts = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return { y, m };
};

export function shiftMonth(month: string, by: number): string {
  const { y, m } = parts(month);
  const index = y * 12 + (m - 1) + by;
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
}

const monthIndex = (month: string) => {
  const { y, m } = parts(month);
  return y * 12 + m - 1;
};

/** Every month from `first` to `last`, both included. */
export function monthsBetween(first: string, last: string): string[] {
  const out: string[] = [];
  for (let m = first; m <= last; m = shiftMonth(m, 1)) out.push(m);
  return out;
}

export function daysOfMonth(month: string): string[] {
  const { y, m } = parts(month);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => `${month}-${pad(i + 1)}`);
}

/** 0 = Sunday. */
export const weekdayOf = (date: string): number => new Date(`${date}T00:00:00Z`).getUTCDay();

export function addDays(date: string, by: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + by);
  return d.toISOString().slice(0, 10);
}

const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export const shortMonth = (month: string): string => SHORT[parts(month).m - 1];
export const longMonth = (month: string): string => `${LONG[parts(month).m - 1]} ${parts(month).y}`;

/** "Nov 3" */
export const shortDate = (date: string): string =>
  `${SHORT[Number(date.slice(5, 7)) - 1]} ${Number(date.slice(8, 10))}`;

export function isContiguous(months: string[]): boolean {
  return months.every((m, i) => i === 0 || m === shiftMonth(months[i - 1], 1));
}

/** "November 2026", "Aug – Nov 2026", "Aug, Oct & Nov 2026", or "7 months, Mar – Dec 2026". */
export function periodLabel(months: string[]): string {
  if (months.length === 0) return "No months";
  if (months.length === 1) return longMonth(months[0]);
  const first = months[0];
  const last = months[months.length - 1];
  const sameYear = parts(first).y === parts(last).y;
  const start = sameYear ? shortMonth(first) : `${shortMonth(first)} ${parts(first).y}`;
  const range = `${start} – ${shortMonth(last)} ${parts(last).y}`;
  if (isContiguous(months)) return range;
  if (months.length <= 4 && sameYear) {
    const names = months.map(shortMonth);
    return `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]} ${parts(last).y}`;
  }
  return `${months.length} months, ${range}`;
}

export type PresetId = "this" | "last" | "quarter" | "school" | "year" | "all";

export const PRESETS: { id: PresetId; label: string }[] = [
  { id: "this", label: "This month" },
  { id: "last", label: "Last month" },
  { id: "quarter", label: "This quarter" },
  { id: "school", label: "School year" },
  { id: "year", label: "Calendar year" },
  { id: "all", label: "All time" },
];

/** Months a preset covers, limited to the months the books cover. */
export function presetMonths(id: PresetId, current: string, available: string[]): string[] {
  const { y, m } = parts(current);
  const range: Record<PresetId, [string, string]> = {
    this: [current, current],
    last: [shiftMonth(current, -1), shiftMonth(current, -1)],
    quarter: [`${y}-${pad(Math.floor((m - 1) / 3) * 3 + 1)}`, current],
    school: [m >= 8 ? `${y}-08` : `${y - 1}-08`, current],
    year: [`${y}-01`, current],
    all: [available[0] ?? current, current],
  };
  const [first, last] = range[id];
  return available.filter((month) => month >= first && month <= last);
}

export const sameMonths = (a: string[], b: string[]): boolean =>
  a.length === b.length && a.every((m, i) => m === b[i]);

/**
 * The same shape of period, moved back by its own length: Nov → Oct, Aug–Nov → Apr–Jul.
 * Null when the books don't reach back that far, because a partial comparison would mislead.
 */
export function previousPeriod(months: string[], available: string[]): string[] | null {
  if (months.length === 0) return null;
  const span = monthIndex(months[months.length - 1]) - monthIndex(months[0]) + 1;
  const previous = months.map((m) => shiftMonth(m, -span));
  return previous.every((m) => available.includes(m)) ? previous : null;
}

/** Move the whole period one step (its own length), or null when it would leave the books. */
export function stepPeriod(months: string[], direction: 1 | -1, available: string[]): string[] | null {
  if (months.length === 0) return null;
  const span = monthIndex(months[months.length - 1]) - monthIndex(months[0]) + 1;
  const next = months.map((m) => shiftMonth(m, span * direction)).filter((m) => available.includes(m));
  return next.length > 0 ? next : null;
}
