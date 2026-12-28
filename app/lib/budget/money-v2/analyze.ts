import {
  filterRevenueTransactions,
  paymentTypeLabel,
  type StripeTransactionForPnl,
} from "../profit-and-loss";
import {
  COST_GROUPS,
  STREAMS,
  accountOf,
  groupOfCategory,
  streamOfType,
  vendorOf,
  type CostGroupId,
  type StreamId,
} from "./chart-of-accounts";
import { addDays, austinDate, daysOfMonth, monthsBetween, weekdayOf } from "./period";

export type ExpenseInput = {
  id: string;
  expense_name: string;
  category: string;
  amount: number;
  expense_date: string;
  payment_method: string | null;
  notes: string | null;
};

export type PaymentInput = StripeTransactionForPnl & {
  id: string;
  payer_name: string | null;
  payer_email: string | null;
  parent_id: string | null;
};

type EntryBase = {
  id: string;
  /** Austin date, "YYYY-MM-DD". */
  date: string;
  month: string;
  /** Whole cents, so sums are exact. */
  cents: number;
  title: string;
};

export type OutEntry = EntryBase & {
  kind: "out";
  group: CostGroupId;
  category: string;
  vendor: string;
  account: string;
};

export type InEntry = EntryBase & {
  kind: "in";
  stream: StreamId;
  type: string;
  typeLabel: string;
  familyKey: string;
};

export type Entry = OutEntry | InEntry;

/** Shown when a payment has neither a name nor an email. */
export const UNKNOWN_PAYER = "Unknown payer";

export const toCents = (dollars: number): number => Math.round(Number(dollars) * 100);

const newestFirst = (a: Entry, b: Entry) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id);

function paymentEntry(p: PaymentInput): InEntry {
  const date = austinDate(p.created_at);
  const parentId = p.parent_id ?? (p.metadata?.parent_id as string | undefined);
  const email = p.payer_email?.trim().toLowerCase();
  return {
    kind: "in",
    id: p.id,
    date,
    month: date.slice(0, 7),
    cents: p.cover_fees ? (p.intended_amount_cents ?? p.amount_cents) : p.amount_cents,
    title: p.payer_name?.trim() || email || UNKNOWN_PAYER,
    stream: streamOfType(p.payment_type).id,
    type: p.payment_type,
    typeLabel: paymentTypeLabel(p.payment_type),
    familyKey: parentId || email || p.payer_name?.trim().toLowerCase() || p.id,
  };
}

/** Turn both sources into one list. Excluded payments and split attribution rows are left out. */
export function buildEntries(expenses: ExpenseInput[], payments: PaymentInput[]): Entry[] {
  const out = expenses.map((e): OutEntry => {
    const category = e.category || "No category";
    return {
      kind: "out",
      id: e.id,
      date: e.expense_date,
      month: e.expense_date.slice(0, 7),
      cents: toCents(e.amount),
      title: e.expense_name.trim() || "No name",
      group: groupOfCategory(category).id,
      category,
      vendor: vendorOf(e.expense_name, category),
      account: accountOf(e.payment_method),
    };
  });
  const income = (filterRevenueTransactions(payments) as PaymentInput[]).map(paymentEntry);
  return [...out, ...income].sort(newestFirst);
}

/** Payments left out of every total. Only for listing them: never add these to `buildEntries`. */
export function excludedPayments(payments: PaymentInput[]): InEntry[] {
  return (filterRevenueTransactions(payments, { hideExcluded: false }) as PaymentInput[])
    .filter((p) => p.exclude_from_revenue)
    .map(paymentEntry)
    .sort(newestFirst);
}

export const isOut = (e: Entry): e is OutEntry => e.kind === "out";
export const isIn = (e: Entry): e is InEntry => e.kind === "in";
/** Money that really left: everything out except transfers to savings. */
export const isSpend = (e: Entry): e is OutEntry => e.kind === "out" && e.group !== "aside";

export const sumCents = (entries: { cents: number }[]): number =>
  entries.reduce((s, e) => s + e.cents, 0);

export function totalsBy<T extends { cents: number }>(
  entries: T[],
  key: (e: T) => string,
): Map<string, number> {
  const map = new Map<string, number>();
  for (const e of entries) map.set(key(e), (map.get(key(e)) ?? 0) + e.cents);
  return map;
}

export function inMonths<T extends { month: string }>(entries: T[], months: string[]): T[] {
  const set = new Set(months);
  return entries.filter((e) => set.has(e.month));
}

