"use client";

import type { ReactNode } from "react";
import type { Entry, MonthRow, Summary } from "@/app/lib/budget/money-v2/analyze";
import { longMonth, shortMonth } from "@/app/lib/budget/money-v2/period";
import type { TimePoint } from "./charts/TimeChart";
import type { Drill } from "./MoneySheet";
import { usd } from "./theme";

/** Everything a view needs about the chosen period. */
export type ViewProps = {
  months: string[];
  label: string;
  /** Transactions in the chosen months. */
  period: Entry[];
  all: Entry[];
  summary: Summary;
  /** The comparison period, or null when it's off or the books don't go back that far. */
  previous: { label: string; entries: Entry[]; summary: Summary; costsReady: boolean } | null;
  rows: MonthRow[];
  /** Chosen months with no expenses in them yet. */
  missing: string[];
  today: string;
  currentMonth: string;
  open: (drill: Drill) => void;
  onPickMonth: (month: string) => void;
};

/** "▲ $1,200 vs Oct 2026": the arrow gives direction, the colour whether it helps. */
export function Delta({ now, before, better, versus }: { now: number; before: number; better: "up" | "down"; versus: string }) {
  const diff = now - before;
  if (Math.abs(diff) < 50) return <span className="text-xs font-bold text-[var(--sf-soft)]">Same as {versus}</span>;
  const good = diff > 0 === (better === "up");
  return (
    <span className={`text-xs font-bold ${good ? "text-[var(--sf-sage-deep)]" : "text-[#b4493e]"}`}>
      <span aria-hidden="true">{diff > 0 ? "▲" : "▼"} </span>
      <span className="sr-only">{diff > 0 ? "Up " : "Down "}</span>
      {usd(Math.abs(diff))} <span className="text-[var(--sf-soft)]">vs {versus}</span>
    </span>
  );
}

/** A headline number. With `onSelect`, tapping it opens the transactions behind it. */
export function Tile({
  label,
  value,
  children,
  onSelect,
  dark = false,
}: {
  label: string;
  value: ReactNode;
  children?: ReactNode;
  onSelect?: () => void;
  dark?: boolean;
}) {
  const cls = `flex min-h-[112px] w-full min-w-0 flex-col items-start gap-1 rounded-[22px] p-4 text-left ${
    dark ? "bg-[var(--sf-ink)] text-white [&_*]:!text-white" : "bg-white shadow-[0_3px_0_0_rgba(43,42,38,0.06)] ring-1 ring-[var(--sf-ink)]/[0.06]"
  }`;
  const body = (
    <>
      <span className="text-xs font-extrabold text-[var(--sf-soft)]">{label}</span>
      <span className="sf-display max-w-full truncate text-[26px] leading-none tabular-nums xl:text-3xl">{value}</span>
      <span className="mt-auto pt-1 text-xs font-bold leading-snug text-[var(--sf-soft)]">{children}</span>
    </>
  );
  if (!onSelect) return <div className={cls}>{body}</div>;
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`${cls} transition hover:-translate-y-0.5 focus-visible:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer`}
    >
      {body}
    </button>
  );
}

/** Every month in the books as chart points, with the chosen ones in full colour. */
export function monthPoints(rows: MonthRow[], months: string[], values: (r: MonthRow) => Record<string, number>): TimePoint[] {
  return rows.map((r) => ({
    key: r.month,
    label: shortMonth(r.month),
    title: longMonth(r.month),
    values: values(r),
    faded: !months.includes(r.month),
    note: r.expensesMissing ? "Expenses not imported yet" : undefined,
  }));
}

export const iconTint = {
  sky: "bg-[var(--sf-sky)] text-[#2d5d86]",
  butter: "bg-[var(--sf-butter)] text-[#7a5b00]",
  mint: "bg-[var(--sf-mint)] text-[var(--sf-sage-deep)]",
  peach: "bg-[var(--sf-peach)] text-[#a2552e]",
  lav: "bg-[var(--sf-lav)] text-[#6b3f86]",
};
