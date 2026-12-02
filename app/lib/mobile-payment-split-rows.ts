/**
 * Extra billing.stripe_transactions rows for a mobile Payment Sheet payment that
 * covers more than one child (siblings) or more than one product (supply-fee bundles).
 *
 * Mirrors the split rows the web Checkout webhook writes in
 * app/api/stripe/webhook/route.ts (checkout.session.completed), keyed off the
 * PaymentIntent id instead of the Checkout Session id. Keep the two in sync:
 * every child shows "Paid for <month>" only if a row exists with its student_id.
 */

export type SplitRow = {
  stripe_session_id: string;
  stripe_payment_intent_id: string;
  payment_type: string;
  amount_cents: number;
  intended_amount_cents: number | null;
  currency: string;
  cover_fees: boolean;
  payer_email: string;
  student_id: string | null;
  application_id?: string | null;
  parent_id: string | null;
  metadata: Record<string, string>;
  status: "completed";
  is_deleted: false;
};

type Metadata = Record<string, string | undefined>;

function csv(value: string | undefined, sep = ","): string[] {
  return value ? value.split(sep) : [];
}

function cents(value: string | undefined): number[] {
  return csv(value).map(Number);
}

/** Amount for index i, or null when missing / not a finite number. */
function centsAt(arr: number[], i: number): number | null {
  const n = arr[i];
  return Number.isFinite(n) ? n : null;
}

