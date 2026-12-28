import { austinDate, monthsBetween, shiftMonth } from "./money-v2/period";
import { filterRevenueTransactions, type StripeTransactionForPnl } from "./profit-and-loss";

/**
 * Revenue by the month it pays for, next to the month it was paid.
 * Every payment is shared out in full, so the total always equals the cash total.
 */

export type CoveredPayment = StripeTransactionForPnl & {
  id: string;
  stripe_session_id: string | null;
  student_id: string | null;
  parent_id: string | null;
  payer_email: string | null;
};

/** The piece of one payment that pays for one month. */
export type CoveredPart = {
  key: string;
  paymentId: string;
  studentIds: string[];
  cents: number;
  /** Month it pays for, "YYYY-MM". */
  month: string;
  /** Austin month it was paid. */
  paidMonth: string;
  /** A tuition-code or one-time payment with no month on record, so it stays in the month paid. */
  monthUnknown: boolean;
};

export type CoveredMonth = {
  month: string;
  /** Cents that pay for this month, whenever they came in. */
  covers: number;
  /** Cents that came in this month, whatever they pay for. */
  paidIn: number;
  /** The parts of `covers` paid in an earlier or a later month. */
  paidEarly: number;
  paidLate: number;
  monthUnknown: number;
  parts: CoveredPart[];
};

type Share = { studentIds: string[]; cents: number; months: string[] };

/** School-year month 1. Payments store months as 1 (August 2026) to 10 (May 2027). */
const FIRST_SCHOOL_MONTH = "2026-08";
/** How far a manual entry can be from the payment it explains. */
const LINK_DAYS = 7;
const UNLABELLED = new Set(["custom_tuition", "one_time_payment"]);
const MONTH_KEYS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

const metaOf = (p: CoveredPayment) => (p.metadata ?? {}) as Record<string, string | undefined>;
const list = (value: string | undefined, separator = ",") => (value ?? "").split(separator).map((v) => v.trim());
const sum = (values: number[]) => values.reduce((s, v) => s + v, 0);
const netCents = (p: CoveredPayment) => (p.cover_fees ? (p.intended_amount_cents ?? p.amount_cents) : p.amount_cents);

/** "4,5" or "4;5" → November and December. Anything outside the school year is ignored. */
const schoolMonths = (value: string | undefined): string[] => [
  ...new Set(
    (value ?? "")
      .split(/[,;]/)
      .map(Number)
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= 10)
      .map((n) => shiftMonth(FIRST_SCHOOL_MONTH, n - 1)),
  ),
];

/** Homeschool plans store the month as `week`. */
function selectionMonths(json: string | undefined): string[] {
  if (!json) return [];
  try {
    return schoolMonths((JSON.parse(json) as { week: number }[]).map((s) => s.week).join(","));
  } catch {
    return [];
  }
}

/** "sep_26" → "2026-09". Older summer keys have no year ("jun"), so they use the year paid. */
function addOnMonths(value: string | undefined, paidMonth: string): string[] {
  return list(value).flatMap((key) => {
    const [name, year] = key.split("_");
    const index = MONTH_KEYS.indexOf(name);
    return index < 0 ? [] : [`${year ? `20${year}` : paidMonth.slice(0, 4)}-${String(index + 1).padStart(2, "0")}`];
  });
}

/** One month per date, so two October Fridays and one in November split 2 to 1. */
const dateMonths = (value: string | undefined): string[] =>
  list(value).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).map((d) => d.slice(0, 7));

/** Siblings' shares, then whatever is left for the first child. */
function familyShares(p: CoveredPayment, months: string[], siblingMonths: string | undefined): Share[] {
  const meta = metaOf(p);
  const ids = list(meta.sibling_student_ids).filter(Boolean);
  const cents = list(meta.sibling_intended_cents).map(Number);
  const each = list(siblingMonths);
  const siblings = ids.map((id, i) => {
    const own = schoolMonths(each[i]);
    return { studentIds: [id], cents: cents[i] || 0, months: own.length > 0 ? own : months };
  });
  const first = p.student_id ? [p.student_id] : [];
  return [{ studentIds: first, cents: netCents(p) - sum(siblings.map((s) => s.cents)), months }, ...siblings];
}

