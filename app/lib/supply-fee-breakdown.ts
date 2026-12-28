import {
  formatSchoolYearMonthIndices,
  schoolYearMonthLabel,
} from "../../shared/billing/school-year";

export const SUPPLY_FEE_CENTS = 30000;

export type SupplyFeeBreakdownLine = {
  label: string;
  amountCents: number;
  sublabel?: string;
};

export function parseCsvInts(value: string | undefined): number[] {
  if (!value) return [];
  return value
    .split(",")
    .filter(Boolean)
    .map(Number)
    .filter((n) => !Number.isNaN(n));
}

export function parseCsvStrings(value: string | undefined): string[] {
  if (!value) return [];
  return value.split(",").filter(Boolean);
}

type SupplyFeeMeta = Record<string, string | undefined>;

/** Whole months from 1 (August) to 10 (May), sorted, without repeats. */
function schoolMonths(values: unknown[]): number[] {
  return [...new Set(values.map(Number))]
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 10)
    .sort((a, b) => a - b);
}

/** Months the homeschool plan pays for. Every homeschool child in the checkout shares one plan. */
function homeschoolPlanMonths(meta: SupplyFeeMeta): number[] {
  let picked: number[] = [];
  try {
    const selections: { week: number }[] = JSON.parse(
      meta.bundle_homeschool_week_selections_json || "[]",
    );
    picked = schoolMonths(selections.map((s) => s.week));
  } catch {
    /* fall back to the plain list below */
  }
  if (picked.length > 0) return picked;
  // Despite its name, this field holds the same month numbers.
  picked = schoolMonths(parseCsvInts(meta.bundle_homeschool_selected_days));
  if (picked.length > 0) return picked;
  // Otherwise the bundle month, unless it belongs to the first child's tuition.
  return meta.bundle_type === "homeschool"
    ? schoolMonths(parseCsvInts(meta.bundle_month_index))
    : [];
}

/**
 * School-year months (1 = August) the primary child's bundle pays for, as saved in `selected_months`.
 * Checkout sends August or nothing as the homeschool bundle month, so homeschool uses the months picked.
 */
export function bundleSelectedMonths(meta: SupplyFeeMeta): string | null {
  const months =
    meta.bundle_type === "homeschool"
      ? homeschoolPlanMonths(meta)
      : schoolMonths(parseCsvInts(meta.bundle_month_index));
  return months.join(",") || null;
}

function monthsText(months: number[]): string {
  return months.length === 1
    ? schoolYearMonthLabel(months[0])
    : formatSchoolYearMonthIndices(months);
}

/** "Homeschool Drop-In — November 2026", or "— Nov, Dec" for several months. */
export function withHomeschoolMonths(
  name: string,
  months: number[],
  separator = " — ",
): string {
  const label = monthsText(months);
  return label ? `${name}${separator}${label}` : name;
}

/** Name of a supply fee checkout's homeschool plan, with the months it pays for. */
export function homeschoolBundleLabel(meta: SupplyFeeMeta): string {
  return withHomeschoolMonths("Homeschool Drop-In", homeschoolPlanMonths(meta));
}

export function homeschoolTierLabel(tier: string | undefined): string | null {
  if (tier === "dropin") return "Explorer Day Pass";
  if (tier === "2day") return "2 Days / Week";
  if (tier === "3day") return "3 Days / Week";
  return tier ?? null;
}

export function lookupParallelAmount(
  studentId: string,
  idsKey: string,
  amountsKey: string,
  meta: SupplyFeeMeta,
): number {
  const ids = parseCsvStrings(meta[idsKey]);
  const amounts = parseCsvInts(meta[amountsKey]);
  const idx = ids.indexOf(studentId);
  return idx >= 0 ? (amounts[idx] ?? 0) : 0;
}

/** What one child's share of the checkout pays for besides the supply fee. */
function studentBundleCents(
  meta: SupplyFeeMeta,
  studentId: string,
  isPrimary: boolean,
): { tuition: number; homeschool: number } {
  if (isPrimary) {
    const cents = parseInt(meta.bundle_amount_cents ?? "0", 10) || 0;
    return {
      tuition: meta.bundle_type === "school_year_tuition" ? cents : 0,
      homeschool: meta.bundle_type === "homeschool" ? cents : 0,
    };
  }
  // A sibling's bundle doesn't have to match the first child's, who may have none.
  return {
    tuition: lookupParallelAmount(
      studentId,
      "sibling_bundle_student_ids",
      "sibling_bundle_amounts",
      meta,
    ),
    homeschool: lookupParallelAmount(
      studentId,
      "sibling_homeschool_bundle_student_ids",
      "sibling_homeschool_bundle_amounts",
      meta,
    ),
  };
}