export type Summary = {
  moneyIn: number;
  operating: number;
  operatingResult: number;
  property: number;
  owner: number;
  /** operating + property + owner */
  spent: number;
  /** moneyIn − spent */
  net: number;
  aside: number;
  groups: Record<CostGroupId, number>;
  streams: Record<StreamId, number>;
};

export function summarize(entries: Entry[]): Summary {
  const groups = Object.fromEntries(COST_GROUPS.map((g) => [g.id, 0])) as Record<CostGroupId, number>;
  const streams = Object.fromEntries(STREAMS.map((s) => [s.id, 0])) as Record<StreamId, number>;
  for (const e of entries) {
    if (e.kind === "out") groups[e.group] += e.cents;
    else streams[e.stream] += e.cents;
  }
  const operating = COST_GROUPS.filter((g) => g.section === "operating").reduce((s, g) => s + groups[g.id], 0);
  const moneyIn = Object.values(streams).reduce((s, v) => s + v, 0);
  const spent = operating + groups.property + groups.owner;
  return {
    moneyIn,
    operating,
    operatingResult: moneyIn - operating,
    property: groups.property,
    owner: groups.owner,
    spent,
    net: moneyIn - spent,
    aside: groups.aside,
    groups,
    streams,
  };
}

export type MonthRow = Summary & { month: string; expensesMissing: boolean };

/** One row per month from the first entry to the current month, including empty months. */
export function monthRows(entries: Entry[], currentMonth: string): MonthRow[] {
  if (entries.length === 0) return [];
  const keys = entries.map((e) => e.month).sort();
  const last = keys[keys.length - 1] > currentMonth ? keys[keys.length - 1] : currentMonth;
  const byMonth = new Map<string, Entry[]>();
  for (const e of entries) byMonth.set(e.month, [...(byMonth.get(e.month) ?? []), e]);
  return monthsBetween(keys[0], last).map((month) => {
    const rows = byMonth.get(month) ?? [];
    return { month, ...summarize(rows), expensesMissing: !rows.some(isSpend) };
  });
}

/** The latest finished month with expenses in it, so the page never opens on a half-empty month. */
export function defaultMonth(rows: MonthRow[], currentMonth: string): string {
  const ready = rows.filter((r) => !r.expensesMissing);
  const done = ready.filter((r) => r.month < currentMonth);
  return (done.at(-1) ?? ready.at(-1) ?? rows.at(-1))?.month ?? currentMonth;
}

export type BridgeStep = {
  id: string;
  label: string;
  kind: "in" | "out" | "result";
  /** Signed size of the step; for results, the level reached. */
  cents: number;
  from: number;
  to: number;
};

/** Money in, less each cost group, to the operating result and the net cash change. */
export function bridge(s: Summary): BridgeStep[] {
  const steps: BridgeStep[] = [
    { id: "in", label: "Money in", kind: "in", cents: s.moneyIn, from: 0, to: s.moneyIn },
  ];
  let level = s.moneyIn;
  const subtract = (section: "operating" | "below") => {
    for (const g of COST_GROUPS) {
      const cents = s.groups[g.id];
      if (g.section !== section || cents === 0) continue;
      steps.push({ id: g.id, label: g.label, kind: "out", cents: -cents, from: level, to: level - cents });
      level -= cents;
    }
  };
  const result = (id: string, label: string) =>
    steps.push({ id, label, kind: "result", cents: level, from: 0, to: level });
  subtract("operating");
  result("operating", "Operating result");
  if (s.property !== 0 || s.owner !== 0) {
    subtract("below");
    result("net", "Net cash change");
  }
  return steps;
}

export type Change = {
  key: string;
  label: string;
  kind: "in" | "out";
  now: number;
  before: number;
  diff: number;
};

/** What moved most between two periods, by expense category and payment type. */
export function changes(now: Entry[], before: Entry[], limit = 6): Change[] {
  const keyOf = (e: Entry) => (e.kind === "in" ? `in:${e.typeLabel}` : `out:${e.category}`);
  const relevant = (e: Entry) => e.kind === "in" || isSpend(e);
  const a = totalsBy(now.filter(relevant), keyOf);
  const b = totalsBy(before.filter(relevant), keyOf);
  return [...new Set([...a.keys(), ...b.keys()])]
    .map((key): Change => {
      const [kind, ...label] = key.split(":");
      const n = a.get(key) ?? 0;
      const p = b.get(key) ?? 0;
      return { key, kind: kind as "in" | "out", label: label.join(":"), now: n, before: p, diff: n - p };
    })
    .filter((c) => c.diff !== 0)
    .sort((x, y) => Math.abs(y.diff) - Math.abs(x.diff))
    .slice(0, limit);
}