/** A supply fee checkout can also hold each child's first month of tuition or homeschool. */
function supplyFeeShares(p: CoveredPayment): Share[] {
  const meta = metaOf(p);
  const first = p.student_id ? [p.student_id] : [];
  const bundleMonths = schoolMonths(meta.bundle_month_index);
  const firstMonth = bundleMonths.length > 0 ? bundleMonths : [FIRST_SCHOOL_MONTH];
  const selected = selectionMonths(meta.bundle_homeschool_week_selections_json);
  const homeschoolMonths = selected.length > 0 ? selected : firstMonth;
  const bundled: Share[] = [];
  const add = (ids: string | undefined, amounts: string | undefined, months: string[]) => {
    const cents = list(amounts).map(Number);
    list(ids).filter(Boolean).forEach((id, i) => bundled.push({ studentIds: [id], cents: cents[i] || 0, months }));
  };
  if (meta.bundle_type) {
    // Checkout saves August as the bundle month for homeschool too, so use the months picked.
    const months = meta.bundle_type === "homeschool" ? homeschoolMonths : firstMonth;
    bundled.push({ studentIds: first, cents: Number(meta.bundle_amount_cents) || 0, months });
  }
  add(meta.sibling_bundle_student_ids, meta.sibling_bundle_amounts, [FIRST_SCHOOL_MONTH]);
  add(meta.sibling_homeschool_bundle_student_ids, meta.sibling_homeschool_bundle_amounts, homeschoolMonths);
  return [{ studentIds: first, cents: netCents(p) - sum(bundled.map((b) => b.cents)), months: [] }, ...bundled];
}

/** What the payment itself says it covers. An empty `months` means the month it was paid. */
function sharesOf(p: CoveredPayment, paidMonth: string): Share[] {
  const meta = metaOf(p);
  const whole = (months: string[]): Share[] => [{ studentIds: p.student_id ? [p.student_id] : [], cents: netCents(p), months }];
  switch (p.payment_type) {
    case "school_year_tuition":
    case "homeschool":
      return familyShares(p, schoolMonths(meta.selected_months), meta.sibling_selected_months);
    case "homeschool_dropin": {
      // Summer plans number their weeks the same way, but those are weeks, not months.
      if (meta.program !== "school_year_26_27") return whole([]);
      const months = selectionMonths(meta.week_selections);
      return familyShares(p, months.length > 0 ? months : schoolMonths(meta.selected_weeks), meta.sibling_weeks);
    }
    case "supply_fee":
      return supplyFeeShares(p);
    case "fun_friday_tuition":
    case "aftercare_tuition": {
      const months = addOnMonths(meta.selected_months, paidMonth);
      return whole(months.length > 0 ? months : [...dateMonths(meta.selected_fridays), ...dateMonths(meta.selected_days)]);
    }
    default:
      return whole(dateMonths(meta.event_date));
  }
}

const dayNumber = (p: CoveredPayment) => Date.parse(`${austinDate(p.created_at)}T00:00:00Z`) / 86_400_000;

/**
 * Tuition-code and one-time payments don't say which month they cover. The office marks that month
 * paid with a manual entry that adds no revenue ($0 or excluded), so each entry's months go to the
 * same family's nearest such payment within a week.
 */
