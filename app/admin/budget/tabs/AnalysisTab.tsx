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
  SCHOOL_YEAR_RATES,
  SupplementalStepper,
  cardStyle,
  fmt,
} from "../parts";


export function AnalysisTab({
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

  const [syStudents, setSyStudents] = useState<Record<string, number>>({
    full_14: 15,
    full_primary: 10,
    aftercare_enrolled: 0,
    aftercare_non: 0,
    fun_friday: 0,
  });

  const netProfitColor = netProfit >= 0 ? colors.success : colors.error;

  const CORE_SY_RATES = SCHOOL_YEAR_RATES.slice(0, 2);
  const SUPPL_SY_RATES = SCHOOL_YEAR_RATES.slice(2);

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

      {/* ── School Year Enrollment ── */}
      <div style={{ ...cardStyle, padding: "24px" }}>
        {(() => {
          const syMixTotal = SCHOOL_YEAR_RATES.reduce(
            (s, { key, rate }) => s + (syStudents[key] ?? 0) * rate,
            0,
          );
          return (
            <>
              <RevenueGoalHeader
                revenueGoal={totalBudget + targetProfit}
                mixTotal={syMixTotal}
                budget={totalBudget}
                targetProfit={targetProfit}
              />

              <div
                style={{
                  borderTop: `1px solid ${colors.border}`,
                  margin: "20px 0",
                }}
              />

              {/* Core Enrollment */}
              <p
                className="text-xs font-semibold uppercase tracking-wide mb-1"
                style={{ color: colors.textSecondary }}
              >
                Core Enrollment
              </p>
              <p
                className="text-xs mb-4"
                style={{ color: colors.textTertiary }}
              >
                Full-time students are your primary revenue driver.
              </p>
              <div className="space-y-6 mb-6">
                {CORE_SY_RATES.map(({ key, label, rate }) => {
                  const neededAlone = Math.ceil(
                    (totalBudget + targetProfit) / rate,
                  );
                  const targetCount = syStudents[key] ?? 0;
                  return (
                    <CoreSliderRow
                      key={key}
                      label={label}
                      rateLabel={`${fmt(rate)}/mo`}
                      contributionLabel={`${fmt(targetCount * rate)}/mo`}
                      neededAlone={neededAlone}
                      targetCount={targetCount}
                      onChange={(n) =>
                        setSyStudents((p) => ({ ...p, [key]: n }))
                      }
                    />
                  );
                })}
              </div>

              {/* Add-On Programs */}
              <div
                style={{
                  borderTop: `1px solid ${colors.border}`,
                  paddingTop: 16,
                }}
              >
                <div className="flex items-center gap-2 mb-1">
                  <p
                    className="text-xs font-semibold uppercase tracking-wide"
                    style={{ color: colors.textTertiary }}
                  >
                    Add-On Programs
                  </p>
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: 600,
                      padding: "2px 8px",
                      borderRadius: 99,
                      backgroundColor: colors.info,
                      color: colors.infoText,
                    }}
                  >
                    bonus revenue
                  </span>
                </div>
                <p
                  className="text-xs mb-4"
                  style={{ color: colors.textTertiary }}
                >
                  These supplement core revenue — no target needed, every
                  student is a bonus.
                </p>
                <div className="space-y-4">
                  {SUPPL_SY_RATES.map(({ key, label, rate }) => (
                    <SupplementalStepper
                      key={key}
                      label={label}
                      rateLabel={`${fmt(rate)}/mo`}
                      rate={rate}
                      count={syStudents[key] ?? 0}
                      onChange={(n) =>
                        setSyStudents((p) => ({ ...p, [key]: n }))
                      }
                    />
                  ))}
                </div>
              </div>

              <MixSummary
                mixTotal={syMixTotal}
                goal={totalBudget + targetProfit}
                label="School year"
                budget={totalBudget}
                targetProfit={targetProfit}
                onReset={() =>
                  setSyStudents({
                    full_14: 0,
                    full_primary: 0,
                    aftercare_enrolled: 0,
                    aftercare_non: 0,
                    fun_friday: 0,
                  })
                }
              />
            </>
          );
        })()}
      </div>
    </div>
  );
}
