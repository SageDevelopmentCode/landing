"use client";

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { gardenColors as colors } from "../../_garden/tokens";
import { DataTable, type DataColumn } from "../../_garden/table";
import { StatusPill } from "../../_garden/status";
import { Segmented } from "@/app/parent/_garden/tabs";
import { EmptyState } from "@/app/parent/_garden/states";
import { btnGhostSm, btnInkSm } from "@/app/parent/_garden/ui";
import { ChevronDown } from "lucide-react";
import { TransactionDetailSidebar, formatPaymentType, formatCents } from "../../components/TransactionDetailSidebar";
import { fetchBudgetStudents } from "@/app/actions/fetchBudgetStudents";
import { fetchBudgetParents } from "@/app/actions/fetchBudgetParents";
import { austinMonth } from "@/app/lib/budget/money-v2/period";
import {
  CIRC,
  RADIUS,
  SLICE_COLORS,
  SOURCE_LABELS,
  StripeTransaction,
  TUITION_RATES,
  cardStyle,
  filterRevenueTransactions,
  fmt,
} from "../parts";
import { CoveredMonthView } from "./CoveredMonthView";


export function RevenueTab({
  transactions,
  onRefresh,
}: {
  transactions: StripeTransaction[];
  onRefresh: () => void;
}) {
  const [selectedTransaction, setSelectedTransaction] =
    useState<StripeTransaction | null>(null);
  const [hideExcluded, setHideExcluded] = useState(true);
  const [students, setStudents] = useState<
    { id: string; child_legal_name: string | null }[]
  >([]);
  const [parents, setParents] = useState<
    {
      id: string;
      full_name: string | null;
      email: string;
      g1_cell_phone: string | null;
    }[]
  >([]);
  const [enrollment, setEnrollment] = useState({
    full_14: 0,
    full_primary: 0,
    aftercare: 0,
    fun_friday: 0,
    summer: 0,
  });
  const [view, setView] = useState<"monthly" | "covered" | "type">("monthly");
  const [collapsedMonths, setCollapsedMonths] = useState<Set<string>>(
    new Set(),
  );

  useEffect(() => {
    async function fetchLists() {
      const [studentsData, parentsData] = await Promise.all([
        fetchBudgetStudents(),
        fetchBudgetParents(),
      ]);
      setStudents(studentsData);
      setParents(parentsData);
    }
    fetchLists();
  }, []);

  const totalActual = filterRevenueTransactions(transactions).reduce((s, tx) => {
      const net = tx.cover_fees
        ? (tx.intended_amount_cents ?? tx.amount_cents)
        : tx.amount_cents;
      return s + net / 100;
    }, 0);

  const projectedRevenue =
    enrollment.full_14 * TUITION_RATES.full_14 +
    enrollment.full_primary * TUITION_RATES.full_primary +
    enrollment.aftercare * TUITION_RATES.aftercare_enrolled +
    enrollment.fun_friday * TUITION_RATES.fun_friday +
    enrollment.summer * TUITION_RATES.summer_14_wk;

  function txNet(tx: StripeTransaction) {
    return (
      (tx.cover_fees
        ? (tx.intended_amount_cents ?? tx.amount_cents)
        : tx.amount_cents) / 100
    );
  }

  const visibleTx = filterRevenueTransactions(transactions);

  const byMonth = visibleTx.reduce<Record<string, StripeTransaction[]>>(
    (acc, tx) => {
      const key = austinMonth(tx.created_at);
      (acc[key] ??= []).push(tx);
      return acc;
    },
    {},
  );
  const revenueMonths = Object.keys(byMonth).sort().reverse();

  function toggleMonth(key: string) {
    setCollapsedMonths((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  }

  function formatMonthLabel(key: string) {
    const [year, month] = key.split("-");
    const date = new Date(Number(year), Number(month) - 1, 1);
    return date.toLocaleString("default", { month: "long", year: "numeric" });
  }

  const byType = visibleTx.reduce<Record<string, number>>((acc, tx) => {
    const t = tx.payment_type ?? "other";
    acc[t] = (acc[t] ?? 0) + txNet(tx);
    return acc;
  }, {});

  const dateOf = (tx: StripeTransaction) =>
    new Date(tx.created_at).toLocaleDateString("en-US", {
      timeZone: "America/Chicago",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  const studentsOf = (tx: StripeTransaction) => {
    const primaryName = tx.student_id
      ? (students.find((s) => s.id === tx.student_id)?.child_legal_name ?? tx.student_id)
      : "—";
    const meta = (tx.metadata ?? {}) as Record<string, string>;
    const sibIds = meta.sibling_student_ids?.split(",").filter(Boolean) ?? [];
    if (sibIds.length === 0) return primaryName;
    const sibNames = sibIds
      .map((id) => students.find((s) => s.id === id)?.child_legal_name)
      .filter(Boolean);
    return sibNames.length > 0 ? [primaryName, ...sibNames].join(", ") : primaryName;
  };
  const payerOf = (tx: StripeTransaction) => {
    const effectiveParentId = tx.parent_id ?? (tx.metadata?.parent_id as string | null) ?? null;
    return (
      tx.payer_name ||
      tx.payer_email ||
      (effectiveParentId ? (parents.find((p) => p.id === effectiveParentId)?.email ?? "—") : "—")
    );
  };
  const netCell = (tx: StripeTransaction) => (
    <span
      className={`inline-flex items-center gap-2 font-extrabold tabular-nums ${tx.exclude_from_revenue ? "text-[var(--sf-soft)]" : "text-[var(--sf-sage-deep)]"}`}
    >
      {formatCents(tx.cover_fees ? tx.intended_amount_cents : tx.amount_cents, tx.currency)}
      {tx.exclude_from_revenue && (
        <StatusPill tint="butter" size="xs">
          Excluded
        </StatusPill>
      )}
    </span>
  );
  const revenueColumns: DataColumn<StripeTransaction>[] = [
    { key: "date", label: "Date", width: "13%", render: (tx) => <span className="whitespace-nowrap text-[var(--sf-soft)]">{dateOf(tx)}</span> },
    {
      key: "type",
      label: "Type",
      width: "17%",
      render: (tx) => (
        <StatusPill tint="mint" size="xs" className="whitespace-nowrap">
          {formatPaymentType(tx.payment_type)}
        </StatusPill>
      ),
    },
    { key: "student", label: "Student", render: (tx) => <span className="block truncate font-bold">{studentsOf(tx)}</span> },
    { key: "application", label: "Application", width: "10%", render: (tx) => <span className="text-[var(--sf-soft)]">{tx.application_id ? "✓" : "—"}</span> },
    { key: "payer", label: "Payer", width: "22%", render: (tx) => <span className="block truncate text-[var(--sf-soft)]">{payerOf(tx)}</span> },
    { key: "net", label: "Net Amount", width: "16%", render: (tx) => netCell(tx) },
  ];

  return (
    <div className="space-y-6">
      {/* Header: title + controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p
          className="text-sm font-extrabold"
          style={{ color: colors.textPrimary }}
        >
          Revenue (Stripe Transactions)
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {/* View toggle */}
          <Segmented
            label="Revenue view"
            options={[
              { value: "monthly", label: "Month paid" },
              { value: "covered", label: "Month covered" },
              { value: "type", label: "By Type" },
            ]}
            value={view}
            onChange={(v) => setView(v)}
          />
          {/* Show/Hide Excluded (monthly view only) */}
          {view === "monthly" && (
            <button
              type="button"
              onClick={() => setHideExcluded(!hideExcluded)}
              className={hideExcluded ? btnInkSm : btnGhostSm}
            >
              {hideExcluded ? "Show Excluded" : "Hide Excluded"}
            </button>
          )}
        </div>
      </div>

      {/* Monthly view */}
      {view === "monthly" &&
        (() => {
          const displayTx = filterRevenueTransactions(transactions, {
            hideExcluded,
          });
          const displayByMonth = displayTx.reduce<
            Record<string, StripeTransaction[]>
          >((acc, tx) => {
            const key = austinMonth(tx.created_at);
            (acc[key] ??= []).push(tx);
            return acc;
          }, {});
          const displayMonths = Object.keys(displayByMonth).sort().reverse();
          return (
            <div className="flex flex-col gap-4">
              {displayMonths.length === 0 ? (
                <EmptyState
                  emoji="💳"
                  title={hideExcluded ? "All transactions are excluded." : "No transactions yet."}
                />
              ) : (
                displayMonths.map((monthKey) => {
                  const monthTxs = displayByMonth[monthKey];
                  const monthTotal = monthTxs.reduce((s, tx) => s + txNet(tx), 0);
                  const isCollapsed = collapsedMonths.has(monthKey);
                  return (
                    <section key={monthKey} className="flex flex-col gap-2" aria-label={formatMonthLabel(monthKey)}>
                      {/* Month header row */}
                      <button
                        type="button"
                        onClick={() => toggleMonth(monthKey)}
                        aria-expanded={!isCollapsed}
                        className="flex min-h-12 w-full items-center justify-between gap-3 rounded-[18px] bg-white px-4 text-left shadow-[0_3px_0_0_rgba(43,42,38,0.06)] ring-1 ring-[var(--sf-ink)]/[0.06] transition hover:bg-[var(--sf-cream)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 text-[var(--sf-soft)] transition-transform ${isCollapsed ? "-rotate-90" : ""}`}
                            aria-hidden="true"
                          />
                          <span className="truncate text-sm font-extrabold">{formatMonthLabel(monthKey)}</span>
                          <span className="shrink-0 text-xs font-semibold text-[var(--sf-soft)]">
                            ({monthTxs.length} transaction
                            {monthTxs.length !== 1 ? "s" : ""})
                          </span>
                        </span>
                        <span className="shrink-0 text-sm font-extrabold tabular-nums text-[var(--sf-sage-deep)]">{fmt(monthTotal)}</span>
                      </button>
                      {/* Transaction rows */}
                      {!isCollapsed && (
                        <DataTable
                          caption={`Revenue · ${formatMonthLabel(monthKey)}`}
                          columns={revenueColumns}
                          rows={monthTxs}
                          rowKey={(tx) => tx.id}
                          rowLabel={(tx) => `Open ${formatPaymentType(tx.payment_type)} · ${payerOf(tx)}`}
                          onRowClick={(tx) => setSelectedTransaction(tx)}
                          activeKey={selectedTransaction?.id ?? null}
                          rowTone={(tx) => (tx.exclude_from_revenue ? "opacity-50" : undefined)}
                          renderCard={(tx) => (
                            <span className="flex min-w-0 flex-col gap-1.5">
                              <span className="flex min-w-0 items-start justify-between gap-3">
                                <span className="min-w-0">
                                  <span className="block truncate text-[15px] font-extrabold">{payerOf(tx)}</span>
                                  <span className="block truncate text-sm font-semibold text-[var(--sf-soft)]">{studentsOf(tx)}</span>
                                </span>
                                <span className="shrink-0">{netCell(tx)}</span>
                              </span>
                              <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold text-[var(--sf-soft)]">
                                <StatusPill tint="mint" size="xs">{formatPaymentType(tx.payment_type)}</StatusPill>
                                <span>{dateOf(tx)}</span>
                                {tx.application_id ? <span>Application ✓</span> : null}
                              </span>
                            </span>
                          )}
                        />
                      )}
                    </section>
                  );
                })
              )}
              {/* Total row */}
              <div className="flex items-center justify-between gap-3 rounded-[22px] bg-[var(--sf-mint)]/60 px-5 py-4 text-[var(--sf-sage-deep)]">
                <span className="text-sm font-extrabold text-[var(--sf-ink)]">Total</span>
                <span className="sf-display text-xl tabular-nums">{fmt(totalActual)}</span>
              </div>
            </div>
          );
        })()}

      {/* Month covered view */}
      {view === "covered" && (
        <CoveredMonthView
          transactions={transactions}
          parents={parents}
          studentName={(id) => students.find((s) => s.id === id)?.child_legal_name ?? null}
          payerOf={payerOf}
          onOpen={setSelectedTransaction}
          activeId={selectedTransaction?.id ?? null}
        />
      )}

      {/* By Type view */}
      {view === "type" && (
        <div style={{ ...cardStyle, padding: "24px" }}>
          <p
            className="text-sm font-semibold mb-4"
            style={{ color: colors.textPrimary }}
          >
            Revenue by Type
          </p>
          {visibleTx.length === 0 ? (
            <p
              className="text-sm text-center py-8"
              style={{ color: colors.textTertiary }}
            >
              No transactions yet.
            </p>
          ) : (
            <div className="flex flex-col md:flex-row gap-8 items-start">
              {/* Donut SVG */}
              <div style={{ flexShrink: 0 }}>
                <svg width={220} height={220}>
                  {(() => {
                    const cx = 110,
                      cy = 110;
                    const typeEntries = Object.entries(byType).sort(
                      ([, a], [, b]) => b - a,
                    );
                    let cumulative = 0;
                    const slices = typeEntries.map(([t, val], i) => {
                      const pct = totalActual > 0 ? val / totalActual : 0;
                      const dashLen = pct * CIRC;
                      const offset = CIRC - cumulative - CIRC / 4;
                      cumulative += dashLen;
                      return {
                        t,
                        val,
                        pct,
                        dashLen,
                        offset,
                        color: SLICE_COLORS[i % SLICE_COLORS.length],
                      };
                    });
                    return (
                      <>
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
                            key={slice.t}
                            cx={cx}
                            cy={cy}
                            r={RADIUS}
                            fill="none"
                            stroke={slice.color}
                            strokeWidth={30}
                            strokeDasharray={`${slice.dashLen} ${CIRC}`}
                            strokeDashoffset={slice.offset}
                            initial={{ strokeDasharray: `0 ${CIRC}` }}
                            animate={{
                              strokeDasharray: `${slice.dashLen} ${CIRC}`,
                            }}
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
                          {fmt(totalActual)}
                        </text>
                        <text
                          x={cx}
                          y={cy + 12}
                          textAnchor="middle"
                          fontSize="10"
                          fill={colors.textSecondary}
                        >
                          total revenue
                        </text>
                      </>
                    );
                  })()}
                </svg>
              </div>

              {/* Type list */}
              <div className="flex-1 space-y-3" style={{ minWidth: 0 }}>
                {Object.entries(byType)
                  .sort(([, a], [, b]) => b - a)
                  .map(([t, val], i) => {
                    const pct = totalActual > 0 ? val / totalActual : 0;
                    const color = SLICE_COLORS[i % SLICE_COLORS.length];
                    return (
                      <div key={t} className="space-y-1">
                        <div className="flex items-center gap-3">
                          <div
                            style={{
                              width: 10,
                              height: 10,
                              borderRadius: "50%",
                              backgroundColor: color,
                              flexShrink: 0,
                            }}
                          />
                          <span
                            className="text-sm flex-1"
                            style={{ color: colors.textSecondary }}
                          >
                            {SOURCE_LABELS[t] ?? formatPaymentType(t)}
                          </span>
                          <span
                            className="text-sm font-medium"
                            style={{ color: colors.textPrimary }}
                          >
                            {fmt(val)}
                          </span>
                          <span
                            className="text-xs"
                            style={{
                              color: colors.textTertiary,
                              minWidth: 40,
                              textAlign: "right",
                            }}
                          >
                            {(pct * 100).toFixed(1)}%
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
                            animate={{ width: `${pct * 100}%` }}
                            transition={{
                              duration: 0.5,
                              ease: "easeOut" as const,
                            }}
                            style={{
                              height: "100%",
                              borderRadius: 99,
                              backgroundColor: color,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Enrollment Revenue Projections — commented out for now */}
      {/*
      <div style={{ ...cardStyle, padding: "24px" }}>
        <p
          className="text-sm font-semibold mb-4"
          style={{ color: colors.textPrimary }}
        >
          Enrollment Revenue Projections
        </p>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
          {[
            { key: "full_14", label: "Full Enrollment (1st–4th)", rate: TUITION_RATES.full_14 },
            { key: "full_primary", label: "Full Enrollment (Primary)", rate: TUITION_RATES.full_primary },
            { key: "aftercare", label: "After Care (enrolled rate)", rate: TUITION_RATES.aftercare_enrolled },
            { key: "fun_friday", label: "Field Day Friday", rate: TUITION_RATES.fun_friday },
            { key: "summer", label: "Summer (per week)", rate: TUITION_RATES.summer_14_wk },
          ].map(({ key, label, rate }) => (
            <div key={key}>
              <label className="text-xs mb-1 block" style={{ color: colors.textSecondary }}>
                {label} <span style={{ color: colors.textTertiary }}>({fmt(rate)}/mo)</span>
              </label>
              <input
                style={{ ...inputStyle, width: "80px" }}
                type="number"
                min="0"
                value={(enrollment as Record<string, number>)[key]}
                onChange={(e) => setEnrollment((p) => ({ ...p, [key]: parseInt(e.target.value) || 0 }))}
              />
              <span className="ml-2 text-xs" style={{ color: colors.success }}>
                = {fmt((enrollment as Record<string, number>)[key] * rate)}
              </span>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between p-4 rounded-xl" style={{ backgroundColor: colors.pastelSage }}>
          <div>
            <p className="text-xs font-medium" style={{ color: colors.mistyForest }}>Projected Monthly Revenue</p>
            <p className="text-2xl font-bold" style={{ color: colors.mistyForest }}>{fmt(projectedRevenue)}</p>
          </div>
          <div className="text-right">
            <p className="text-xs font-medium" style={{ color: colors.mistyForest }}>Actual Revenue</p>
            <p className="text-2xl font-bold" style={{ color: colors.mistyForest }}>{fmt(totalActual)}</p>
          </div>
          <div className="text-right">
            <p className="text-xs font-medium" style={{ color: colors.mistyForest }}>Difference</p>
            <p className="text-2xl font-bold" style={{ color: totalActual >= projectedRevenue ? colors.success : colors.error }}>
              {fmt(totalActual - projectedRevenue)}
            </p>
          </div>
        </div>
      </div>
      */}

      <TransactionDetailSidebar
        transaction={selectedTransaction}
        onClose={() => setSelectedTransaction(null)}
        onDeleted={() => {
          setSelectedTransaction(null);
          onRefresh();
        }}
        onExclusionToggled={() => onRefresh()}
      />
    </div>
  );
}
