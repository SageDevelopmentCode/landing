"use client";

import { useState } from "react";
import { gardenColors as colors } from "../../_garden/tokens";
import {
  BudgetExpense,
  BudgetIncome,
  BudgetLineItem,
  CoreSliderRow,
  MixSummary,
  RevenueGoalHeader,
  SUMMER_SEASON_RATES,
  SUMMER_WEEKLY_RATES,
  cardStyle,
  fmt,
} from "../parts";


export function SummerAnalysisTab({
  lineItems,
  expenses,
  income,
}: {
  lineItems: BudgetLineItem[];
  expenses: BudgetExpense[];
  income: BudgetIncome[];
}) {
  const totalBudget = lineItems.reduce(
    (s, i) => s + Number(i.planned_amount),
    0,
  );
  const totalRevenue = income.reduce((s, i) => s + Number(i.amount), 0);
  const totalExpenses = expenses.reduce((s, i) => s + Number(i.amount), 0);
  const netProfit = totalRevenue - totalExpenses;

  const [targetProfit, setTargetProfit] = useState(500);
  const [swWeeks, setSwWeeks] = useState(12);
  const [swStudents, setSwStudents] = useState<Record<string, number>>(() =>
    Object.fromEntries(
      SUMMER_WEEKLY_RATES.map((r) => [
        r.key,
        Math.ceil((totalBudget + 500) / (r.rate * 4.33)),
      ]),
    ),
  );
  const [ssStudents, setSsStudents] = useState<Record<string, number>>(() =>
    Object.fromEntries(SUMMER_SEASON_RATES.map((r) => [r.key, 0])),
  );

  const netProfitColor = netProfit >= 0 ? colors.success : colors.error;

  const SEASON_WEEKS = 12;
  const SEASON_MONTHS = SEASON_WEEKS / 4.33; // ≈ 2.77

  const totalSeasonCost = totalBudget * SEASON_MONTHS;
  const seasonProfitTarget = targetProfit * SEASON_MONTHS;
  const totalSeasonGoal = totalSeasonCost + seasonProfitTarget;

  const swSeasonTotal = SUMMER_WEEKLY_RATES.reduce(
    (s, { key, rate }) => s + (swStudents[key] ?? 0) * rate * swWeeks,
    0,
  );

  const ssSeasonTotal = SUMMER_SEASON_RATES.reduce(
    (s, { key, totalPrice }) => s + (ssStudents[key] ?? 0) * totalPrice,
    0,
  );

  const netSeasonGoal = Math.max(0, totalSeasonGoal - ssSeasonTotal);

  return (
    <div className="space-y-6">
      {/* ── Hero: Profit Target Slider ── */}
      <div style={{ ...cardStyle, padding: "32px" }}>
        <div className="text-center mb-6">
          <p
            className="text-xs font-semibold uppercase tracking-widest mb-2"
            style={{ color: colors.textSecondary }}
          >
            I want to make
          </p>
          <p
            className="text-5xl font-bold mb-1"
            style={{ color: colors.mistyForest }}
          >
            {fmt(targetProfit)}
          </p>
          <p className="text-sm" style={{ color: colors.textSecondary }}>
            per month profit
          </p>
        </div>
        <input
          type="range"
          min={0}
          max={5000}
          step={100}
          value={targetProfit}
          onChange={(e) => setTargetProfit(Number(e.target.value))}
          style={{ width: "100%", accentColor: colors.mistyForest }}
        />
        <div
          className="flex justify-between text-xs mt-1 mb-4"
          style={{ color: colors.textTertiary }}
        >
          <span>$0</span>
          <span>$5,000</span>
        </div>
        <div className="flex justify-center">
          <div
            className="text-sm px-4 py-2 rounded-full"
            style={{ backgroundColor: colors.softCloud }}
          >
            <span style={{ color: colors.textSecondary }}>
              Current actual profit:{" "}
            </span>
            <span className="font-bold" style={{ color: netProfitColor }}>
              {fmt(netProfit)}
            </span>
          </div>
        </div>
      </div>

      {/* ── Weekly Enrollment ── */}
      <div style={{ ...cardStyle, padding: "24px" }}>
        <RevenueGoalHeader
          revenueGoal={totalSeasonGoal}
          mixTotal={swSeasonTotal}
          budget={totalSeasonCost}
          targetProfit={seasonProfitTarget}
          label="Summer Program · 12 weeks · Mon–Thu"
          fullSeasonMonthlyCredit={ssSeasonTotal}
          unit=" for the season"
        />

        {/* Weeks attended slider */}
        <div className="flex items-center gap-4 mb-4 mt-4">
          <p
            className="text-xs font-semibold uppercase tracking-wide whitespace-nowrap"
            style={{ color: colors.textSecondary }}
          >
            Weeks attended
          </p>
          <input
            type="range"
            min={1}
            max={12}
            step={1}
            value={swWeeks}
            onChange={(e) => setSwWeeks(Number(e.target.value))}
            style={{ flex: 1, accentColor: colors.mistyForest }}
          />
          <p
            className="text-xs font-bold whitespace-nowrap"
            style={{ color: colors.mistyForest }}
          >
            {swWeeks} {swWeeks === 1 ? "week" : "weeks"}
          </p>
        </div>

        <div
          style={{
            borderTop: `1px solid ${colors.border}`,
            margin: "20px 0",
          }}
        />

        <p
          className="text-xs font-semibold uppercase tracking-wide mb-3"
          style={{ color: colors.textSecondary }}
        >
          Weekly Enrollment
        </p>
        <div className="space-y-6 mb-4">
          {SUMMER_WEEKLY_RATES.map(({ key, label, rate }) => {
            const neededAlone = Math.ceil(netSeasonGoal / (rate * swWeeks));
            const targetCount = swStudents[key] ?? 0;
            const contribution = targetCount * rate * swWeeks;
            return (
              <CoreSliderRow
                key={key}
                label={label}
                rateLabel={`${fmt(rate)}/wk`}
                contributionLabel={`${fmt(contribution)} total`}
                neededAlone={neededAlone}
                targetCount={targetCount}
                onChange={(n) => setSwStudents((p) => ({ ...p, [key]: n }))}
              />
            );
          })}
        </div>
        <MixSummary
          mixTotal={swSeasonTotal}
          goal={totalSeasonGoal}
          label="Weekly"
          budget={totalSeasonCost}
          targetProfit={seasonProfitTarget}
          unit=" total"
          onReset={() =>
            setSwStudents(
              Object.fromEntries(SUMMER_WEEKLY_RATES.map((r) => [r.key, 0])),
            )
          }
        />

        <div
          style={{
            borderTop: `1px solid ${colors.border}`,
            margin: "24px 0",
          }}
        />

        <p
          className="text-xs font-semibold uppercase tracking-wide mb-3"
          style={{ color: colors.textSecondary }}
        >
          Full Season Enrollment
        </p>
        <div className="space-y-6">
          {SUMMER_SEASON_RATES.map(({ key, label, totalPrice }) => {
            const targetCount = ssStudents[key] ?? 0;
            const contribution = targetCount * totalPrice;
            return (
              <CoreSliderRow
                key={key}
                label={label}
                rateLabel={`${fmt(totalPrice)} total`}
                contributionLabel={`${fmt(contribution)} total`}
                neededAlone={0}
                targetCount={targetCount}
                onChange={(n) => setSsStudents((p) => ({ ...p, [key]: n }))}
              />
            );
          })}
        </div>
        <div
          className="mt-4 pt-3"
          style={{ borderTop: `1px solid ${colors.border}` }}
        >
          <div className="flex justify-between items-baseline">
            <span className="text-xs" style={{ color: colors.textTertiary }}>
              Full season total revenue
            </span>
            <span
              className="text-sm font-semibold"
              style={{ color: colors.textPrimary }}
            >
              {fmt(
                SUMMER_SEASON_RATES.reduce(
                  (s, { key, totalPrice }) =>
                    s + (ssStudents[key] ?? 0) * totalPrice,
                  0,
                ),
              )}{" "}
              total
            </span>
          </div>
        </div>

        <p className="text-xs mt-4" style={{ color: colors.textTertiary }}>
          Registration fee: $75/student · one-time fee
        </p>
      </div>
    </div>
  );
}
