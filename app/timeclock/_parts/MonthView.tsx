"use client";

import { useState } from "react";
import type { SessionsByDay } from "@/app/actions/timeclock";
import { dateFromKey } from "@/app/lib/central-date";
import { formatDuration, getDayTotalHours, toISOKey } from "@/app/lib/clock-utils";
import { cardBase } from "@/app/parent/_garden/ui";
import { StepButton, getMonthDays, isWeekend, plural } from "./shared";

export default function MonthView({
  todayKey,
  sessionsByDay,
  onOpenDay,
}: {
  todayKey: string;
  sessionsByDay: SessionsByDay;
  onOpenDay: (date: Date) => void;
}) {
  const [first, setFirst] = useState(() => {
    const today = dateFromKey(todayKey);
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const step = (delta: number) => setFirst((d) => new Date(d.getFullYear(), d.getMonth() + delta, 1));

  const cells = getMonthDays(first.getFullYear(), first.getMonth());
  const hoursOn = (d: Date) => getDayTotalHours(sessionsByDay[toISOKey(d)] ?? []);
  const loggedHours = cells.flatMap((d) => (d ? [hoursOn(d)] : [])).filter((h) => h > 0);

  return (
    <section className={`${cardBase} p-4 sm:p-8`}>
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <h2 className="sf-display text-2xl leading-none sm:text-3xl">{first.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</h2>
          <p className="mt-2 text-sm font-bold text-[var(--sf-soft)]">
            {plural(loggedHours.length, "day")} logged · {formatDuration(loggedHours.reduce((a, h) => a + h, 0))} total
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <StepButton dir="prev" label="Previous month" onClick={() => step(-1)} />
          <StepButton dir="next" label="Next month" onClick={() => step(1)} />
        </div>
      </div>

      <div className="mb-1 grid grid-cols-7 gap-1 sm:gap-2" aria-hidden="true">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <div key={d} className="py-1.5 text-center text-xs font-extrabold text-[var(--sf-soft)]">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 sm:gap-2">
        {cells.map((d, i) => {
          if (!d) return <div key={`empty-${i}`} />;
          const key = toISOKey(d);
          const hours = hoursOn(d);
          const isLogged = hours > 0;
          const isToday = key === todayKey;
          const weekend = isWeekend(d);
          return (
            <button
              key={key}
              type="button"
              onClick={() => onOpenDay(d)}
              disabled={weekend}
              aria-current={isToday ? "date" : undefined}
              aria-label={`${d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}${isLogged ? `, ${formatDuration(hours)} logged` : ""}`}
              className={`flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-[16px] px-0.5 py-1.5 transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] sm:min-h-[72px] sm:rounded-[20px] ${
                weekend ? "cursor-default opacity-45" : "cursor-pointer hover:-translate-y-0.5"
              } ${isLogged ? "bg-[var(--sf-mint)]" : weekend ? "" : "bg-[var(--sf-cream)] hover:bg-[var(--sf-butter)]/60"} ${
                isToday ? "ring-[3px] ring-[var(--sf-sage)]" : ""
              }`}
            >
              <span className={`text-base font-extrabold leading-none ${key > todayKey ? "text-[var(--sf-soft)]/70" : ""}`}>{d.getDate()}</span>
              {isLogged && (
                <span className="text-[11px] font-extrabold leading-none tabular-nums text-[var(--sf-sage-deep)] sm:text-xs">{formatDuration(hours)}</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t-2 border-dashed border-[var(--sf-ink)]/10 pt-4 text-sm font-bold text-[var(--sf-soft)]">
        <Legend swatch="bg-[var(--sf-mint)]">Logged</Legend>
        <Legend swatch="ring-[3px] ring-inset ring-[var(--sf-sage)]">Today</Legend>
        <Legend swatch="bg-[var(--sf-cream)] ring-1 ring-inset ring-[var(--sf-ink)]/15">Not logged</Legend>
      </div>
    </section>
  );
}

function Legend({ swatch, children }: { swatch: string; children: string }) {
  return (
    <span className="flex items-center gap-2">
      <span className={`h-4 w-4 rounded-md ${swatch}`} aria-hidden="true" />
      {children}
    </span>
  );
}
