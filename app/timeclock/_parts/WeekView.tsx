"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ChevronRight } from "lucide-react";
import type { ClockSession, SessionsByDay } from "@/app/actions/timeclock";
import { centralDateKey, centralTime, dateFromKey } from "@/app/lib/central-date";
import { formatDuration, getDayTotalHours, getMondayOfWeek, getWeekDays, getWeekTotalHours, toISOKey } from "@/app/lib/clock-utils";
import { cardBase } from "@/app/parent/_garden/ui";
import { LiveDot, StepButton, Tag, WEEKLY_GOAL } from "./shared";

export default function WeekView({
  todayKey,
  sessionsByDay,
  activeSession,
  onOpenDay,
}: {
  todayKey: string;
  sessionsByDay: SessionsByDay;
  activeSession: ClockSession | null;
  onOpenDay: (date: Date) => void;
}) {
  const [weekOffset, setWeekOffset] = useState(0);
  const monday = getMondayOfWeek(dateFromKey(todayKey));
  monday.setDate(monday.getDate() + weekOffset * 7);
  const weekDays = getWeekDays(monday);
  const totalHours = getWeekTotalHours(monday, sessionsByDay);
  const activeKey = activeSession ? centralDateKey(activeSession.clockInAt) : null;

  const start = monday.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const end = weekDays[4].toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

  return (
    <section className={`${cardBase} p-5 sm:p-8`}>
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h2 className="sf-display text-3xl leading-none">{weekOffset === 0 ? "This Week" : weekOffset === -1 ? "Last Week" : start}</h2>
          <p className="sf-hand mt-2 text-xl leading-none text-[var(--sf-sage-deep)]">
            {start} – {end}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <StepButton dir="prev" label="Previous week" onClick={() => setWeekOffset((w) => w - 1)} />
          <StepButton dir="next" label="Next week" onClick={() => setWeekOffset((w) => w + 1)} disabled={weekOffset >= 0} />
        </div>
      </div>

      <ul className="flex flex-col gap-3">
        {weekDays.map((d, i) => {
          const key = toISOKey(d);
          const daySessions = sessionsByDay[key] ?? [];
          const isActive = key === activeKey;
          const isLogged = daySessions.some((s) => !!s.clockOutAt);
          const isToday = key === todayKey;
          const isFuture = key > todayKey;
          const hours = getDayTotalHours(daySessions);
          const tint =
            isLogged || isActive
              ? "bg-[var(--sf-mint)]/50 hover:bg-[var(--sf-mint)]/80"
              : isToday
                ? "bg-[var(--sf-butter)]/50 hover:bg-[var(--sf-butter)]/75"
                : isFuture
                  ? "bg-[var(--sf-ink)]/[0.03] hover:bg-[var(--sf-ink)]/[0.06]"
                  : "bg-[var(--sf-cream)] hover:bg-[var(--sf-peach)]/45";
          return (
            <motion.li key={key} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2, delay: i * 0.05 }}>
              <button
                type="button"
                onClick={() => onOpenDay(d)}
                className={`group flex min-h-[72px] w-full cursor-pointer items-center gap-3 rounded-[22px] px-4 py-3 text-left transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] sm:gap-5 sm:px-5 ${tint}`}
              >
                <span className="w-14 shrink-0">
                  <span className="block text-base font-extrabold leading-tight">{d.toLocaleDateString("en-US", { weekday: "short" })}</span>
                  <span className="block text-xs font-semibold text-[var(--sf-soft)]">
                    {d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </span>
                </span>
                <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5">
                  {isActive ? (
                    <Tag tint="white">
                      <LiveDot />
                      Active
                    </Tag>
                  ) : isLogged ? (
                    <Tag tint="white">Logged</Tag>
                  ) : isToday ? (
                    <Tag tint="butter">Today</Tag>
                  ) : isFuture ? (
                    <span className="text-sm font-semibold text-[var(--sf-soft)]">Upcoming</span>
                  ) : (
                    <Tag tint="muted">Not logged</Tag>
                  )}
                  {isActive && activeSession && (
                    <span className="text-sm font-semibold text-[var(--sf-soft)]">Clocked in {centralTime(activeSession.clockInAt)}</span>
                  )}
                </span>
                {hours > 0 && <span className="sf-display shrink-0 text-xl tabular-nums">{formatDuration(hours)}</span>}
                <ChevronRight className="h-5 w-5 shrink-0 text-[var(--sf-soft)]/60 transition group-hover:translate-x-0.5 group-hover:text-[var(--sf-ink)]" aria-hidden="true" />
              </button>
            </motion.li>
          );
        })}
      </ul>

      <div className="mt-6 flex items-center justify-between border-t-2 border-dashed border-[var(--sf-ink)]/10 pt-5">
        <span className="text-base font-extrabold">Week total</span>
        <span className="sf-display text-2xl tabular-nums">
          {formatDuration(totalHours)} <span className="text-base font-bold tracking-normal text-[var(--sf-soft)]">of {WEEKLY_GOAL}h</span>
        </span>
      </div>
    </section>
  );
}
