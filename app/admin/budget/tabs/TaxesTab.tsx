"use client";

import { useState } from "react";
import { gardenColors as colors } from "../../_garden/tokens";
import {
  BudgetExpense,
  BudgetIncome,
  MiniStat,
  cardStyle,
  fmt,
} from "../parts";


// ─── Taxes Tab ────────────────────────────────────────────────────────────────

export function TaxesTab({
  expenses,
  income,
}: {
  expenses: BudgetExpense[];
  income: BudgetIncome[];
}) {
  const [federalRate, setFederalRate] = useState(21);
  const [txRate, setTxRate] = useState(0.375);
  const [totalTaxRate, setTotalTaxRate] = useState(25);

  const totalRevenue = income.reduce((s, i) => s + Number(i.amount), 0);
  const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0);
  const netProfit = totalRevenue - totalExpenses;
  const taxReserve = Math.max(netProfit * (totalTaxRate / 100), 0);

  // Payroll
  const staff1Gross = 112 * 20;
  const staff2Gross = 128 * 25;
  const ownerPay = 2500;

  const ficaRate = 0.0765;
  const selfEmpRate = 0.153;

  const staff1FICA = staff1Gross * ficaRate;
  const staff2FICA = staff2Gross * ficaRate;
  const ownerSE = ownerPay * selfEmpRate;

  const totalPayrollTax = staff1FICA + staff2FICA + ownerSE;

  // Quarterly estimates (simple: annual profit / 4 × rate)
  const annualProfit = netProfit * 12;
  const quarterlyTax = Math.max((annualProfit * (totalTaxRate / 100)) / 4, 0);

  const quarters = [
    { q: "Q1 (Apr 15)", amount: quarterlyTax },
    { q: "Q2 (Jun 15)", amount: quarterlyTax },
    { q: "Q3 (Sep 15)", amount: quarterlyTax },
    { q: "Q4 (Jan 15)", amount: quarterlyTax },
  ];

  return (
    <div className="space-y-6">
      {/* Tax rate controls */}
      <div style={{ ...cardStyle, padding: "24px" }}>
        <p
          className="text-sm font-semibold mb-4"
          style={{ color: colors.textPrimary }}
        >
          Tax Rate Settings
        </p>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {[
            {
              label: "Federal Corporate Rate (%)",
              value: federalRate,
              min: 0,
              max: 50,
              step: 1,
              setter: setFederalRate,
            },
            {
              label: "TX Franchise Tax Rate (%)",
              value: txRate,
              min: 0,
              max: 5,
              step: 0.125,
              setter: setTxRate,
            },
            {
              label: "Total Reserve % (of profit)",
              value: totalTaxRate,
              min: 0,
              max: 50,
              step: 1,
              setter: setTotalTaxRate,
            },
          ].map(({ label, value, min, max, step, setter }) => (
            <div key={label}>
              <div className="flex justify-between mb-1">
                <label
                  className="text-xs"
                  style={{ color: colors.textSecondary }}
                >
                  {label}
                </label>
                <span
                  className="text-xs font-semibold"
                  style={{ color: colors.mistyForest }}
                >
                  {value}%
                </span>
              </div>
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={value}
                onChange={(e) => setter(Number(e.target.value))}
                style={{ width: "100%", accentColor: colors.mistyForest }}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Monthly reserve summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <MiniStat
          label="Current Month Profit"
          value={fmt(netProfit)}
          color={netProfit >= 0 ? colors.success : colors.error}
        />
        <MiniStat
          label={`Tax Reserve (${totalTaxRate}% of profit)`}
          value={fmt(taxReserve)}
          color={colors.warning}
          delay={0.05}
        />
        <MiniStat
          label="After-Tax Net"
          value={fmt(Math.max(netProfit - taxReserve, 0))}
          color={colors.mistyForest}
          delay={0.1}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Quarterly calendar */}
        <div style={{ ...cardStyle, padding: "24px" }}>
          <p
            className="text-sm font-semibold mb-4"
            style={{ color: colors.textPrimary }}
          >
            Estimated Quarterly Tax Payments
          </p>
          <p className="text-xs mb-4" style={{ color: colors.textSecondary }}>
            Based on annualized profit × {totalTaxRate}% ÷ 4
          </p>
          <div className="space-y-3">
            {quarters.map(({ q, amount }) => (
              <div
                key={q}
                className="flex items-center justify-between p-3 rounded-lg"
                style={{ backgroundColor: colors.warmLinen }}
              >
                <span
                  className="text-sm font-medium"
                  style={{ color: colors.textPrimary }}
                >
                  {q}
                </span>
                <span
                  className="text-sm font-bold"
                  style={{ color: colors.warning }}
                >
                  {fmt(amount)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Payroll tax breakdown */}
        <div style={{ ...cardStyle, padding: "24px" }}>
          <p
            className="text-sm font-semibold mb-4"
            style={{ color: colors.textPrimary }}
          >
            Payroll Tax Breakdown (Monthly)
          </p>
          <div className="space-y-3">
            {[
              {
                label: "Staff 1 (112 hrs × $20)",
                gross: staff1Gross,
                tax: staff1FICA,
                note: "Employer FICA 7.65%",
              },
              {
                label: "Staff 2 (128 hrs × $25)",
                gross: staff2Gross,
                tax: staff2FICA,
                note: "Employer FICA 7.65%",
              },
              {
                label: "Owner ($2,500 draw)",
                gross: ownerPay,
                tax: ownerSE,
                note: "Self-employment tax 15.3%",
              },
            ].map(({ label, gross, tax, note }) => (
              <div
                key={label}
                className="p-3 rounded-lg"
                style={{
                  border: `1px solid ${colors.border}`,
                  backgroundColor: colors.softCloud,
                }}
              >
                <div className="flex justify-between items-start">
                  <div>
                    <p
                      className="text-xs font-semibold"
                      style={{ color: colors.textPrimary }}
                    >
                      {label}
                    </p>
                    <p
                      className="text-xs"
                      style={{ color: colors.textTertiary }}
                    >
                      {note}
                    </p>
                  </div>
                  <div className="text-right">
                    <p
                      className="text-xs"
                      style={{ color: colors.textSecondary }}
                    >
                      Gross: {fmt(gross)}
                    </p>
                    <p
                      className="text-sm font-bold"
                      style={{ color: colors.error }}
                    >
                      Tax: {fmt(tax)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
            <div
              className="flex justify-between p-3 rounded-lg"
              style={{ backgroundColor: colors.pastelSage }}
            >
              <span
                className="text-sm font-bold"
                style={{ color: colors.mistyForest }}
              >
                Total Employer Payroll Taxes
              </span>
              <span
                className="text-sm font-bold"
                style={{ color: colors.mistyForest }}
              >
                {fmt(totalPayrollTax)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