export type FlowPoint = {
  key: string;
  start: string;
  end: string;
  moneyIn: number;
  spent: number;
  /** Net since the start of the period. */
  running: number;
};

function flow(entries: Entry[], buckets: { key: string; start: string; end: string }[]): FlowPoint[] {
  let running = 0;
  return buckets.map((b) => {
    const rows = entries.filter((e) => e.date >= b.start && e.date <= b.end);
    const moneyIn = sumCents(rows.filter(isIn));
    const spent = sumCents(rows.filter(isSpend));
    running += moneyIn - spent;
    return { ...b, moneyIn, spent, running };
  });
}

/** Every day of the period up to `today`, including quiet days. */
export function dailyFlow(entries: Entry[], months: string[], today: string): FlowPoint[] {
  const days = months.flatMap(daysOfMonth).filter((d) => d <= today);
  return flow(entries, days.map((d) => ({ key: d, start: d, end: d })));
}

/** Weeks start on Monday. A week is cut at the edge of the period so weeks add up to the total. */
export function weeklyFlow(entries: Entry[], months: string[], today: string): FlowPoint[] {
  const buckets: { key: string; start: string; end: string }[] = [];
  for (const day of months.flatMap(daysOfMonth).filter((d) => d <= today)) {
    const last = buckets.at(-1);
    if (last && weekdayOf(day) !== 1 && addDays(last.end, 1) === day) last.end = day;
    else buckets.push({ key: day, start: day, end: day });
  }
  return flow(entries, buckets);
}

export type VendorRow = {
  vendor: string;
  cents: number;
  count: number;
  category: string;
  /** Paid in at least 3 months, and in most months since it first appeared. */
  recurring: boolean;
};

/** Vendors in the period. Whether one is recurring is judged on the whole history. */
export function vendorRows(period: Entry[], all: Entry[]): VendorRow[] {
  const allSpend = all.filter(isSpend);
  const bookMonths = [...new Set(allSpend.map((e) => e.month))].sort();
  const monthsByVendor = new Map<string, Set<string>>();
  for (const e of allSpend) {
    monthsByVendor.set(e.vendor, (monthsByVendor.get(e.vendor) ?? new Set()).add(e.month));
  }
  const isRecurring = (vendor: string) => {
    const paid = [...(monthsByVendor.get(vendor) ?? [])].sort();
    const possible = bookMonths.filter((m) => m >= paid[0]).length;
    return paid.length >= 3 && paid.length / possible > 0.5;
  };
  const rows = new Map<string, OutEntry[]>();
  for (const e of period.filter(isSpend)) rows.set(e.vendor, [...(rows.get(e.vendor) ?? []), e]);
  return [...rows]
    .map(([vendor, list]) => ({
      vendor,
      cents: sumCents(list),
      count: list.length,
      category: [...totalsBy(list, (e) => e.category)].sort((a, b) => b[1] - a[1])[0][0],
      recurring: isRecurring(vendor),
    }))
    .sort((a, b) => b.cents - a.cents);
}

export type FamilyRow = { key: string; name: string; cents: number; count: number };

export function familyRows(period: Entry[]): FamilyRow[] {
  const map = new Map<string, FamilyRow>();
  for (const e of period.filter(isIn)) {
    const row = map.get(e.familyKey) ?? { key: e.familyKey, name: e.title, cents: 0, count: 0 };
    row.cents += e.cents;
    row.count += 1;
    map.set(e.familyKey, row);
  }
  return [...map.values()].sort((a, b) => b.cents - a.cents);
}

export type PlanRow = { category: string; planned: number; actual: number };

/** Older budget lines use names that aren't expense categories. */
const PLAN_CATEGORY: Record<string, string> = { Personnel: "Owner Pay" };

/** Today's monthly plan × the number of months, next to what was spent. Savings is left out. */
export function planRows(
  lineItems: { category: string; planned_amount: number; is_active: boolean }[],
  period: Entry[],
  monthCount: number,
): PlanRow[] {
  const planned = new Map<string, number>();
  for (const item of lineItems) {
    if (!item.is_active) continue;
    const category = PLAN_CATEGORY[item.category] ?? item.category;
    if (groupOfCategory(category).section === "aside") continue;
    planned.set(category, (planned.get(category) ?? 0) + toCents(item.planned_amount) * monthCount);
  }
  const actual = totalsBy(period.filter(isSpend), (e) => e.category);
  return [...new Set([...planned.keys(), ...actual.keys()])]
    .map((category) => ({ category, planned: planned.get(category) ?? 0, actual: actual.get(category) ?? 0 }))
    .sort((a, b) => b.planned - a.planned || b.actual - a.actual);
}

