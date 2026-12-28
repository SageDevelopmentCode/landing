"use client";

import { useState } from "react";
import { BarChart3, CalendarDays, TrendingUp } from "lucide-react";
import { dailyFlow, isIn, isSpend, weeklyFlow, type FlowPoint } from "@/app/lib/budget/money-v2/analyze";
import { daysOfMonth, longMonth, periodLabel, shortDate, shortMonth, weekdayOf } from "@/app/lib/budget/money-v2/period";
import { Segmented } from "@/app/parent/_garden/tabs";
import { Panel } from "../../_garden/kit";
import { TimeChart } from "./charts/TimeChart";
import { iconTint, type ViewProps } from "./viewParts";
import { IN_COLOR, IN_RAMP, OUT_COLOR, OUT_RAMP, RESULT_COLOR, usd, usdShort } from "./theme";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function DailyView(v: ViewProps) {
  const [side, setSide] = useState<"out" | "in">("out");
  const [picked, setPicked] = useState<string | null>(null);
  // Start on the latest month with expenses: an empty calendar says little.
  const latest = v.months.findLast((m) => !v.missing.includes(m)) ?? v.months[v.months.length - 1];
  const month = picked && v.months.includes(picked) ? picked : latest;

  const single = v.months.length === 1;
  const flow = single ? dailyFlow(v.period, v.months, v.today) : weeklyFlow(v.period, v.months, v.today);
  const days = dailyFlow(
    v.period.filter((e) => e.month === month),
    [month],
    v.today,
  );
  const range = (f: FlowPoint) => (f.start === f.end ? shortDate(f.start) : `${shortDate(f.start)} – ${shortDate(f.end)}`);
  const openRange = (key: string) => {
    const f = flow.find((x) => x.key === key);
    if (f) v.open({ title: range(f), note: f.start.slice(0, 4), icon: "📅", match: (e) => e.date >= f.start && e.date <= f.end });
  };
  const points = (values: (f: FlowPoint) => Record<string, number>) =>
    flow.map((f) => ({ key: f.key, label: single ? String(Number(f.start.slice(8))) : shortDate(f.start), title: range(f), values: values(f) }));

  return (
    <div className="flex flex-col gap-6">
      <Panel
        id="v2-calendar"
        title={longMonth(month)}
        icon={<CalendarDays className="h-5 w-5" />}
        tint={iconTint.butter}
        action={
          <Segmented
            label="Shade the calendar by"
            options={[
              { value: "out", label: "Out" },
              { value: "in", label: "In" },
            ]}
            value={side}
            onChange={setSide}
          />
        }
      >
        {!single ? (
          <div role="group" aria-label="Month shown" className="mb-4 flex flex-wrap gap-2">
            {v.months.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={m === month}
                onClick={() => setPicked(m)}
                className={`min-h-11 rounded-full px-3.5 text-[13px] font-extrabold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer ${
                  m === month ? "bg-[var(--sf-ink)] text-white" : "bg-white text-[var(--sf-soft)] ring-1 ring-[var(--sf-ink)]/10 hover:text-[var(--sf-ink)]"
                }`}
              >
                {shortMonth(m)}
              </button>
            ))}
          </div>
        ) : null}
        {side === "out" && v.missing.includes(month) ? (
          <p className="mb-4 rounded-2xl bg-[var(--sf-butter)]/60 px-4 py-3 text-sm font-bold">No expenses yet for {longMonth(month)}.</p>
        ) : null}
        <Calendar
          month={month}
          days={days}
          side={side}
          onSelect={(date) => v.open({ title: shortDate(date), note: `${WEEKDAYS[weekdayOf(date)]}, ${date.slice(0, 4)}`, icon: "📅", match: (e) => e.date === date })}
        />
      </Panel>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Panel id="v2-flow" title={single ? "In and out by day" : "In and out by week"} icon={<BarChart3 className="h-5 w-5" />} tint={iconTint.sky}>
          <TimeChart
            label={`Money in and out by ${single ? "day" : "week"}, ${periodLabel(v.months)}`}
            keyHeading={single ? "Day" : "Week"}
            mode="mirror"
            selectVerb="Open"
            series={[
              { id: "in", label: "Money in", color: IN_COLOR },
              { id: "out", label: "Money out", color: OUT_COLOR },
            ]}
            points={points((f) => ({ in: f.moneyIn, out: f.spent }))}
            onSelect={openRange}
          />
        </Panel>
        <Panel id="v2-flow-net" title="Running net" icon={<TrendingUp className="h-5 w-5" />} tint={iconTint.lav} note={`starts at $0 on ${shortDate(`${v.months[0]}-01`)}`}>
          <TimeChart
            label={`Money in minus money out, added up through ${periodLabel(v.months)}`}
            keyHeading={single ? "Day" : "Week"}
            mode="line"
            selectVerb="Open"
            series={[{ id: "net", label: "Running net", color: RESULT_COLOR }]}
            points={points((f) => ({ net: f.running }))}
            onSelect={openRange}
          />
        </Panel>
      </div>
      <p className="text-xs font-semibold text-[var(--sf-soft)]">
        {v.period.filter(isIn).length} payments and {v.period.filter(isSpend).length} expenses. Transfers to savings show when you open a day, but aren’t counted as money out.
      </p>
    </div>
  );
}