function linkedShares(payments: CoveredPayment[], familyOf: (p: CoveredPayment) => string | null): Map<string, Share> {
  const candidates = filterRevenueTransactions(payments).filter((p) => UNLABELLED.has(p.payment_type)) as CoveredPayment[];
  const links = new Map<string, Share>();
  for (const entry of filterRevenueTransactions(payments, { hideExcluded: false }) as CoveredPayment[]) {
    const manual = entry.stripe_session_id?.startsWith("check_") ?? false;
    if (!manual || (netCents(entry) !== 0 && !entry.exclude_from_revenue)) continue;
    if (!["school_year_tuition", "homeschool_dropin", "homeschool"].includes(entry.payment_type)) continue;
    const months = sharesOf(entry, "").flatMap((s) => s.months);
    const family = familyOf(entry);
    if (months.length === 0 || !family) continue;
    const distance = (p: CoveredPayment) => Math.abs(dayNumber(p) - dayNumber(entry));
    const nearest = candidates
      .filter((p) => familyOf(p) === family && distance(p) <= LINK_DAYS)
      .sort((a, b) => distance(a) - distance(b) || netCents(b) - netCents(a))[0];
    if (!nearest) continue;
    const before = links.get(nearest.id);
    links.set(nearest.id, {
      cents: netCents(nearest),
      months: [...new Set([...(before?.months ?? []), ...months])].sort(),
      studentIds: [...new Set([...(before?.studentIds ?? []), ...(entry.student_id ? [entry.student_id] : [])])],
    });
  }
  return links;
}

/** Split whole cents evenly; the first months take any odd cent. */
function splitEvenly(cents: number, months: string[]): Map<string, number> {
  const base = Math.trunc(cents / months.length);
  const odd = cents - base * months.length;
  const out = new Map<string, number>();
  months.forEach((m, i) => out.set(m, (out.get(m) ?? 0) + base + (i < odd ? 1 : 0)));
  return out;
}

/**
 * One row per month, oldest first, with no gaps.
 * `parentIdByEmail` (lower-case emails) finds the family of one-time payments, which only store an email.
 */
export function revenueByCoveredMonth(
  payments: CoveredPayment[],
  parentIdByEmail: ReadonlyMap<string, string> = new Map(),
): CoveredMonth[] {
  const familyOf = (p: CoveredPayment) =>
    p.parent_id ?? metaOf(p).parent_id ?? parentIdByEmail.get(p.payer_email?.trim().toLowerCase() ?? "") ?? null;
  const links = linkedShares(payments, familyOf);

  const parts: CoveredPart[] = [];
  for (const p of filterRevenueTransactions(payments) as CoveredPayment[]) {
    const net = netCents(p);
    if (net === 0) continue;
    const paidMonth = austinDate(p.created_at).slice(0, 7);
    const link = links.get(p.id);
    let shares = link ? [link] : sharesOf(p, paidMonth);
    // Saved sibling amounts that don't fit the payment can't be trusted, so keep it in one piece.
    if (shares.some((s) => s.cents < 0)) shares = [{ ...shares[0], cents: net }];
    shares.forEach((share, i) => {
      if (share.cents === 0) return;
      const months = share.months.length > 0 ? share.months : [paidMonth];
      for (const [month, cents] of splitEvenly(share.cents, months)) {
        parts.push({
          key: `${p.id}:${i}:${month}`,
          paymentId: p.id,
          studentIds: share.studentIds,
          cents,
          month,
          paidMonth,
          monthUnknown: UNLABELLED.has(p.payment_type) && !link,
        });
      }
    });
  }
  if (parts.length === 0) return [];

  const keys = parts.flatMap((p) => [p.month, p.paidMonth]).sort();
  return monthsBetween(keys[0], keys[keys.length - 1]).map((month) => {
    const own = parts.filter((p) => p.month === month);
    const total = (rows: CoveredPart[]) => sum(rows.map((r) => r.cents));
    return {
      month,
      covers: total(own),
      paidIn: total(parts.filter((p) => p.paidMonth === month)),
      paidEarly: total(own.filter((p) => p.paidMonth < month)),
      paidLate: total(own.filter((p) => p.paidMonth > month)),
      monthUnknown: total(own.filter((p) => p.monthUnknown)),
      parts: own,
    };
  });
}
