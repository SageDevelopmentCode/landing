"use client";

import React, { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { motion } from "framer-motion";
import { gardenColors as colors, gardenRadius as radius, gardenShadows as shadows } from "../_garden/tokens";
import type { Tables } from "../../types/database.types";

export type BudgetIncome = Tables<{ schema: "budget" }, "income">;
export type BudgetExpense = Tables<{ schema: "budget" }, "expenses">;
export type BudgetLineItem = Tables<{ schema: "budget" }, "line_items">;
export type StripeTransaction = {
  id: string;
  stripe_session_id: string | null;
  stripe_payment_intent_id: string | null;
  payment_type: string;
  status: string;
  amount_cents: number;
  intended_amount_cents: number | null;
  currency: string;
  cover_fees: boolean | null;
  payer_name: string | null;
  payer_email: string | null;
  description: string | null;
  student_id: string | null;
  application_id: string | null;
  parent_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string | null;
  is_deleted: boolean;
  exclude_from_revenue: boolean;
};

export function isRevenueAttributionRow(tx: StripeTransaction): boolean {
  const meta = (tx.metadata ?? {}) as Record<string, string>;
  return (
    meta.is_sibling_split === "true" || meta.bundled_with_supply_fee === "true"
  );
}

export function filterRevenueTransactions(
  transactions: StripeTransaction[],
  { hideExcluded = true } = {},
): StripeTransaction[] {
  return transactions.filter(
    (tx) =>
      !isRevenueAttributionRow(tx) &&
      (!hideExcluded || !tx.exclude_from_revenue),
  );
}

export function supabase() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}

export const fmt = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    n,
  );

export const CATEGORIES = [
  // Income-related
  "Tuition",
  "Donations",
  // Personnel
  "Teacher Pay",
  "Staff Pay",
  "Contractor / 1099",
  "Payroll Taxes",
  // Facilities
  "Rent",
  "Utilities",
  "Maintenance & Repairs",
  "Furniture & Equipment",
  // Program
  "Supplies & Materials",
  "Food & Meals",
  "Curriculum",
  "Field Trips",
  "Technology & Software",
  // Operations
  "Insurance",
  "Marketing",
  "Professional Services",
  "Administrative",
  "Fuel & Transportation",
  // Other
  "Savings",
  "Other",
];

export const CATEGORY_EMOJI: Record<string, string> = {
  Tuition: "🎓",
  Donations: "🎁",
  "Teacher Pay": "👩‍🏫",
  "Staff Pay": "👥",
  "Contractor / 1099": "🔧",
  "Payroll Taxes": "📋",
  Rent: "🏠",
  Utilities: "💡",
  "Maintenance & Repairs": "🛠️",
  "Furniture & Equipment": "🪑",
  "Supplies & Materials": "📦",
  "Food & Meals": "🍽️",
  Curriculum: "📚",
  "Field Trips": "🚌",
  "Technology & Software": "💻",
  Insurance: "🛡️",
  Marketing: "📣",
  "Professional Services": "💼",
  Administrative: "📁",
  "Fuel & Transportation": "⛽",
  Savings: "🏦",
  Other: "📎",
};

// ─── Reusable styles ────────────────────────────────────────────────────────

export const cardStyle = {
  backgroundColor: "white",
  borderRadius: "24px",
  border: "none",
  boxShadow: shadows.card,
};

export const inputStyle = {
  border: "none",
  boxShadow: `inset 0 0 0 1px ${colors.borderStrong}`,
  borderRadius: "14px",
  padding: "9px 14px",
  minHeight: "40px",
  fontSize: "14px",
  fontWeight: 600,
  color: colors.textPrimary,
  backgroundColor: "white",
  outline: "none",
  width: "100%",
};

const pill = {
  borderRadius: "9999px",
  minHeight: "36px",
  fontSize: "13px",
  fontWeight: 800,
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "6px",
} as const;

export const btnPrimary = {
  ...pill,
  backgroundColor: colors.accentBright,
  color: "white",
  border: "none",
  padding: "8px 16px",
  boxShadow: "0 3px 0 0 var(--sf-sage-deep)",
};

export const btnGhost = {
  ...pill,
  backgroundColor: "white",
  color: colors.textPrimary,
  border: "none",
  boxShadow: `inset 0 0 0 1px ${colors.borderStrong}`,
  padding: "8px 14px",
};

export const btnDanger = {
  ...pill,
  backgroundColor: colors.error,
  color: "#ffffff",
  border: "none",
  padding: "8px 14px",
  fontSize: "12px",
};

// ─── Mini Stat Card ──────────────────────────────────────────────────────────

export function MiniStat({
  label,
  value,
  color,
  delay = 0,
}: {
  label: string;
  value: string;
  color: string;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay }}
      style={{ ...cardStyle, padding: "16px 18px" }}
      className="flex min-h-[88px] min-w-0 flex-col justify-between gap-1"
    >
      <p
        className="text-xs font-extrabold"
        style={{ color: colors.textSecondary }}
      >
        {label}
      </p>
      <p className="sf-display truncate text-[22px] leading-none tabular-nums xl:text-[26px]" style={{ color }} title={value}>
        {value}
      </p>
    </motion.div>
  );
}

// ─── Category Budget Rings ───────────────────────────────────────────────────

export const RING_R = 36;
export const RING_CIRC = 2 * Math.PI * RING_R;

