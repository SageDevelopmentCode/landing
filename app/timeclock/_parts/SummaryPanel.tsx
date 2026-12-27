"use client";

import { motion } from "framer-motion";
import type { ClockSession, SessionsByDay } from "@/app/actions/timeclock";
import { centralDateKey, dateFromKey } from "@/app/lib/central-date";
import { ElapsedTimer, formatDuration, getDayTotalHours, getMondayOfWeek, getWeekDays, getWeekTotalHours, toISOKey } from "@/app/lib/clock-utils";
import { LiveDot, WEEKLY_GOAL, getMonthDays, plural, shortDay } from "./shared";

export default function SummaryPanel({
  todayKey,
  sessionsByDay,
  activeSession,
}: {
  todayKey: string;
  sessionsByDay: SessionsByDay;
  activeSession: ClockSession | null;
}) {
  const today = dateFromKey(todayKey);
  const hoursOn = (key: string) => getDayTotalHours(sessionsByDay[key] ?? []);

  const monday = getMondayOfWeek(today);
  const weekTotal = getWeekTotalHours(monday, sessionsByDay);
  const weekLogged = getWeekDays(monday).filter((d) => hoursOn(toISOKey(d)) > 0).length;
  const weekPct = Math.min(1, weekTotal / WEEKLY_GOAL) * 100;
  const weekRemaining = Math.max(0, WEEKLY_GOAL - weekTotal);

  const monthHours = getMonthDays(today.getFullYear(), today.getMonth())
    .flatMap((d) => (d ? [hoursOn(toISOKey(d))] : []))
    .filter((h) => h > 0);

  const todayHours = hoursOn(todayKey);
  // A session left open on an earlier day isn't today's time.
  const runningToday = activeSession && centralDateKey(activeSession.clockInAt) === todayKey ? activeSession : null;
  const recentDays = Object.keys(sessionsByDay)
    .filter((k) => k <= todayKey && hoursOn(k) > 0)
    .sort((a, b) => b.localeCompare(a))
    .slice(0, 5);

  return (
    <div className="grid gap-7 md:grid-cols-2 lg:grid-cols-1">
      <div className="flex flex-col gap-3">
        <section className="rounded-[28px] bg-[var(--sf-mint)]/55 px-6 py-5">
          <h2 className="text-base font-extrabold">This Week</h2>
          <p className="mt-2 flex items-baseline justify-between gap-2">
            <span className="sf-display text-4xl leading-none tabular-nums">{formatDuration(weekTotal)}</span>
            <span className="text-sm font-bold text-[var(--sf-soft)]">of {WEEKLY_GOAL}h</span>
          </p>
          <div className="mt-4 h-3 overflow-hidden rounded-full bg-white">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${weekPct}%` }}
              transition={{ duration: 0.8, ease: "easeOut", delay: 0.2 }}
              className="h-full rounded-full bg-[var(--sf-sage)]"
            />
          </div>
          <p className="mt-3 flex items-center justify-between gap-2 text-sm font-semibold text-[var(--sf-soft)]">
            <span>{weekLogged}/5 days</span>
            {weekRemaining > 0 ? (
              <span>
                <span className="font-extrabold text-[var(--sf-ink)]">{formatDuration(weekRemaining)}</span> to go
              </span>
            ) : (
              <span className="font-extrabold text-[var(--sf-sage-deep)]">Goal reached!</span>
            )}
          </p>
        </section>

        <div className="grid grid-cols-2 gap-3">
          <section className="rounded-[24px] bg-[var(--sf-butter)]/50 px-5 py-4">
            <h2 className="text-sm font-extrabold">Today</h2>
            <p className="sf-display mt-1.5 text-2xl leading-none tabular-nums">
              {runningToday ? <ElapsedTimer clockInAt={runningToday.clockInAt} /> : todayHours > 0 ? formatDuration(todayHours) : "—"}
            </p>
            <p className="mt-1.5 flex items-center gap-1.5 text-xs font-bold text-[var(--sf-soft)]">
              {activeSession ? (
                <>
                  <LiveDot />
                  Clocked in
                </>
              ) : todayHours > 0 ? (
                plural(sessionsByDay[todayKey].length, "session")
              ) : (
                "Not clocked in"
              )}
            </p>
          </section>
          <section className="rounded-[24px] bg-[var(--sf-sky)]/60 px-5 py-4">
            <h2 className="text-sm font-extrabold">Month</h2>
            <p className="sf-display mt-1.5 text-2xl leading-none tabular-nums">{formatDuration(monthHours.reduce((a, h) => a + h, 0))}</p>
            <p className="mt-1.5 text-xs font-bold text-[var(--sf-soft)]">{plural(monthHours.length, "day")} logged</p>
          </section>
        </div>
      </div>

      <section>
        <h2 className="sf-display text-2xl leading-none">Recent</h2>
        {recentDays.length === 0 ? (
          <p className="mt-3 text-[15px] font-semibold text-[var(--sf-soft)]">No entries yet.</p>
        ) : (
          <ul className="mt-2 divide-y-2 divide-dashed divide-[var(--sf-ink)]/[0.08]">
            {recentDays.map((key) => (
              <li key={key} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-[15px] font-extrabold leading-tight">{key === todayKey ? "Today" : shortDay(dateFromKey(key))}</p>
                  <p className="text-xs font-semibold text-[var(--sf-soft)]">
                    {plural(sessionsByDay[key].filter((s) => !!s.clockOutAt).length, "session")}
                  </p>
                </div>
                <span className="shrink-0 text-[15px] font-extrabold tabular-nums text-[var(--sf-sage-deep)]">{formatDuration(hoursOn(key))}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