/** Average operating cost of the last `take` finished months that have expenses. */
export function typicalMonthlyCost(rows: MonthRow[], currentMonth: string, take = 3): number | null {
  const recent = rows.filter((r) => r.month < currentMonth && !r.expensesMissing).slice(-take);
  if (recent.length === 0) return null;
  return Math.round(recent.reduce((s, r) => s + r.operating, 0) / recent.length);
}

export type StatementRow = {
  key: string;
  label: string;
  level: "section" | "group" | "line" | "result";
  /** One value per month, then the total. Empty for section headings. */
  values: number[];
  total: number;
};

export function statement(entries: Entry[], months: string[]): StatementRow[] {
  const byMonth = months.map((m) => entries.filter((e) => e.month === m));
  const summaries = byMonth.map(summarize);
  const rows: StatementRow[] = [];
  const add = (key: string, label: string, level: StatementRow["level"], values: number[]) =>
    rows.push({ key, label, level, values, total: values.reduce((s, v) => s + v, 0) });
  const lines = (prefix: string, match: (e: Entry) => string | null) => {
    const perMonth = byMonth.map((list) => {
      const map = new Map<string, number>();
      for (const e of list) {
        const label = match(e);
        if (label !== null) map.set(label, (map.get(label) ?? 0) + e.cents);
      }
      return map;
    });
    [...new Set(perMonth.flatMap((m) => [...m.keys()]))]
      .map((label) => ({ label, values: perMonth.map((m) => m.get(label) ?? 0) }))
      .sort((a, b) => b.values.reduce((s, v) => s + v, 0) - a.values.reduce((s, v) => s + v, 0))
      .forEach((l) => add(`${prefix}:${l.label}`, l.label, "line", l.values));
  };

  add("s:in", "Money in", "section", []);
  for (const s of STREAMS) {
    const values = summaries.map((x) => x.streams[s.id]);
    if (values.every((v) => v === 0)) continue;
    add(`stream:${s.id}`, s.label, "group", values);
    lines(`stream:${s.id}`, (e) => (e.kind === "in" && e.stream === s.id ? e.typeLabel : null));
  }
  add("r:in", "Total money in", "result", summaries.map((x) => x.moneyIn));

  const costs = (section: "operating" | "below" | "aside") => {
    for (const g of COST_GROUPS.filter((x) => x.section === section)) {
      const values = summaries.map((x) => x.groups[g.id]);
      if (values.every((v) => v === 0)) continue;
      add(`group:${g.id}`, g.label, "group", values);
      lines(`group:${g.id}`, (e) => (e.kind === "out" && e.group === g.id ? e.category : null));
    }
  };
  add("s:operating", "Operating costs", "section", []);
  costs("operating");
  add("r:operating", "Total operating costs", "result", summaries.map((x) => x.operating));
  add("r:operatingResult", "Operating result", "result", summaries.map((x) => x.operatingResult));
  if (summaries.some((x) => x.property !== 0 || x.owner !== 0)) {
    add("s:below", "Below the line", "section", []);
    costs("below");
  }
  add("r:net", "Net cash change", "result", summaries.map((x) => x.net));
  if (summaries.some((x) => x.aside !== 0)) {
    add("s:aside", "Moved to savings (not spending)", "section", []);
    costs("aside");
  }
  return rows;
}

const csvCell = (cell: string) => {
  // A leading = + - or @ in a text cell can run as a formula in a spreadsheet.
  const safe = /^\s*[=+\-@]/.test(cell) && Number.isNaN(Number(cell)) ? `'${cell}` : cell;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export function statementCsv(rows: StatementRow[], months: string[], label: string): string {
  const moneyIn = rows.find((r) => r.key === "r:in")?.total ?? 0;
  const amount = (cents: number) => (cents / 100).toFixed(2);
  const body = rows.map((r) =>
    r.level === "section"
      ? [r.label]
      : [
          r.level === "line" ? `  ${r.label}` : r.label,
          ...r.values.map(amount),
          amount(r.total),
          moneyIn > 0 ? `${((r.total / moneyIn) * 100).toFixed(1)}%` : "",
        ],
  );
  return [
    ["Sage Field School"],
    ["Expenses & Revenue"],
    [label],
    ["Cash basis, for management use. Not a tax filing."],
    [],
    ["", ...months, "Total", "% of money in"],
    ...body,
  ]
    .map((row) => row.map(csvCell).join(","))
    .join("\n");
}