export function CategoryBudgetRings({
  lineItems,
  monthExpenses,
}: {
  lineItems: BudgetLineItem[];
  monthExpenses: BudgetExpense[];
}) {
  const plannedByCategory = lineItems.reduce<Record<string, number>>(
    (acc, i) => {
      acc[i.category] = (acc[i.category] ?? 0) + Number(i.planned_amount);
      return acc;
    },
    {},
  );

  const actualByCategory = monthExpenses.reduce<Record<string, number>>(
    (acc, e) => {
      const cat = e.category ?? "Other";
      acc[cat] = (acc[cat] ?? 0) + Number(e.amount);
      return acc;
    },
    {},
  );

  const rows = Object.entries(plannedByCategory)
    .sort(([, a], [, b]) => b - a)
    .map(([cat, planned]) => {
      const actual = actualByCategory[cat] ?? 0;
      const variance = planned - actual;
      const pct = planned > 0 ? actual / planned : 0;
      const over = actual > planned;
      return { cat, planned, actual, variance, pct, over };
    });

  if (rows.length === 0) return null;

  return (
    <div style={{ ...cardStyle, padding: "24px" }}>
      <p
        className="text-sm font-semibold mb-4"
        style={{ color: colors.textPrimary }}
      >
        Budget Usage by Category
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        {rows.map((row, i) => {
          const emoji = CATEGORY_EMOJI[row.cat] ?? "💰";
          const clampedPct = Math.min(row.pct, 1);
          const dashLen = clampedPct * RING_CIRC;
          const displayOver = row.cat === "Savings" ? !row.over : row.over;
          const strokeColor = displayOver
            ? colors.error
            : SLICE_COLORS[i % SLICE_COLORS.length];
          const textColor = "#ffffff";
          const bgColor = displayOver ? colors.error : colors.success;

          return (
            <motion.div
              key={row.cat}
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3, delay: i * 0.04 }}
              style={{
                ...cardStyle,
                padding: "16px 12px",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "8px",
                textAlign: "center",
              }}
            >
              {/* Ring chart */}
              <div style={{ position: "relative", width: 92, height: 92 }}>
                <svg width={92} height={92}>
                  {/* Track */}
                  <circle
                    cx={46}
                    cy={46}
                    r={RING_R}
                    fill="none"
                    stroke={colors.warmLinen}
                    strokeWidth={10}
                  />
                  {/* Over-budget full ring fill */}
                  {row.over && (
                    <circle
                      cx={46}
                      cy={46}
                      r={RING_R}
                      fill="none"
                      stroke={colors.error}
                      strokeWidth={10}
                    />
                  )}
                  {/* Progress arc, starts at 12 o'clock */}
                  <motion.circle
                    cx={46}
                    cy={46}
                    r={RING_R}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={10}
                    strokeLinecap="round"
                    strokeDasharray={`${dashLen} ${RING_CIRC}`}
                    strokeDashoffset={0}
                    transform="rotate(-90 46 46)"
                    initial={{ strokeDasharray: `0 ${RING_CIRC}` }}
                    animate={{ strokeDasharray: `${dashLen} ${RING_CIRC}` }}
                    transition={{
                      duration: 0.6,
                      delay: i * 0.04,
                      ease: "easeOut" as const,
                    }}
                  />
                </svg>
                {/* Emoji center */}
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "22px",
                  }}
                >
                  {emoji}
                </div>
              </div>

              {/* Category name */}
              <p
                style={{
                  fontSize: "11px",
                  fontWeight: 600,
                  color: colors.textPrimary,
                  lineHeight: 1.3,
                }}
              >
                {row.cat}
              </p>

              {/* Usage % */}
              <p
                style={{
                  fontSize: "14px",
                  fontWeight: 700,
                  color: textColor,
                }}
              >
                {(clampedPct * 100).toFixed(0)}%
              </p>

              {/* Planned / Actual */}
              <div
                style={{
                  fontSize: "11px",
                  color: colors.textSecondary,
                  width: "100%",
                }}
              >
                <div className="flex justify-between">
                  <span>Plan</span>
                  <span style={{ color: colors.textPrimary, fontWeight: 600 }}>
                    {fmt(row.planned)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Actual</span>
                  <span style={{ color: colors.textPrimary, fontWeight: 600 }}>
                    {fmt(row.actual)}
                  </span>
                </div>
              </div>

              {/* Over / Under badge */}
              <div
                style={{
                  backgroundColor: bgColor,
                  color: textColor,
                  borderRadius: radius.sm,
                  padding: "2px 8px",
                  fontSize: "10px",
                  fontWeight: 700,
                  whiteSpace: "nowrap",
                }}
              >
                {row.over
                  ? `▲ ${fmt(Math.abs(row.variance))} over`
                  : `▼ ${fmt(Math.abs(row.variance))} left`}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Revenue vs Expenses Line Chart ──────────────────────────────────────────

export function RevenueExpensesLineChart({
  stripeTransactions,
  expenses,
}: {
  stripeTransactions: StripeTransaction[];
  expenses: BudgetExpense[];
}) {
  const PAD = { top: 20, right: 24, bottom: 40, left: 72 };
  const SVG_W = 800;
  const SVG_H = 220;
  const chartW = SVG_W - PAD.left - PAD.right;
  const chartH = SVG_H - PAD.top - PAD.bottom;

  // Collect all months from both data sources
  const monthSet = new Set<string>();
  stripeTransactions.forEach((tx) => monthSet.add(tx.created_at.slice(0, 7)));
  expenses.forEach((e) => monthSet.add(e.expense_date.slice(0, 7)));
  const allMonths = Array.from(monthSet).sort();

  // Need at least 2 points to draw lines
  if (allMonths.length < 2) return null;

  const data = allMonths.map((m) => {
    const revenue = filterRevenueTransactions(stripeTransactions)
      .filter((tx) => tx.created_at.slice(0, 7) === m)
      .reduce((s, tx) => {
        const net = tx.cover_fees
          ? (tx.intended_amount_cents ?? tx.amount_cents)
          : tx.amount_cents;
        return s + net / 100;
      }, 0);
    const expenseTotal = expenses
      .filter((e) => e.expense_date.startsWith(m) && e.category !== "Savings")
      .reduce((s, e) => s + Number(e.amount), 0);
    return { month: m, revenue, expenses: expenseTotal };
  });

  const maxVal = Math.max(
    ...data.map((d) => Math.max(d.revenue, d.expenses)),
    1,
  );

  const x = (i: number) =>
    allMonths.length > 1
      ? PAD.left + (i / (allMonths.length - 1)) * chartW
      : PAD.left + chartW / 2;

  const y = (val: number) => PAD.top + chartH - (val / maxVal) * chartH;

  const revPath = data
    .map((d, i) => `${i === 0 ? "M" : "L"} ${x(i)} ${y(d.revenue)}`)
    .join(" ");
  const expPath = data
    .map((d, i) => `${i === 0 ? "M" : "L"} ${x(i)} ${y(d.expenses)}`)
    .join(" ");

  // Area fill under revenue line back to baseline
  const revArea =
    `M ${x(0)} ${y(data[0].revenue)} ` +
    data
      .slice(1)
      .map((d, i) => `L ${x(i + 1)} ${y(d.revenue)}`)
      .join(" ") +
    ` L ${x(data.length - 1)} ${PAD.top + chartH} L ${x(0)} ${PAD.top + chartH} Z`;

  const fmtMo = (m: string) =>
    new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1).toLocaleString(
      "default",
      {
        month: "short",
      },
    );

  const GRIDLINES = 4;
  const gridVals = Array.from(
    { length: GRIDLINES + 1 },
    (_, i) => (maxVal / GRIDLINES) * i,
  );

  const fmtShort = (n: number) => {
    if (n >= 1000) return `$${(n / 1000).toFixed(0)}k`;
    return `$${n.toFixed(0)}`;
  };

  return (
    <div style={{ ...cardStyle, padding: "24px" }}>
      <div className="flex items-center justify-between mb-4">
        <p
          className="text-sm font-semibold"
          style={{ color: colors.textPrimary }}
        >
          Revenue vs. Expenses
        </p>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <div
              style={{
                width: 10,
                height: 10,
                borderRadius: "50%",
                backgroundColor: colors.success,
              }}
            />
            <span style={{ fontSize: "12px", color: colors.textSecondary }}>
              Revenue
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <div
              style={{
                width: 10,
                height: 10,
                borderRadius: "50%",
                backgroundColor: colors.error,
              }}
            />
            <span style={{ fontSize: "12px", color: colors.textSecondary }}>
              Expenses
            </span>
          </div>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${SVG_W} ${SVG_H}`}
        style={{ width: "100%", height: "auto", overflow: "visible" }}
      >
        <defs>
          <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={colors.success} stopOpacity={0.18} />
            <stop offset="100%" stopColor={colors.success} stopOpacity={0} />
          </linearGradient>
        </defs>

        {/* Gridlines + Y-axis labels */}
        {gridVals.map((v) => (
          <g key={v}>
            <line
              x1={PAD.left}
              y1={y(v)}
              x2={PAD.left + chartW}
              y2={y(v)}
              stroke={colors.border}
              strokeWidth={1}
              strokeDasharray="4 3"
            />
            <text
              x={PAD.left - 8}
              y={y(v) + 4}
              textAnchor="end"
              fontSize={10}
              fill={colors.textSecondary}
            >
              {fmtShort(v)}
            </text>
          </g>
        ))}

        {/* Revenue area fill */}
        <path d={revArea} fill="url(#revGrad)" />

        {/* Expense line */}
        <motion.path
          d={expPath}
          fill="none"
          stroke={colors.error}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 1.0, ease: "easeOut" }}
        />

        {/* Revenue line (drawn on top) */}
        <motion.path
          d={revPath}
          fill="none"
          stroke={colors.success}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 1.0, ease: "easeOut", delay: 0.1 }}
        />

        {/* Dots */}
        {data.map((d, i) => (
          <g key={d.month}>
            <circle cx={x(i)} cy={y(d.revenue)} r={4} fill={colors.success} />
            <circle cx={x(i)} cy={y(d.expenses)} r={4} fill={colors.error} />
          </g>
        ))}

        {/* X-axis labels */}
        {data.map((d, i) => (
          <text
            key={d.month}
            x={x(i)}
            y={PAD.top + chartH + 18}
            textAnchor="middle"
            fontSize={10}
            fill={colors.textSecondary}
          >
            {fmtMo(d.month)}
          </text>
        ))}
      </svg>
    </div>
  );
}

// ─── Revenue Trend ────────────────────────────────────────────────────────────

export function RevenueTrend({
  stripeTransactions,
}: {
  stripeTransactions: StripeTransaction[];
}) {
  const now = new Date();
  const months: string[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(d.toISOString().slice(0, 7));
  }

  const data = months.map((m) => {
    const total = filterRevenueTransactions(stripeTransactions)
      .filter((tx) => tx.created_at.slice(0, 7) === m)
      .reduce((s, tx) => {
        const net = tx.cover_fees
          ? (tx.intended_amount_cents ?? tx.amount_cents)
          : tx.amount_cents;
        return s + net / 100;
      }, 0);
    return { month: m, total };
  });

  const maxVal = Math.max(...data.map((d) => d.total), 1);

  const fmtMo = (m: string) =>
    new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1).toLocaleString(
      "default",
      { month: "short" },
    );

  const BAR_MAX_PX = 80;

  return (
    <div style={{ ...cardStyle, padding: "24px" }}>
      <p
        className="text-sm font-semibold mb-4"
        style={{ color: colors.textPrimary }}
      >
        Revenue Trend (6 months)
      </p>

      {/* Amount labels */}
      <div style={{ display: "flex", gap: "6px", marginBottom: "4px" }}>
        {data.map((d) => (
          <div
            key={d.month}
            style={{
              flex: 1,
              textAlign: "center",
              fontSize: "9px",
              color: colors.textSecondary,
              minHeight: "14px",
            }}
          >
            {d.total > 0 ? fmt(d.total) : "—"}
          </div>
        ))}
      </div>

      {/* Bars */}
      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          gap: "6px",
          height: `${BAR_MAX_PX}px`,
        }}
      >
        {data.map((d, i) => {
          const barH =
            d.total > 0 ? Math.max((d.total / maxVal) * BAR_MAX_PX, 4) : 0;
          return (
            <motion.div
              key={d.month}
              initial={{ height: 0 }}
              animate={{ height: barH }}
              transition={{
                duration: 0.5,
                delay: i * 0.07,
                ease: "easeOut" as const,
              }}
              style={{
                flex: 1,
                borderRadius: "4px 4px 0 0",
                backgroundColor: colors.mistyForest,
              }}
            />
          );
        })}
      </div>

      {/* Baseline */}
      <div
        style={{
          height: "1px",
          backgroundColor: colors.border,
          marginBottom: "4px",
        }}
      />

      {/* Month labels */}
      <div style={{ display: "flex", gap: "6px" }}>
        {data.map((d) => (
          <div
            key={d.month}
            style={{
              flex: 1,
              textAlign: "center",
              fontSize: "10px",
              color: colors.textSecondary,
            }}
          >
            {fmtMo(d.month)}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── MonthPicker ─────────────────────────────────────────────────────────────

export const MONTH_ABBRS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function MonthPicker({
  value,
  onChange,
  placeholder = "Select month",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  const parsed = value
    ? { y: Number(value.slice(0, 4)), m: Number(value.slice(5, 7)) - 1 }
    : null;
  const [viewYear, setViewYear] = React.useState(
    parsed?.y ?? new Date().getFullYear(),
  );

  React.useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const label = parsed ? `${MONTH_ABBRS[parsed.m]} ${parsed.y}` : placeholder;

  return (
    <div ref={ref} style={{ position: "relative", display: "inline-block" }}>
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          if (parsed) setViewYear(parsed.y);
        }}
        style={{
          ...inputStyle,
          width: "140px",
          cursor: "pointer",
          textAlign: "left",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          color: parsed ? colors.textPrimary : colors.textSecondary,
        }}
      >
        <span>{label}</span>
        <span style={{ fontSize: "10px", color: colors.textSecondary }}>▾</span>
      </button>
      {open && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            zIndex: 200,
            backgroundColor: colors.elevated,
            border: `1px solid ${colors.border}`,
            borderRadius: radius.md,
            boxShadow: shadows.soft,
            padding: "12px",
            minWidth: "200px",
          }}
        >
          {/* Year nav */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "10px",
            }}
          >
            <button
              type="button"
              onClick={() => setViewYear((y) => y - 1)}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                color: colors.textSecondary,
                fontSize: "14px",
                padding: "2px 6px",
              }}
            >
              ‹
            </button>
            <span
              style={{
                fontSize: "13px",
                fontWeight: 600,
                color: colors.textPrimary,
              }}
            >
              {viewYear}
            </span>
            <button
              type="button"
              onClick={() => setViewYear((y) => y + 1)}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                color: colors.textSecondary,
                fontSize: "14px",
                padding: "2px 6px",
              }}
            >
              ›
            </button>
          </div>
          {/* Month grid */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: "4px",
            }}
          >
            {MONTH_ABBRS.map((abbr, idx) => {
              const isSelected = parsed?.y === viewYear && parsed?.m === idx;
              return (
                <button
                  key={abbr}
                  type="button"
                  onClick={() => {
                    onChange(`${viewYear}-${String(idx + 1).padStart(2, "0")}`);
                    setOpen(false);
                  }}
                  style={{
                    padding: "6px 4px",
                    borderRadius: radius.sm,
                    border: "none",
                    cursor: "pointer",
                    fontSize: "12px",
                    fontWeight: isSelected ? 600 : 400,
                    backgroundColor: isSelected ? colors.accent : "transparent",
                    color: isSelected ? "#fff" : colors.textPrimary,
                    transition: "background 0.15s",
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected)
                      (
                        e.currentTarget as HTMLButtonElement
                      ).style.backgroundColor = colors.accentLight;
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected)
                      (
                        e.currentTarget as HTMLButtonElement
                      ).style.backgroundColor = "transparent";
                  }}
                >
                  {abbr}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── DatePicker ──────────────────────────────────────────────────────────────

export function DatePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  const parsed = value
    ? {
        y: Number(value.slice(0, 4)),
        m: Number(value.slice(5, 7)) - 1,
        d: Number(value.slice(8, 10)),
      }
    : null;
  const today = new Date();
  const [viewY, setViewY] = React.useState(parsed?.y ?? today.getFullYear());
  const [viewM, setViewM] = React.useState(parsed?.m ?? today.getMonth());

  React.useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const label = parsed
    ? `${MONTH_ABBRS[parsed.m]} ${parsed.d}, ${parsed.y}`
    : "Select date";

  const daysInMonth = new Date(viewY, viewM + 1, 0).getDate();
  const firstDow = new Date(viewY, viewM, 1).getDay();

  const prevMonth = () => {
    if (viewM === 0) {
      setViewM(11);
      setViewY((y) => y - 1);
    } else setViewM((m) => m - 1);
  };
  const nextMonth = () => {
    if (viewM === 11) {
      setViewM(0);
      setViewY((y) => y + 1);
    } else setViewM((m) => m + 1);
  };

  return (
    <div
      ref={ref}
      style={{ position: "relative", display: "block", width: "100%" }}
    >
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          if (parsed) {
            setViewY(parsed.y);
            setViewM(parsed.m);
          }
        }}
        style={{
          ...inputStyle,
          cursor: "pointer",
          textAlign: "left",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          color: parsed ? colors.textPrimary : colors.textSecondary,
        }}
      >
        <span>{label}</span>
        <span style={{ fontSize: "10px", color: colors.textSecondary }}>▾</span>
      </button>
      {open && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            zIndex: 200,
            backgroundColor: colors.elevated,
            border: `1px solid ${colors.border}`,
            borderRadius: radius.md,
            boxShadow: shadows.soft,
            padding: "12px",
            minWidth: "220px",
          }}
        >
          {/* Month/year nav */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "10px",
            }}
          >
            <button
              type="button"
              onClick={prevMonth}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                color: colors.textSecondary,
                fontSize: "14px",
                padding: "2px 6px",
              }}
            >
              ‹
            </button>
            <span
              style={{
                fontSize: "13px",
                fontWeight: 600,
                color: colors.textPrimary,
              }}
            >
              {MONTH_ABBRS[viewM]} {viewY}
            </span>
            <button
              type="button"
              onClick={nextMonth}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                color: colors.textSecondary,
                fontSize: "14px",
                padding: "2px 6px",
              }}
            >
              ›
            </button>
          </div>
          {/* Weekday headers */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(7, 1fr)",
              gap: "2px",
              marginBottom: "4px",
            }}
          >
            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
              <div
                key={d}
                style={{
                  textAlign: "center",
                  fontSize: "10px",
                  color: colors.textTertiary,
                  padding: "2px 0",
                }}
              >
                {d}
              </div>
            ))}
          </div>
          {/* Day grid */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(7, 1fr)",
              gap: "2px",
            }}
          >
            {Array.from({ length: firstDow }).map((_, i) => (
              <div key={`e${i}`} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const isSelected =
                parsed?.y === viewY && parsed?.m === viewM && parsed?.d === day;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => {
                    onChange(
                      `${viewY}-${String(viewM + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
                    );
                    setOpen(false);
                  }}
                  style={{
                    padding: "5px 0",
                    borderRadius: radius.sm,
                    border: "none",
                    cursor: "pointer",
                    fontSize: "12px",
                    textAlign: "center",
                    fontWeight: isSelected ? 600 : 400,
                    backgroundColor: isSelected ? colors.accent : "transparent",
                    color: isSelected ? "#fff" : colors.textPrimary,
                    transition: "background 0.15s",
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected)
                      (
                        e.currentTarget as HTMLButtonElement
                      ).style.backgroundColor = colors.accentLight;
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected)
                      (
                        e.currentTarget as HTMLButtonElement
                      ).style.backgroundColor = "transparent";
                  }}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Budget Pie Chart ─────────────────────────────────────────────────────────

export const SLICE_COLORS = [
  "#5E7C68",
  "#BFD8C0",
  "#E6B7B2",
  "#C7DBE6",
  "#F6DFA6",
  "#EBC5A3",
  "#A8C5DA",
  "#D4B8A8",
];

export const RADIUS = 80;
export const CIRC = 2 * Math.PI * RADIUS;

export function BudgetPieChart({
  byCategory,
  total,
  title = "Budget Breakdown",
  embedded = false,
  centerSubLabel = "monthly budget",
}: {
  byCategory: Record<string, number>;
  total: number;
  title?: string;
  embedded?: boolean;
  centerSubLabel?: string;
}) {
  const cx = 110,
    cy = 110;
  const entries = Object.entries(byCategory).sort(([, a], [, b]) => b - a);

  const slices = entries.reduce<{
    slices: Array<{
      cat: string;
      val: number;
      pct: number;
      dashLen: number;
      offset: number;
      color: string;
    }>;
    cumulative: number;
  }>(
    (acc, [cat, val], i) => {
      const pct = total > 0 ? val / total : 0;
      const dashLen = pct * CIRC;
      const offset = CIRC - acc.cumulative - CIRC / 4;
      return {
        cumulative: acc.cumulative + dashLen,
        slices: [
          ...acc.slices,
          {
            cat,
            val,
            pct,
            dashLen,
            offset,
            color: SLICE_COLORS[i % SLICE_COLORS.length],
          },
        ],
      };
    },
    { slices: [], cumulative: 0 },
  ).slices;

  if (total === 0) return null;

  const chartBody = (
    <>
      {!embedded && (
        <p
          className="text-sm font-semibold mb-4"
          style={{ color: colors.textPrimary }}
        >
          {title}
        </p>
      )}
      <div className="flex flex-col md:flex-row gap-8 items-start">
        {/* Donut SVG */}
        <div style={{ flexShrink: 0 }}>
          <svg width={220} height={220}>
            <circle
              cx={cx}
              cy={cy}
              r={RADIUS}
              fill="none"
              stroke={colors.warmLinen}
              strokeWidth={30}
            />
            {slices.map((slice, i) => (
              <motion.circle
                key={slice.cat}
                cx={cx}
                cy={cy}
                r={RADIUS}
                fill="none"
                stroke={slice.color}
                strokeWidth={30}
                strokeDasharray={`${slice.dashLen} ${CIRC}`}
                strokeDashoffset={slice.offset}
                initial={{ strokeDasharray: `0 ${CIRC}` }}
                animate={{ strokeDasharray: `${slice.dashLen} ${CIRC}` }}
                transition={{
                  duration: 0.6,
                  delay: i * 0.08,
                  ease: "easeOut" as const,
                }}
              />
            ))}
            <circle cx={cx} cy={cy} r={50} fill="white" />
            <text
              x={cx}
              y={cy - 6}
              textAnchor="middle"
              fontSize="13"
              fontWeight="700"
              fill={colors.textPrimary}
            >
              {fmt(total)}
            </text>
            <text
              x={cx}
              y={cy + 12}
              textAnchor="middle"
              fontSize="10"
              fill={colors.textSecondary}
            >
              {centerSubLabel}
            </text>
          </svg>
        </div>

        {/* Legend */}
        {!embedded && (
        <div className="flex-1 space-y-3" style={{ minWidth: 0 }}>
          {slices.map((slice) => (
            <div key={slice.cat} className="space-y-1">
              <div className="flex items-center gap-3">
                <div
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: "50%",
                    backgroundColor: slice.color,
                    flexShrink: 0,
                  }}
                />
                <span
                  className="text-sm flex-1"
                  style={{ color: colors.textSecondary }}
                >
                  {slice.cat}
                </span>
                <span
                  className="text-sm font-medium"
                  style={{ color: colors.textPrimary }}
                >
                  {fmt(slice.val)}
                </span>
                <span
                  className="text-xs"
                  style={{
                    color: colors.textTertiary,
                    minWidth: 40,
                    textAlign: "right",
                  }}
                >
                  {(slice.pct * 100).toFixed(1)}%
                </span>
              </div>
              <div
                style={{
                  height: 4,
                  borderRadius: 99,
                  backgroundColor: colors.warmLinen,
                  overflow: "hidden",
                  marginLeft: 22,
                }}
              >
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${slice.pct * 100}%` }}
                  transition={{ duration: 0.5, ease: "easeOut" as const }}
                  style={{
                    height: "100%",
                    borderRadius: 99,
                    backgroundColor: slice.color,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
        )}
      </div>
    </>
  );

  if (embedded) return chartBody;

  return (
    <div style={{ ...cardStyle, padding: "24px" }}>{chartBody}</div>
  );
}

export function ExpenseSpendingBreakdown({
  byCategory,
  total,
  monthLabel,
  onCategorySelect,
}: {
  byCategory: Record<string, number>;
  total: number;
  monthLabel?: string;
  onCategorySelect?: (category: string) => void;
}) {
  if (total <= 0) return null;

  const entries = Object.entries(byCategory)
    .filter(([cat]) => cat !== "Savings")
    .sort(([, a], [, b]) => b - a);

  if (entries.length === 0) return null;

  const chartTitle = monthLabel
    ? `Actual spending — ${monthLabel}`
    : "Actual spending by category";

  return (
    <div style={{ ...cardStyle, padding: "24px" }}>
      <p
        className="text-sm font-semibold mb-4"
        style={{ color: colors.textPrimary }}
      >
        {chartTitle}
      </p>
      <div className="flex flex-col xl:flex-row gap-8 items-start">
        <div style={{ flex: "0 0 auto", minWidth: 220 }}>
          <BudgetPieChart
            byCategory={Object.fromEntries(entries)}
            total={total}
            embedded
            centerSubLabel="total spend"
          />
        </div>
        <div className="flex-1 w-full min-w-0">
          <p
            className="text-sm font-semibold mb-3"
            style={{ color: colors.textPrimary }}
          >
            Top categories
          </p>
          <div className="space-y-3">
            {entries.map(([cat, val], i) => {
              const pct = total > 0 ? val / total : 0;
              const color = SLICE_COLORS[i % SLICE_COLORS.length];
              const emoji = CATEGORY_EMOJI[cat] ?? "💰";
              const rowInner = (
                <>
                  <div className="flex items-center gap-2 mb-1">
                    <span style={{ fontSize: 14 }}>{emoji}</span>
                    <div
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: "50%",
                        backgroundColor: color,
                        flexShrink: 0,
                      }}
                    />
                    <span
                      className="text-sm flex-1 truncate"
                      style={{ color: colors.textSecondary }}
                    >
                      {cat}
                    </span>
                    <span
                      className="text-sm font-semibold"
                      style={{ color: colors.textPrimary }}
                    >
                      {fmt(val)}
                    </span>
                    <span
                      className="text-xs"
                      style={{
                        color: colors.textTertiary,
                        minWidth: 44,
                        textAlign: "right",
                      }}
                    >
                      {(pct * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div
                    style={{
                      height: 6,
                      borderRadius: 99,
                      backgroundColor: colors.warmLinen,
                      overflow: "hidden",
                      marginLeft: 22,
                    }}
                  >
                    <div
                      style={{
                        width: `${pct * 100}%`,
                        height: "100%",
                        borderRadius: 99,
                        backgroundColor: color,
                      }}
                    />
                  </div>
                </>
              );

              if (!onCategorySelect) {
                return <div key={cat}>{rowInner}</div>;
              }

              return (
                <button
                  key={cat}
                  type="button"
                  aria-label={`View ${cat} expenses`}
                  onClick={() => onCategorySelect(cat)}
                  className="w-full rounded-md transition-colors"
                  style={{
                    cursor: "pointer",
                    border: "none",
                    background: "transparent",
                    padding: "6px 8px",
                    margin: "-6px -8px",
                    textAlign: "left",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = colors.warmLinen;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = "transparent";
                  }}
                >
                  {rowInner}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Budget vs. Actual ────────────────────────────────────────────────────────

export function BudgetVsActual({
  lineItems,
  expenses,
}: {
  lineItems: BudgetLineItem[];
  expenses: BudgetExpense[];
}) {
  const [filterMonth, setFilterMonth] = useState(() =>
    new Date().toISOString().slice(0, 7),
  );

  const monthExpenses = expenses.filter((e) =>
    e.expense_date.startsWith(filterMonth),
  );

  const actualByCategory = monthExpenses.reduce<Record<string, number>>(
    (acc, e) => {
      const cat = e.category ?? "Uncategorized";
      acc[cat] = (acc[cat] ?? 0) + Number(e.amount);
      return acc;
    },
    {},
  );

  const plannedByCategory = lineItems.reduce<Record<string, number>>(
    (acc, i) => {
      acc[i.category] = (acc[i.category] ?? 0) + Number(i.planned_amount);
      return acc;
    },
    {},
  );

  const rows = Object.entries(plannedByCategory)
    .sort(([, a], [, b]) => b - a)
    .map(([cat, planned]) => {
      const actual = actualByCategory[cat] ?? 0;
      const variance = planned - actual;
      const pct = planned > 0 ? actual / planned : 0;
      const over = actual > planned;
      return { cat, planned, actual, variance, pct, over };
    });

  const totalPlanned = rows.reduce((s, r) => s + r.planned, 0);
  const totalActual = rows.reduce((s, r) => s + r.actual, 0);
  const totalVariance = totalPlanned - totalActual;

  if (rows.length === 0) return null;

  return (
    <div style={{ ...cardStyle, padding: "24px" }}>
      <div className="flex items-center justify-between mb-4">
        <p
          className="text-sm font-semibold"
          style={{ color: colors.textPrimary }}
        >
          Budget vs. Actual
        </p>
        <MonthPicker value={filterMonth} onChange={setFilterMonth} />
      </div>

      <div style={{ overflowX: "auto" }}>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: "13px",
          }}
        >
          <thead>
            <tr style={{ borderBottom: `1px solid ${colors.border}` }}>
              {["Category", "Planned", "Actual", "Variance", "Usage"].map(
                (h) => (
                  <th
                    key={h}
                    className="text-left py-2 px-3"
                    style={{
                      color: colors.textSecondary,
                      fontWeight: 600,
                      fontSize: "11px",
                      textTransform: "uppercase",
                      letterSpacing: "0.05em",
                    }}
                  >
                    {h}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => {
              const displayOver = row.cat === "Savings" ? !row.over : row.over;
              return (
              <tr
                key={row.cat}
                style={{ borderBottom: `1px solid ${colors.border}` }}
              >
                <td className="py-3 px-3" style={{ color: colors.textPrimary }}>
                  {row.cat}
                </td>
                <td
                  className="py-3 px-3"
                  style={{ color: colors.textSecondary }}
                >
                  {fmt(row.planned)}
                </td>
                <td
                  className="py-3 px-3"
                  style={{ color: colors.textSecondary }}
                >
                  {fmt(row.actual)}
                </td>
                <td
                  className="py-3 px-3"
                  style={{
                    color: displayOver ? colors.error : colors.success,
                    fontWeight: 600,
                  }}
                >
                  {displayOver ? "-" : "+"}
                  {fmt(Math.abs(row.variance))}
                  {displayOver && " ⚠"}
                </td>
                <td className="py-3 px-3" style={{ minWidth: "140px" }}>
                  <div className="flex items-center gap-2">
                    <div
                      style={{
                        flex: 1,
                        height: "6px",
                        borderRadius: "99px",
                        backgroundColor: colors.warmLinen,
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          width: `${Math.min(row.pct, 1) * 100}%`,
                          height: "100%",
                          borderRadius: "99px",
                          backgroundColor: displayOver
                            ? colors.error
                            : SLICE_COLORS[i % SLICE_COLORS.length],
                          transition: "width 0.4s ease",
                        }}
                      />
                    </div>
                    <span
                      style={{
                        color: displayOver ? colors.error : colors.textSecondary,
                        fontSize: "12px",
                        minWidth: "38px",
                        textAlign: "right",
                      }}
                    >
                      {(row.pct * 100).toFixed(0)}%
                    </span>
                  </div>
                </td>
              </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr style={{ backgroundColor: colors.warmLinen }}>
              <td
                className="py-3 px-3 font-bold"
                style={{ color: colors.textPrimary }}
              >
                Total
              </td>
              <td
                className="py-3 px-3 font-bold"
                style={{ color: colors.textPrimary }}
              >
                {fmt(totalPlanned)}
              </td>
              <td
                className="py-3 px-3 font-bold"
                style={{ color: colors.textPrimary }}
              >
                {fmt(totalActual)}
              </td>
              <td
                className="py-3 px-3 font-bold"
                style={{
                  color: totalVariance < 0 ? colors.error : colors.success,
                }}
              >
                {totalVariance < 0 ? "-" : "+"}
                {fmt(Math.abs(totalVariance))}
              </td>
              <td className="py-3 px-3">
                <div className="flex items-center gap-2">
                  <div
                    style={{
                      flex: 1,
                      height: "6px",
                      borderRadius: "99px",
                      backgroundColor: colors.border,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.min(totalPlanned > 0 ? totalActual / totalPlanned : 0, 1) * 100}%`,
                        height: "100%",
                        borderRadius: "99px",
                        backgroundColor:
                          totalActual > totalPlanned
                            ? colors.error
                            : colors.mistyForest,
                      }}
                    />
                  </div>
                  <span
                    style={{
                      color: colors.textSecondary,
                      fontSize: "12px",
                      minWidth: "38px",
                      textAlign: "right",
                      fontWeight: 600,
                    }}
                  >
                    {totalPlanned > 0
                      ? ((totalActual / totalPlanned) * 100).toFixed(1)
                      : "0"}
                    %
                  </span>
                </div>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

// ─── Revenue Tab ──────────────────────────────────────────────────────────────

export const SOURCE_LABELS: Record<string, string> = {
  tuition: "Tuition",
  aftercare: "After Care",
  fun_friday: "Field Day Friday",
  summer: "Summer Program",
  registration_fee: "Registration Fee",
  supply_fee: "Supply Fee",
  late_fee: "Late Fee",
  donation: "Donation",
  fundraiser: "Fundraiser",
  grant: "Grant / Sponsorship",
  field_trip_fee: "Field Trip Fee",
  uniform_fee: "Uniform / Spirit Wear",
  extended_care: "Extended Care (Drop-in)",
  event: "Event / Workshop",
  other: "Other",
};

export const TUITION_RATES = {
  full_14: 1095,
  full_primary: 1195,
  aftercare_enrolled: 375,
  aftercare_non: 475,
  fun_friday: 200,
  summer_14_wk: 350,
  summer_primary_wk: 375,
};

// ─── Analysis Tab ─────────────────────────────────────────────────────────────

export function MixSummary({
  mixTotal,
  goal,
  label,
  budget,
  targetProfit,
  onReset,
  unit = "/mo",
}: {
  mixTotal: number;
  goal: number;
  label: string;
  budget: number;
  targetProfit: number;
  onReset: () => void;
  unit?: string;
}) {
  const mixProfit = mixTotal - budget;
  const diff = mixTotal - goal;
  const surplus = diff >= 0;
  const barPct = Math.min(mixTotal / (goal * 1.5), 1);
  const barColor = surplus
    ? "#5E7C68"
    : mixTotal / goal >= 0.5
      ? "#C07A4A"
      : "#C0524A";
  const profitColor =
    mixProfit >= targetProfit
      ? colors.success
      : mixProfit >= targetProfit * 0.85
        ? "#C07A4A"
        : colors.error;
  return (
    <div
      style={{
        marginTop: 16,
        padding: "16px",
        borderRadius: 10,
        backgroundColor: colors.softCloud,
        border: `1px solid ${colors.border}`,
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <span
          className="text-xs font-semibold uppercase tracking-wide"
          style={{ color: colors.textSecondary }}
        >
          {label} mix summary
        </span>
        <button
          onClick={onReset}
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            fontSize: 11,
            color: colors.textTertiary,
            textDecoration: "underline",
            padding: 0,
          }}
        >
          Reset to zero
        </button>
      </div>
      <div className="grid grid-cols-3 gap-4 mb-3">
        <div>
          <p className="text-xs mb-0.5" style={{ color: colors.textTertiary }}>
            Revenue
          </p>
          <p
            className="text-sm font-bold"
            style={{ color: colors.textPrimary }}
          >
            {fmt(mixTotal)}
            {unit}
          </p>
        </div>
        <div>
          <p className="text-xs mb-0.5" style={{ color: colors.textTertiary }}>
            Projected profit
          </p>
          <p className="text-sm font-bold" style={{ color: profitColor }}>
            {fmt(mixProfit)}
            {unit}
          </p>
        </div>
        <div>
          <p className="text-xs mb-0.5" style={{ color: colors.textTertiary }}>
            Your goal
          </p>
          <p
            className="text-sm font-bold"
            style={{ color: colors.textPrimary }}
          >
            {fmt(targetProfit)}
            {unit}
          </p>
        </div>
      </div>
      <div
        style={{
          height: 5,
          borderRadius: 99,
          backgroundColor: colors.warmLinen,
          overflow: "hidden",
        }}
      >
        <motion.div
          animate={{ width: `${barPct * 100}%` }}
          transition={{ duration: 0.3, ease: "easeOut" as const }}
          style={{
            height: "100%",
            borderRadius: 99,
            backgroundColor: barColor,
          }}
        />
      </div>
      <p
        className="text-xs mt-2 font-medium"
        style={{ color: surplus ? colors.success : colors.error }}
      >
        {surplus ? `+${fmt(diff)} above goal` : `${fmt(diff)} below goal`}
      </p>
    </div>
  );
}

export function RevenueGoalHeader({
  revenueGoal,
  mixTotal,
  budget,
  targetProfit,
  label = "School Year · 10 months · Mon–Thu",
  fullSeasonMonthlyCredit,
  unit = "/mo",
}: {
  revenueGoal: number;
  mixTotal: number;
  budget: number;
  targetProfit: number;
  label?: string;
  fullSeasonMonthlyCredit?: number;
  unit?: string;
}) {
  const netGoal = Math.max(0, revenueGoal - (fullSeasonMonthlyCredit ?? 0));
  const diff = mixTotal - netGoal;
  const surplus = diff >= 0;
  const barPct = netGoal === 0 ? 1 : Math.min(mixTotal / netGoal, 1);
  const barColor =
    barPct >= 1 ? "#5E7C68" : barPct >= 0.75 ? "#C07A4A" : "#C0524A";
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <p
            className="text-xs font-semibold uppercase tracking-wide mb-0.5"
            style={{ color: colors.textSecondary }}
          >
            {label}
          </p>
          <p className="text-xs" style={{ color: colors.textTertiary }}>
            Adjust enrollments below to track toward your revenue target.
          </p>
        </div>
        <div style={{ textAlign: "right" }}>
          <p className="text-xs mb-0.5" style={{ color: colors.textTertiary }}>
            Revenue needed
          </p>
          <p
            className="text-xl font-bold"
            style={{ color: colors.mistyForest }}
          >
            {fmt(netGoal)}
            {unit}
          </p>
          <p className="text-xs mt-0.5" style={{ color: colors.textTertiary }}>
            {fullSeasonMonthlyCredit
              ? `${fmt(budget)} budget + ${fmt(targetProfit)} profit − ${fmt(fullSeasonMonthlyCredit)} full season`
              : `${fmt(budget)} budget + ${fmt(targetProfit)} profit`}
          </p>
        </div>
      </div>
      <div
        style={{
          position: "relative",
          height: 8,
          borderRadius: 99,
          backgroundColor: colors.warmLinen,
        }}
      >
        <motion.div
          animate={{ width: `${barPct * 100}%` }}
          transition={{ duration: 0.3, ease: "easeOut" as const }}
          style={{
            height: "100%",
            borderRadius: 99,
            backgroundColor: barColor,
            maxWidth: "100%",
          }}
        />
        {/* Goal line at 100% */}
        <div
          style={{
            position: "absolute",
            right: 0,
            top: -4,
            bottom: -4,
            width: 2,
            borderRadius: 1,
            backgroundColor: colors.mistyForest,
          }}
        />
      </div>
      <div className="flex justify-between items-baseline mt-1.5">
        <span className="text-xs" style={{ color: colors.textTertiary }}>
          Current mix:{" "}
          <strong style={{ color: colors.textPrimary }}>
            {fmt(mixTotal)}
            {unit}
          </strong>
        </span>
        <span
          className="text-xs font-semibold"
          style={{ color: surplus ? colors.success : colors.error }}
        >
          {surplus
            ? `+${fmt(diff)} above goal`
            : `${fmt(Math.abs(diff))} to go`}
        </span>
      </div>
    </div>
  );
}

export function SupplementalStepper({
  label,
  rateLabel,
  rate,
  count,
  onChange,
  maxCount = 20,
}: {
  label: string;
  rateLabel: string;
  rate: number;
  count: number;
  onChange: (n: number) => void;
  maxCount?: number;
}) {
  const contribution = count * rate;
  const stepBtn: React.CSSProperties = {
    width: 30,
    height: 30,
    borderRadius: 6,
    border: `1px solid ${colors.border}`,
    backgroundColor: "white",
    cursor: "pointer",
    fontSize: 16,
    fontWeight: 600,
    color: colors.textPrimary,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <span
          className="text-sm font-medium"
          style={{ color: colors.textSecondary }}
        >
          {label}
        </span>
        <span className="ml-2 text-xs" style={{ color: colors.textTertiary }}>
          {rateLabel}
        </span>
      </div>
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <button
            style={stepBtn}
            onClick={() => onChange(Math.max(0, count - 1))}
          >
            −
          </button>
          <span
            style={{
              minWidth: 28,
              textAlign: "center",
              fontSize: 15,
              fontWeight: 700,
              color: colors.textPrimary,
            }}
          >
            {count}
          </span>
          <button
            style={stepBtn}
            onClick={() => onChange(Math.min(maxCount, count + 1))}
          >
            +
          </button>
        </div>
        <span
          className="text-sm font-semibold whitespace-nowrap"
          style={{
            color: count > 0 ? colors.mistyForest : colors.textTertiary,
            minWidth: 100,
          }}
        >
          {count > 0 ? `+${fmt(contribution)}/mo` : "not enrolled"}
        </span>
      </div>
    </div>
  );
}

export function CoreSliderRow({
  label,
  rateLabel,
  contributionLabel,
  neededAlone,
  targetCount,
  onChange,
}: {
  label: string;
  rateLabel: string;
  contributionLabel: string;
  neededAlone: number;
  targetCount: number;
  onChange: (n: number) => void;
}) {
  const barPct = neededAlone > 0 ? Math.min(targetCount / neededAlone, 1) : 0;
  const barColor =
    barPct >= 1 ? "#5E7C68" : barPct >= 0.5 ? "#C07A4A" : "#C0524A";
  const covered = targetCount >= neededAlone;
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-1 mb-1.5">
        <span
          className="font-medium"
          style={{ fontSize: 14, color: colors.textPrimary }}
        >
          {label}
          <span
            className="ml-2 font-normal"
            style={{ fontSize: 11, color: colors.textTertiary }}
          >
            {rateLabel}
          </span>
        </span>
        <span className="text-xs" style={{ color: colors.textTertiary }}>
          To cover budget alone: {neededAlone}
        </span>
      </div>
      <div className="flex items-center gap-3 mb-1.5">
        <input
          type="range"
          min={0}
          max={neededAlone + 10}
          step={1}
          value={targetCount}
          onChange={(e) => onChange(Number(e.target.value))}
          style={{ flex: 1, accentColor: colors.mistyForest }}
        />
        <div style={{ textAlign: "right" }}>
          <div
            className="text-xs font-semibold whitespace-nowrap"
            style={{ color: colors.textPrimary }}
          >
            {targetCount} students
          </div>
          <div
            className="text-xs font-medium whitespace-nowrap"
            style={{ color: colors.textSecondary }}
          >
            {contributionLabel}
          </div>
        </div>
      </div>
      <div
        style={{
          height: 6,
          borderRadius: 99,
          backgroundColor: colors.warmLinen,
          overflow: "hidden",
        }}
      >
        <motion.div
          animate={{ width: `${barPct * 100}%` }}
          transition={{ duration: 0.3, ease: "easeOut" as const }}
          style={{
            height: "100%",
            borderRadius: 99,
            backgroundColor: barColor,
          }}
        />
      </div>
      {covered && (
        <p className="text-xs mt-1" style={{ color: colors.success }}>
          ✓ Budget covered by this program alone
        </p>
      )}
    </div>
  );
}

export const FULL_SUMMER_14 = 3780;
export const FULL_SUMMER_PRIMARY = 4050;

export const SCHOOL_YEAR_RATES = [
  {
    key: "full_14",
    label: "Full Enrollment (2nd–4th)",
    rate: TUITION_RATES.full_14,
  },
  {
    key: "full_primary",
    label: "Full Enrollment (Primary, Pre-K–1st Grade)",
    rate: TUITION_RATES.full_primary,
  },
  {
    key: "aftercare_enrolled",
    label: "After Care – enrolled student",
    rate: TUITION_RATES.aftercare_enrolled,
  },
  {
    key: "fun_friday",
    label: "Field Day Friday (pkg of 4)",
    rate: TUITION_RATES.fun_friday,
  },
];

export const SUMMER_WEEKLY_RATES = [
  {
    key: "summer_14_wk",
    label: "Weekly (1st–4th)",
    rate: TUITION_RATES.summer_14_wk,
  },
  {
    key: "summer_primary_wk",
    label: "Weekly Primary",
    rate: TUITION_RATES.summer_primary_wk,
  },
];

export const SUMMER_SEASON_RATES = [
  {
    key: "full_season_14",
    label: "Full Season (1st–4th)",
    totalPrice: FULL_SUMMER_14,
  },
  {
    key: "full_season_primary",
    label: "Full Season Primary",
    totalPrice: FULL_SUMMER_PRIMARY,
  },
];

// ─── Write results ──────────────────────────────────────────────────────────

/** Supabase `{ error }` → the `{ error: string }` shape `useNotify` reads. */
export function dbResult(res: { error: { message: string } | null } | null | undefined): { error: string | null } {
  return { error: res?.error?.message ?? null };
}