export function buildSupplyFeeStudentLines(
  meta: Record<string, string>,
  studentId: string,
  isPrimary: boolean,
): SupplyFeeBreakdownLine[] {
  const lines: SupplyFeeBreakdownLine[] = [
    { label: "Annual Supply Fee", amountCents: SUPPLY_FEE_CENTS },
  ];
  const { tuition, homeschool } = studentBundleCents(meta, studentId, isPrimary);
  if (tuition > 0) {
    lines.push({ label: "August 2026 Tuition", amountCents: tuition });
  }
  if (homeschool > 0) {
    lines.push({
      label: homeschoolBundleLabel(meta),
      amountCents: homeschool,
      sublabel: homeschoolTierLabel(meta.bundle_homeschool_tier) ?? undefined,
    });
  }
  return lines;
}

/** Which bundles any child in the checkout has. */
export function supplyFeeBundleKinds(meta: SupplyFeeMeta): {
  tuition: boolean;
  homeschool: boolean;
} {
  const any = (amounts: string | undefined) =>
    parseCsvInts(amounts).some((cents) => cents > 0);
  return {
    tuition:
      meta.bundle_type === "school_year_tuition" ||
      any(meta.sibling_bundle_amounts),
    homeschool:
      meta.bundle_type === "homeschool" ||
      any(meta.sibling_homeschool_bundle_amounts),
  };
}

/** What a supply fee checkout bundled, for the confirmation email and the Discord alert. */
export type SupplyFeeBundle = {
  tuition: boolean;
  homeschool: boolean;
  /** "November 2026" or "Nov, Dec"; empty when no month is on record. */
  homeschoolMonths: string;
  students: {
    name: string;
    supplyFee: number;
    tuition: number;
    homeschool: number;
  }[];
};

/** Null when the checkout was only supply fees. */
export function buildSupplyFeeBundle(
  meta: SupplyFeeMeta,
  students: { id: string; name: string; isPrimary: boolean }[],
): SupplyFeeBundle | null {
  const kinds = supplyFeeBundleKinds(meta);
  if (!kinds.tuition && !kinds.homeschool) return null;
  return {
    ...kinds,
    homeschoolMonths: monthsText(homeschoolPlanMonths(meta)),
    students: students.map(({ id, name, isPrimary }) => ({
      name,
      supplyFee: SUPPLY_FEE_CENTS,
      ...studentBundleCents(meta, id, isPrimary),
    })),
  };
}

export function getSupplyFeeCheckoutStudentIds(
  meta: Record<string, string>,
  primaryStudentId: string | null,
): string[] {
  const ids: string[] = [];
  if (primaryStudentId) ids.push(primaryStudentId);
  for (const id of parseCsvStrings(meta.sibling_supply_student_ids)) {
    if (!ids.includes(id)) ids.push(id);
  }
  return ids;
}

/** Admin sidebar HS label: tier + first selected day + months */
export function homeschoolBundleShortLabel(
  meta: Record<string, string>,
  monthLabels: Record<string, string>,
  dayLabels: Record<string, string>,
): string {
  const tier =
    meta.bundle_homeschool_tier === "dropin"
      ? "1 Day/Wk"
      : meta.bundle_homeschool_tier === "2day"
        ? "2 Days/Wk"
        : meta.bundle_homeschool_tier === "3day"
          ? "3 Days/Wk"
          : meta.bundle_homeschool_tier ?? "Drop-In";
  const monthLabel = homeschoolPlanMonths(meta)
    .map((m) => monthLabels[m] ?? m)
    .join(", ");
  let dayStr = "";
  try {
    const ws: { week: number; days: string[] }[] = JSON.parse(
      meta.bundle_homeschool_week_selections_json ?? "[]",
    );
    const day = ws[0]?.days?.[0];
    if (day) dayStr = ` · ${dayLabels[day] ?? day}`;
  } catch {
    /* ignore */
  }
  return `HS Drop-In (${tier}${dayStr})${monthLabel ? ` · ${monthLabel}` : ""}`;
}
