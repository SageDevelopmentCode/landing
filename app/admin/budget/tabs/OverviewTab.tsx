"use client";

import { useState } from "react";
import { gardenColors as colors } from "../../_garden/tokens";
import { austinMonth } from "@/app/lib/budget/money-v2/period";
import {
  BudgetExpense,
  BudgetLineItem,
  BudgetPieChart,
  BudgetVsActual,
  CategoryBudgetRings,
  MiniStat,
  MonthPicker,
  RevenueExpensesLineChart,
  RevenueTrend,
  StripeTransaction,
  cardStyle,
  filterRevenueTransactions,
  fmt,
} from "../parts";


// ─── Overview Tab ────────────────────────────────────────────────────────────

export function OverviewTab({
  lineItems,
  expenses,
  stripeTransactions,
}: {
  lineItems: BudgetLineItem[];
  expenses: BudgetExpense[];
  stripeTransactions: StripeTransaction[];
}) {
  const [selectedMonth, setSelectedMonth] = useState(() =>
    austinMonth(new Date()),
  );

  const totalBudget = lineItems.reduce(
    (s, i) => s + Number(i.planned_amount),
    0,
  );

  const monthExpenses = expenses.filter(
    (e) =>
      e.expense_date.startsWith(selectedMonth) && e.category !== "Savings",
  );
  const monthExpensesAll = expenses.filter((e) =>
    e.expense_date.startsWith(selectedMonth),
  );
  const totalExpenses = monthExpenses.reduce((s, e) => s + Number(e.amount), 0);

  const monthTransactions = filterRevenueTransactions(stripeTransactions).filter(
    (tx) => austinMonth(tx.created_at) === selectedMonth,
  );
  const totalRevenue = monthTransactions.reduce((s, tx) => {
      const net = tx.cover_fees
        ? (tx.intended_amount_cents ?? tx.amount_cents)
        : tx.amount_cents;
      return s + net / 100;
    }, 0);
  const netProfit = totalRevenue - totalExpenses;
  const profitColor = netProfit >= 0 ? colors.success : colors.error;

  // All-time totals (unfiltered)
  const allTimeRevenue = filterRevenueTransactions(stripeTransactions).reduce((s, tx) => {
      const net = tx.cover_fees
        ? (tx.intended_amount_cents ?? tx.amount_cents)
        : tx.amount_cents;
      return s + net / 100;
    }, 0);
  const allTimeExpenses = expenses
    .filter((e) => e.category !== "Savings")
    .reduce((s, e) => s + Number(e.amount), 0);
  const allTimeNet = allTimeRevenue - allTimeExpenses;
  const allTimeNetColor = allTimeNet >= 0 ? colors.success : colors.error;

  const monthLabel = new Date(
    Number(selectedMonth.slice(0, 4)),
    Number(selectedMonth.slice(5, 7)) - 1,
  ).toLocaleString("default", { month: "long", year: "numeric" });

  // Category breakdown for budget (used by BudgetPieChart)
  const byCategory = lineItems.reduce<Record<string, number>>((acc, item) => {
    acc[item.category] =
      (acc[item.category] ?? 0) + Number(item.planned_amount);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      {/* Month picker */}
      <div className="flex items-center gap-3">
        <MonthPicker value={selectedMonth} onChange={setSelectedMonth} />
      </div>

      {/* Revenue vs Expenses line chart */}
      <RevenueExpensesLineChart
        stripeTransactions={stripeTransactions}
        expenses={expenses}
      />

      {/* Stat row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MiniStat
          label={`Planned Budget · ${monthLabel}`}
          value={fmt(totalBudget)}
          color={colors.textPrimary}
          delay={0}
        />
        <MiniStat
          label={`Actual Expenses · ${monthLabel}`}
          value={fmt(totalExpenses)}
          color={colors.error}
          delay={0.05}
        />
        <MiniStat
          label={`Revenue · ${monthLabel}`}
          value={fmt(totalRevenue)}
          color={colors.success}
          delay={0.1}
        />
        <MiniStat
          label={`Net Profit / Loss · ${monthLabel}`}
          value={fmt(netProfit)}
          color={profitColor}
          delay={0.15}
        />
      </div>

      {/* Category ring charts */}
      <CategoryBudgetRings
        lineItems={lineItems}
        monthExpenses={monthExpensesAll}
      />

      {/* Budget allocation donut + Revenue trend */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <BudgetPieChart byCategory={byCategory} total={totalBudget} />
        <div className="space-y-4">
          <RevenueTrend stripeTransactions={stripeTransactions} />
          {/* P&L Summary — monthly + all-time */}
          <div className="grid grid-cols-2 gap-3">
            {[
              {
                title: "This Month",
                revenue: totalRevenue,
                expenses: totalExpenses,
                net: netProfit,
                netColor: profitColor,
              },
              {
                title: "All Time",
                revenue: allTimeRevenue,
                expenses: allTimeExpenses,
                net: allTimeNet,
                netColor: allTimeNetColor,
              },
            ].map(({ title, revenue, expenses: exp, net, netColor }) => (
              <div key={title} style={{ ...cardStyle, padding: "16px" }}>
                <p
                  className="text-xs font-semibold mb-3"
                  style={{
                    color: colors.textSecondary,
                    textTransform: "uppercase",
                    letterSpacing: "0.05em",
                  }}
                >
                  Budget Breakdown
                </p>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span style={{ color: colors.textSecondary }}>Revenue</span>
                    <span style={{ color: colors.success, fontWeight: 600 }}>
                      {fmt(revenue)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span style={{ color: colors.textSecondary }}>
                      Expenses
                    </span>
                    <span style={{ color: colors.error, fontWeight: 600 }}>
                      {fmt(exp)}
                    </span>
                  </div>
                  <div
                    className="flex justify-between pt-2 mt-1"
                    style={{
                      borderTop: `1px solid ${colors.border}`,
                      fontWeight: 700,
                    }}
                  >
                    <span style={{ color: colors.textPrimary }}>Net</span>
                    <span style={{ color: netColor }}>
                      {net < 0 ? `-${fmt(Math.abs(net))}` : fmt(net)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Budget vs. Actual table */}
      <BudgetVsActual lineItems={lineItems} expenses={expenses} />

      {/* Break-even + Tax Reserve */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div style={{ ...cardStyle, padding: "24px" }}>
          <p
            className="text-sm font-semibold mb-3"
            style={{ color: colors.textPrimary }}
          >
            Break-even Analysis
          </p>
          <div
            className="space-y-1 text-sm"
            style={{ color: colors.textSecondary }}
          >
            <p>
              At $1,095/mo (Full Enroll 1–4):{" "}
              <strong style={{ color: colors.textPrimary }}>
                {Math.ceil(totalBudget / 1095)} students
              </strong>
            </p>
            <p>
              At $1,195/mo (Primary):{" "}
              <strong style={{ color: colors.textPrimary }}>
                {Math.ceil(totalBudget / 1195)} students
              </strong>
            </p>
            <p>
              At $375/mo (After Care):{" "}
              <strong style={{ color: colors.textPrimary }}>
                {Math.ceil(totalBudget / 375)} students
              </strong>
            </p>
          </div>
        </div>

        <div style={{ ...cardStyle, padding: "24px" }}>
          <p
            className="text-sm font-semibold mb-2"
            style={{ color: colors.textPrimary }}
          >
            Tax Reserve (25% of profit)
          </p>
          <p
            className="text-xl font-semibold"
            style={{ color: colors.warning }}
          >
            {fmt(Math.max(netProfit * 0.25, 0))}
          </p>
          <p className="text-xs mt-1" style={{ color: colors.textTertiary }}>
            Set aside monthly from any profit
          </p>
        </div>
      </div>
    </div>
  );
}