export function buildMobilePaymentSplitRows(intent: {
  id: string;
  currency: string;
  metadata: Metadata | null | undefined;
  receipt_email?: string | null;
}): SplitRow[] {
  const meta: Metadata = intent.metadata ?? {};
  const paymentType = meta.payment_type;
  const parentId = meta.parent_id ?? null;
  const payerEmail = meta.parent_email || intent.receipt_email || "";
  const piId = intent.id;
  const rows: SplitRow[] = [];

  const base = (
    suffix: string,
    fields: Omit<
      SplitRow,
      | "stripe_session_id"
      | "stripe_payment_intent_id"
      | "currency"
      | "cover_fees"
      | "payer_email"
      | "parent_id"
      | "status"
      | "is_deleted"
    >,
  ): SplitRow => ({
    stripe_session_id: `${piId}${suffix}`,
    stripe_payment_intent_id: piId,
    currency: intent.currency,
    cover_fees: false,
    payer_email: payerEmail,
    parent_id: parentId,
    status: "completed",
    is_deleted: false,
    ...fields,
  });

  // ── Supply fee: primary child's bundled tuition / homeschool row ──────────
  if (paymentType === "supply_fee" && meta.bundle_type) {
    const bundleType = meta.bundle_type;
    const bundleAmountCents = parseInt(meta.bundle_amount_cents ?? "0");
    const bundleMonthIndex = meta.bundle_month_index
      ? parseInt(meta.bundle_month_index)
      : null;

    if (bundleAmountCents > 0) {
      rows.push(
        base("_bundle", {
          payment_type: bundleType,
          amount_cents: bundleAmountCents,
          intended_amount_cents: bundleAmountCents,
          student_id: meta.student_id || null,
          metadata: {
            payment_type: bundleType,
            ...(bundleMonthIndex != null && Number.isFinite(bundleMonthIndex)
              ? { selected_months: String(bundleMonthIndex) }
              : {}),
            bundled_with_supply_fee: "true",
            primary_session_id: piId,
          },
        }),
      );
    }
  }

  // ── Supply fee: each sibling's supply fee + optional bundled tuition month ─
  if (paymentType === "supply_fee" && meta.sibling_supply_student_ids) {
    const sibIds = csv(meta.sibling_supply_student_ids).filter(Boolean);
    const sibBundleIds = csv(meta.sibling_bundle_student_ids).filter(Boolean);
    const sibBundleAmounts = cents(meta.sibling_bundle_amounts);

    for (let i = 0; i < sibIds.length; i++) {
      rows.push(
        base(`_supply_sib_${i}`, {
          payment_type: "supply_fee",
          amount_cents: 30000,
          intended_amount_cents: 30000,
          student_id: sibIds[i],
          metadata: { is_sibling_split: "true", primary_session_id: piId },
        }),
      );

      const bundleIdx = sibBundleIds.indexOf(sibIds[i]);
      const bundleCents = bundleIdx >= 0 ? centsAt(sibBundleAmounts, bundleIdx) : null;
      if (bundleCents != null && bundleCents > 0) {
        rows.push(
          base(`_supply_sib_bundle_${i}`, {
            payment_type: "school_year_tuition",
            amount_cents: bundleCents,
            intended_amount_cents: bundleCents,
            student_id: sibIds[i],
            metadata: {
              selected_months: "1",
              bundled_with_supply_fee: "true",
              primary_session_id: piId,
            },
          }),
        );
      }
    }
  }

  // ── Supply fee: each sibling's bundled homeschool drop-in ─────────────────
  if (paymentType === "supply_fee" && meta.sibling_homeschool_bundle_student_ids) {
    const hsSibIds = csv(meta.sibling_homeschool_bundle_student_ids).filter(Boolean);
    const hsSibAmounts = cents(meta.sibling_homeschool_bundle_amounts);
    const hsSibAppIds = csv(meta.sibling_homeschool_application_ids);
    const hsSibGradeTiers = csv(meta.sibling_homeschool_grade_tiers);
    const tier = meta.bundle_homeschool_tier ?? "dropin";
    const weekSelectionsJson = meta.bundle_homeschool_week_selections_json ?? "";

    let selectedWeeksCsv = "";
    let selectedDaysCsv = "";
    if (weekSelectionsJson) {
      try {
        const parsed: { week: number; days?: string[] }[] =
          JSON.parse(weekSelectionsJson);
        selectedWeeksCsv = parsed.map((p) => p.week).join(",");
        selectedDaysCsv = [...new Set(parsed.flatMap((p) => p.days ?? []))].join(",");
      } catch {
        selectedWeeksCsv = meta.bundle_homeschool_selected_days ?? "";
      }
    } else {
      selectedWeeksCsv = meta.bundle_homeschool_selected_days ?? "";
    }

    for (let i = 0; i < hsSibIds.length; i++) {
      rows.push(
        base(`_supply_sib_hs_bundle_${i}`, {
          payment_type: "homeschool_dropin",
          amount_cents: centsAt(hsSibAmounts, i) ?? 0,
          intended_amount_cents: centsAt(hsSibAmounts, i),
          student_id: hsSibIds[i],
          application_id: hsSibAppIds[i] || null,
          metadata: {
            payment_type: "homeschool_dropin",
            program: "school_year_26_27",
            tier,
            grade_tier: hsSibGradeTiers[i] || "primary",
            selected_days: selectedDaysCsv,
            selected_weeks: selectedWeeksCsv,
            week_selections: weekSelectionsJson,
            bundled_with_supply_fee: "true",
            is_sibling_split: "true",
            primary_session_id: piId,
          },
        }),
      );
    }
  }

  // ── Summer tuition siblings ───────────────────────────────────────────────
  if (paymentType === "summer_tuition" && meta.sibling_student_ids) {
    const sibIds = csv(meta.sibling_student_ids).filter(Boolean);
    const sibAppIds = csv(meta.sibling_application_ids);
    const sibPlanTypes = csv(meta.sibling_plan_types);
    const sibWeeks = csv(meta.sibling_weeks);
    const sibGradeTiers = csv(meta.sibling_grade_tiers);
    const sibCents = cents(meta.sibling_intended_cents);

    for (let i = 0; i < sibIds.length; i++) {
      rows.push(
        base(`_sib_${i}`, {
          payment_type: "summer_tuition",
          amount_cents: centsAt(sibCents, i) ?? 0,
          intended_amount_cents: centsAt(sibCents, i),
          student_id: sibIds[i],
          application_id: sibAppIds[i] || null,
          metadata: {
            payment_type: "summer_tuition",
            plan_type: sibPlanTypes[i] || "weekly",
            weeks: (sibWeeks[i] ?? "").replace(/;/g, ","),
            grade_tier: sibGradeTiers[i] || "primary",
            is_sibling_split: "true",
            primary_session_id: piId,
          },
        }),
      );
    }
  }

  // ── Homeschool drop-in siblings ───────────────────────────────────────────
  if (paymentType === "homeschool_dropin" && meta.sibling_student_ids) {
    const sibIds = csv(meta.sibling_student_ids).filter(Boolean);
    const sibAppIds = csv(meta.sibling_application_ids);
    const sibTiers = csv(meta.sibling_tiers);
    const sibGradeTiers = csv(meta.sibling_grade_tiers);
    const sibWeeks = csv(meta.sibling_weeks);
    // Checkout joins each sibling's days with "," and siblings with ";",
    // and each sibling's week-selection JSON with "|".
    const sibDays = csv(meta.sibling_selected_days, ";");
    const sibWeekSelections = csv(meta.sibling_week_selections, "|");
    const sibCents = cents(meta.sibling_intended_cents);
    const program = meta.program ?? "school_year_26_27";

    for (let i = 0; i < sibIds.length; i++) {
      const selectedWeeks = (sibWeeks[i] ?? "")
        .replace(/;/g, ",")
        .split(",")
        .filter(Boolean);
      const selectedDays = (sibDays[i] ?? "").split(",").filter(Boolean);

      rows.push(
        base(`_sib_${i}`, {
          payment_type: "homeschool_dropin",
          amount_cents: centsAt(sibCents, i) ?? 0,
          intended_amount_cents: centsAt(sibCents, i),
          student_id: sibIds[i],
          application_id: sibAppIds[i] || null,
          metadata: {
            payment_type: "homeschool_dropin",
            program,
            tier: sibTiers[i] || "dropin",
            grade_tier: sibGradeTiers[i] || "primary",
            selected_days: selectedDays.join(","),
            selected_weeks: selectedWeeks.join(","),
            week_selections: sibWeekSelections[i] ?? "",
            is_sibling_split: "true",
            primary_session_id: piId,
          },
        }),
      );
    }
  }

  // ── School-year tuition siblings ──────────────────────────────────────────
  if (paymentType === "school_year_tuition" && meta.sibling_student_ids) {
    const sibIds = csv(meta.sibling_student_ids).filter(Boolean);
    const sibMonths = csv(meta.sibling_selected_months);
    const sibCents = cents(meta.sibling_intended_cents);

    for (let i = 0; i < sibIds.length; i++) {
      const selectedMonths = (sibMonths[i] ?? "")
        .replace(/;/g, ",")
        .split(",")
        .filter(Boolean);

      rows.push(
        base(`_sib_${i}`, {
          payment_type: "school_year_tuition",
          amount_cents: centsAt(sibCents, i) ?? 0,
          intended_amount_cents: centsAt(sibCents, i),
          student_id: sibIds[i],
          metadata: {
            payment_type: "school_year_tuition",
            selected_months: selectedMonths.join(","),
            is_sibling_split: "true",
            primary_session_id: piId,
          },
        }),
      );
    }
  }

  return rows;
}