function Calendar({ month, days, side, onSelect }: { month: string; days: FlowPoint[]; side: "in" | "out"; onSelect: (date: string) => void }) {
  const byDate = new Map(days.map((d) => [d.key, d]));
  const amount = (d?: FlowPoint) => (d ? (side === "in" ? d.moneyIn : d.spent) : 0);
  const max = Math.max(1, ...days.map(amount));
  const ramp = side === "in" ? IN_RAMP : OUT_RAMP;
  const all = daysOfMonth(month);
  // Square root keeps one rent payment from washing out every other day.
  const shade = (cents: number) => Math.min(ramp.length - 1, Math.floor(Math.sqrt(cents / max) * ramp.length));

  return (
    <div>
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {WEEKDAYS.map((d) => (
          <span key={d} aria-hidden="true" className="pb-1 text-center text-xs font-extrabold text-[var(--sf-soft)]">
            <span className="sm:hidden">{d[0]}</span>
            <span className="hidden sm:inline">{d}</span>
          </span>
        ))}
        {all.map((date, i) => {
          const d = byDate.get(date);
          const cents = amount(d);
          const level = cents > 0 ? shade(cents) : -1;
          const busy = !!d && (d.moneyIn > 0 || d.spent > 0);
          return (
            <button
              key={date}
              type="button"
              disabled={!d}
              onClick={() => onSelect(date)}
              aria-label={d ? `${shortDate(date)}: in ${usd(d.moneyIn)}, out ${usd(d.spent)}` : `${shortDate(date)}: not here yet`}
              className={`flex min-h-12 min-w-0 flex-col items-start justify-between rounded-xl p-1.5 text-left transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] sm:min-h-[68px] sm:rounded-2xl sm:p-2.5 ${
                d ? "hover:ring-2 hover:ring-[var(--sf-ink)]/40 cursor-pointer" : "cursor-default opacity-40"
              } ${level >= 3 ? "text-white" : "text-[var(--sf-ink)]"}`}
              style={{ gridColumnStart: i === 0 ? weekdayOf(date) + 1 : undefined, backgroundColor: level >= 0 ? ramp[level] : "rgba(43,42,38,0.04)" }}
            >
              <span className={`text-xs ${busy ? "font-extrabold" : "font-semibold opacity-70"}`}>{Number(date.slice(8))}</span>
              {cents > 0 ? <span className="w-full truncate text-[10px] font-extrabold tabular-nums sm:text-sm">{usdShort(cents)}</span> : null}
            </button>
          );
        })}
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-xs font-bold text-[var(--sf-soft)]">
        Less
        {ramp.map((c) => (
          <span key={c} className="h-3 w-5 rounded-[4px]" style={{ backgroundColor: c }} aria-hidden="true" />
        ))}
        More money {side}
      </p>
    </div>
  );
}
