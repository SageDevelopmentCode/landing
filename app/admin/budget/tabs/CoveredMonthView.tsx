"use client";

import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { DataTable, type DataColumn } from "../../_garden/table";
import { StatusPill } from "../../_garden/status";
import { EmptyState } from "@/app/parent/_garden/states";
import { formatPaymentType } from "../../components/TransactionDetailSidebar";
import { revenueByCoveredMonth, type CoveredMonth, type CoveredPart } from "@/app/lib/budget/covered-months";
import { austinDate, austinMonth, longMonth, shortDate, shortMonth } from "@/app/lib/budget/money-v2/period";
import type { StripeTransaction } from "../parts";
import { TimeChart, type Series } from "../v2/charts/TimeChart";
import { IN_COLOR, usd, usdExact } from "../v2/theme";

const SERIES: Series[] = [
  { id: "paidIn", label: "Paid that month", color: "#b8b3a7" },
  { id: "covers", label: "Pays for that month", color: IN_COLOR },
];

const sumCents = (months: CoveredMonth[], key: "covers" | "monthUnknown") => months.reduce((s, m) => s + m[key], 0);

/** Revenue under the month it pays for, so tuition paid early doesn't look like a dip. */
export function CoveredMonthView({
  transactions,
  parents,
  studentName,
  payerOf,
  onOpen,
  activeId,
}: {
  transactions: StripeTransaction[];
  parents: { id: string; email: string }[];
  studentName: (id: string) => string | null;
  payerOf: (tx: StripeTransaction) => string;
  onOpen: (tx: StripeTransaction) => void;
  activeId: string | null;
}) {
  const [openMonths, setOpenMonths] = useState<Set<string>>(new Set());
  const months = useMemo(
    () => revenueByCoveredMonth(transactions, new Map(parents.map((p) => [p.email.toLowerCase(), p.id]))),
    [transactions, parents],
  );
  const byId = useMemo(() => new Map(transactions.map((t) => [t.id, t])), [transactions]);

  if (months.length === 0) return <EmptyState emoji="💳" title="No transactions yet." />;

  const currentMonth = austinMonth(new Date());
  const unknown = sumCents(months, "monthUnknown");

  const toggle = (month: string) =>
    setOpenMonths((prev) => {
      const next = new Set(prev);
      if (!next.delete(month)) next.add(month);
      return next;
    });

  const txOf = (part: CoveredPart) => byId.get(part.paymentId)!;
  const paidOn = (part: CoveredPart) => shortDate(austinDate(txOf(part).created_at));
  const studentsOf = (part: CoveredPart) => part.studentIds.map(studentName).filter(Boolean).join(", ") || "—";
  const timing = (part: CoveredPart) =>
    part.monthUnknown ? (
      <StatusPill tint="butter" size="xs" className="whitespace-nowrap">No month</StatusPill>
    ) : part.paidMonth !== part.month ? (
      <StatusPill tint="sky" size="xs" className="whitespace-nowrap">{part.paidMonth < part.month ? "Paid early" : "Paid late"}</StatusPill>
    ) : null;
  const typePill = (part: CoveredPart) => (
    <StatusPill tint="mint" size="xs" className="whitespace-nowrap">{formatPaymentType(txOf(part).payment_type)}</StatusPill>
  );
  const amount = (part: CoveredPart) => (
    <span className="font-extrabold tabular-nums text-[var(--sf-sage-deep)]">{usdExact(part.cents)}</span>
  );

  const columns: DataColumn<CoveredPart>[] = [
    { key: "paid", label: "Paid on", width: "11%", render: (p) => <span className="whitespace-nowrap text-[var(--sf-soft)]">{paidOn(p)}</span> },
    { key: "type", label: "Type", width: "18%", render: typePill },
    { key: "student", label: "Student", render: (p) => <span className="block truncate font-bold">{studentsOf(p)}</span> },
    { key: "payer", label: "Payer", width: "22%", render: (p) => <span className="block truncate text-[var(--sf-soft)]">{payerOf(txOf(p))}</span> },
    { key: "timing", label: "Timing", width: "16%", render: timing },
    { key: "amount", label: "Amount", width: "13%", render: amount },
  ];

  const summaryOf = (m: CoveredMonth) =>
    [
      m.month > currentMonth ? "paid ahead so far" : `${usd(m.paidIn)} came in that month`,
      m.month <= currentMonth && m.paidEarly > 0 ? `${usd(m.paidEarly)} was paid early` : null,
      m.paidLate > 0 ? `${usd(m.paidLate)} was paid late` : null,
    ]
      .filter(Boolean)
      .join(" · ");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 rounded-[28px] bg-white p-5 shadow-[0_20px_50px_-30px_rgba(43,42,38,0.5)] ring-1 ring-[var(--sf-ink)]/[0.06] sm:p-6">
        <div>
          <h2 className="sf-display text-[1.45rem] leading-tight">Revenue by month covered</h2>
          <p className="text-sm font-semibold text-[var(--sf-soft)]">
            December tuition paid in November counts in December. Payments for several months are split evenly.
          </p>
        </div>
        <TimeChart
          label="Revenue by month paid and month covered"
          mode="grouped"
          series={SERIES}
          points={months.map((m) => ({
            key: m.month,
            label: shortMonth(m.month),
            title: longMonth(m.month),
            values: { paidIn: m.paidIn, covers: m.covers },
            note: m.month > currentMonth ? "Paid ahead so far" : m.month === currentMonth ? "Month in progress" : undefined,
          }))}
        />
        {unknown > 0 ? (
          <p className="rounded-2xl bg-[var(--sf-butter)]/60 px-4 py-3 text-sm font-semibold">
            <strong className="font-extrabold">{usd(unknown)} has no month on record.</strong> These tuition-code and one-time payments
            count in the month they were paid. For new ones, add a $0 manual tuition payment for the month covered within a week, and the
            money will count there.
          </p>
        ) : null}
      </div>

      {[...months].reverse().map((m) => {
        const isOpen = openMonths.has(m.month);
        return (
          <section key={m.month} className="flex flex-col gap-2" aria-label={longMonth(m.month)}>
            <button
              type="button"
              onClick={() => toggle(m.month)}
              aria-expanded={isOpen}
              className="flex min-h-12 w-full items-center justify-between gap-3 rounded-[18px] bg-white px-4 py-2.5 text-left shadow-[0_3px_0_0_rgba(43,42,38,0.06)] ring-1 ring-[var(--sf-ink)]/[0.06] transition hover:bg-[var(--sf-cream)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer"
            >
              <span className="flex min-w-0 items-center gap-2">
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[var(--sf-soft)] transition-transform ${isOpen ? "" : "-rotate-90"}`}
                  aria-hidden="true"
                />
                <span className="flex min-w-0 flex-col sm:flex-row sm:items-baseline sm:gap-2">
                  <span className="text-sm font-extrabold">{longMonth(m.month)}</span>
                  <span className="text-xs font-semibold text-[var(--sf-soft)]">{summaryOf(m)}</span>
                </span>
              </span>
              <span className="shrink-0 text-sm font-extrabold tabular-nums text-[var(--sf-sage-deep)]">{usdExact(m.covers)}</span>
            </button>
            {isOpen ? (
              <DataTable
                caption={`Revenue covering ${longMonth(m.month)}`}
                columns={columns}
                rows={m.parts}
                rowKey={(p) => p.key}
                rowLabel={(p) => `Open ${formatPaymentType(txOf(p).payment_type)} · ${payerOf(txOf(p))}`}
                onRowClick={(p) => onOpen(txOf(p))}
                activeKey={m.parts.find((p) => p.paymentId === activeId)?.key ?? null}
                renderCard={(p) => (
                  <span className="flex min-w-0 flex-col gap-1.5">
                    <span className="flex min-w-0 items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block truncate text-[15px] font-extrabold">{payerOf(txOf(p))}</span>
                        <span className="block truncate text-sm font-semibold text-[var(--sf-soft)]">{studentsOf(p)}</span>
                      </span>
                      <span className="shrink-0">{amount(p)}</span>
                    </span>
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold text-[var(--sf-soft)]">
                      {typePill(p)}
                      {timing(p)}
                      <span>Paid {paidOn(p)}</span>
                    </span>
                  </span>
                )}
              />
            ) : null}
          </section>
        );
      })}

      <div className="flex items-center justify-between gap-3 rounded-[22px] bg-[var(--sf-mint)]/60 px-5 py-4 text-[var(--sf-sage-deep)]">
        <span className="text-sm font-extrabold text-[var(--sf-ink)]">Total</span>
        <span className="sf-display text-xl tabular-nums">{usdExact(sumCents(months, "covers"))}</span>
      </div>
    </div>
  );
}
