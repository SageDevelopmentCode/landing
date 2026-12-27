"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { MonthRow } from "@/app/lib/budget/money-v2/analyze";
import {
  PRESETS,
  longMonth,
  monthsBetween,
  periodLabel,
  presetMonths,
  sameMonths,
  shortMonth,
  stepPeriod,
} from "@/app/lib/budget/money-v2/period";
import { ToggleSwitch } from "../../_garden/filters";
import { IconButton } from "@/app/parent/_garden/fields";
import { IN_COLOR, OUT_COLOR, usd } from "./theme";

const BAR_H = 22;

/**
 * Chooses the months everything below is about. Tap a month to see it alone; turn on "Combine months"
 * (or hold Shift / ⌘ / Ctrl) to add more, with or without gaps.
 */
export function PeriodBar({
  rows,
  months,
  currentMonth,
  onChange,
  compare,
  onCompare,
  previous,
}: {
  rows: MonthRow[];
  months: string[];
  currentMonth: string;
  onChange: (months: string[]) => void;
  compare: boolean;
  onCompare: (on: boolean) => void;
  /** The comparison months, or null when the books don't go back that far. */
  previous: string[] | null;
}) {
  const [combine, setCombine] = useState(false);
  const strip = useRef<HTMLDivElement>(null);
  const available = rows.map((r) => r.month);
  const max = Math.max(1, ...rows.flatMap((r) => [r.moneyIn, r.spent]));
  const back = stepPeriod(months, -1, available);
  const forward = stepPeriod(months, 1, available);
  const last = months[months.length - 1];

  useEffect(() => {
    const el = strip.current;
    const target = el?.querySelector<HTMLElement>(`[data-month="${last}"]`);
    if (el && target) el.scrollTo({ left: target.offsetLeft - el.clientWidth / 2 + target.clientWidth / 2 });
  }, [last]);

  const pick = (month: string, e: MouseEvent) => {
    if (e.shiftKey) {
      const [first, final] = [months[0], month].sort();
      onChange(monthsBetween(first, final).filter((m) => available.includes(m)));
    } else if (combine || e.metaKey || e.ctrlKey) {
      const next = months.includes(month) ? months.filter((m) => m !== month) : [...months, month].sort();
      if (next.length > 0) onChange(next);
    } else {
      onChange([month]);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Quick periods" className="flex flex-wrap gap-2">
          {PRESETS.map((p) => {
            const target = presetMonths(p.id, currentMonth, available);
            const active = target.length > 0 && sameMonths(target, months);
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={active}
                disabled={target.length === 0}
                onClick={() => onChange(target)}
                className={`min-h-11 rounded-full px-3.5 text-[13px] font-extrabold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed ${
                  active ? "bg-[var(--sf-ink)] text-white" : "bg-white text-[var(--sf-soft)] ring-1 ring-[var(--sf-ink)]/10 hover:text-[var(--sf-ink)] hover:ring-[var(--sf-ink)]/25"
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-2">
          <ToggleSwitch checked={combine} onChange={setCombine} label="Combine months" className="max-sm:!px-3" />
          <ToggleSwitch checked={compare} onChange={onCompare} label="Compare" className="max-sm:!px-3" />
        </div>
      </div>

      <div className="sticky top-0 z-30 -mx-4 bg-[var(--sf-cream)]/95 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex flex-col gap-2 rounded-[24px] bg-white p-3 shadow-[0_3px_0_0_rgba(43,42,38,0.06)] ring-1 ring-[var(--sf-ink)]/[0.06] lg:flex-row lg:items-center lg:gap-4">
          <div className="flex items-center gap-1 lg:w-[290px] lg:shrink-0">
            <IconButton label="Previous period" onClick={() => back && onChange(back)} disabled={!back}>
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </IconButton>
            <div className="min-w-0 flex-1 text-center" aria-live="polite">
              <p className="sf-display truncate text-xl leading-tight">{periodLabel(months)}</p>
              {compare ? (
                <p className="truncate text-xs font-bold text-[var(--sf-soft)]">
                  {previous ? `compared with ${periodLabel(previous)}` : "no earlier period to compare"}
                </p>
              ) : null}
            </div>
            <IconButton label="Next period" onClick={() => forward && onChange(forward)} disabled={!forward}>
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </IconButton>
          </div>
          <div ref={strip} role="group" aria-label="Months" className="relative flex min-w-0 flex-1 gap-1 overflow-x-auto p-1 scrollbar-hide">
            {rows.map((r, i) => {
              const on = months.includes(r.month);
              const showYear = i === 0 || r.month.endsWith("-01");
              return (
                <button
                  key={r.month}
                  type="button"
                  data-month={r.month}
                  aria-pressed={on}
                  aria-label={`${longMonth(r.month)}: in ${usd(r.moneyIn)}, ${r.expensesMissing ? "expenses not imported" : `out ${usd(r.spent)}`}`}
                  title={`${longMonth(r.month)}\nIn ${usd(r.moneyIn)}\n${r.expensesMissing ? "Expenses not imported" : `Out ${usd(r.spent)}`}`}
                  onClick={(e) => pick(r.month, e)}
                  className={`flex min-w-[52px] flex-1 flex-col items-center gap-1 rounded-2xl px-1 pb-1.5 pt-2 transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer ${
                    on ? "bg-[var(--sf-butter)] ring-2 ring-[var(--sf-ink)]" : "hover:bg-[var(--sf-cream)]"
                  }`}
                >
                  <span className="flex items-end gap-[3px]" style={{ height: BAR_H }} aria-hidden="true">
                    <span className="w-2 rounded-t-[3px]" style={{ height: Math.max(2, (r.moneyIn / max) * BAR_H), backgroundColor: IN_COLOR }} />
                    {r.expensesMissing ? (
                      <span className="h-2 w-2 rounded-t-[3px] border border-dashed border-[var(--sf-ink)]/50" />
                    ) : (
                      <span className="w-2 rounded-t-[3px]" style={{ height: Math.max(2, (r.spent / max) * BAR_H), backgroundColor: OUT_COLOR }} />
                    )}
                  </span>
                  <span className="whitespace-nowrap text-xs font-extrabold">
                    {shortMonth(r.month)}
                    {showYear ? <span className="font-bold text-[var(--sf-soft)]"> ’{r.month.slice(2, 4)}</span> : null}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}
