"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, Clock, LayoutGrid, LogOut } from "lucide-react";
import type { ClockSession, TimeclockTeacher } from "@/app/actions/timeclock";
import { PersonAvatar } from "@/app/admin/_garden/avatar";
import { centralDateKey, centralTime, dateFromKey } from "@/app/lib/central-date";
import { formatDuration } from "@/app/lib/clock-utils";
import ConfirmDialog from "@/app/parent/_garden/ConfirmDialog";
import { ErrorCard, SkeletonList } from "@/app/parent/_garden/states";
import { Segmented } from "@/app/parent/_garden/tabs";
import { useNow } from "@/app/parent/_garden/time";
import { Spinner, btnCoralSm, btnGhostSm } from "@/app/parent/_garden/ui";
import { useTimeclock } from "../useTimeclock";
import DayView from "./DayView";
import MonthView from "./MonthView";
import SummaryPanel from "./SummaryPanel";
import WeekView from "./WeekView";
import { LiveDot, StepButton, isWeekend, shortDay } from "./shared";

type ViewMode = "day" | "week" | "month";
const INACTIVITY_MS = 5 * 60 * 1000; // 5 minutes
const ACTIVITY_EVENTS = ["mousemove", "mousedown", "click", "keydown", "touchstart", "scroll"];

/** Signs the employee out after 5 minutes without any input. */
function useInactivityExit(onExit: () => void) {
  useEffect(() => {
    let timer = setTimeout(onExit, INACTIVITY_MS);
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(onExit, INACTIVITY_MS);
    };
    // Capture, because scrolling inside a panel doesn't bubble to the window.
    ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, reset, { capture: true, passive: true }));
    return () => {
      clearTimeout(timer);
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, reset, { capture: true }));
    };
  }, [onExit]);
}

/** The same date, or the Friday before when it falls on a weekend. */
function lastWeekday(date: Date): Date {
  const d = new Date(date);
  while (isWeekend(d)) d.setDate(d.getDate() - 1);
  return d;
}

export default function ClockView({ teacher, code, onExit }: { teacher: TimeclockTeacher; code: string; onExit: () => void }) {
  const clock = useTimeclock(teacher, code);
  const { sessionsByDay, activeSession } = clock;
  const now = useNow() ?? new Date();
  const todayKey = centralDateKey(now);
  const today = dateFromKey(todayKey);

  const [view, setView] = useState<ViewMode>("day");
  const [selectedDate, setSelectedDate] = useState<Date>(() => lastWeekday(today));
  useInactivityExit(onExit);

  // Today's card can only close a session from today, and there is no card on weekends.
  const strandedSession =
    activeSession && (centralDateKey(activeSession.clockInAt) !== todayKey || isWeekend(today)) ? activeSession : null;

  function openDay(date: Date) {
    setSelectedDate(date);
    setView("day");
  }

  function goDay(delta: 1 | -1) {
    const next = new Date(selectedDate);
    do next.setDate(next.getDate() + delta);
    while (isWeekend(next));
    setSelectedDate(next);
  }

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b-2 border-dashed border-[var(--sf-ink)]/10 bg-white px-4 py-3 sm:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <Image src="/assets/Logo.png" alt="Sage Field" width={44} height={44} className="hidden object-contain sm:block" />
          <PersonAvatar id={teacher.id} name={teacher.full_name} src={teacher.profile_image_url} size="md" />
          <div className="min-w-0">
            <p className="truncate text-base font-extrabold leading-tight">{teacher.full_name ?? "Employee"}</p>
            {activeSession && (
              <p className="mt-0.5 flex items-center gap-1.5 text-xs font-extrabold text-[var(--sf-sage-deep)]">
                <LiveDot />
                Clocked in
              </p>
            )}
          </div>
        </div>
        <button type="button" onClick={onExit} className={btnGhostSm}>
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Exit
        </button>
      </header>

      {clock.status === "loading" ? (
        <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-8">
          <SkeletonList rows={3} rowClassName="h-28" label="Loading your hours…" />
        </div>
      ) : clock.status === "error" ? (
        <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-8">
          <ErrorCard title="Couldn't load your hours" onRetry={clock.retry} />
        </div>
      ) : (
        <div className="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
          <div className="min-w-0 flex-1 px-4 py-7 sm:px-8 lg:overflow-y-auto lg:px-10 lg:py-9">
            <div className="mx-auto max-w-4xl">
              <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                <div>
                  <h1 className="sf-display text-[2.6rem] leading-none sm:text-5xl">My Hours</h1>
                  <p className="mt-2 text-[15px] font-semibold text-[var(--sf-soft)]">Clock in and out to track your daily work time.</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Segmented<ViewMode>
                    label="View"
                    value={view}
                    onChange={setView}
                    options={[
                      { value: "day", label: "Day", icon: <Clock className="h-4 w-4" /> },
                      { value: "week", label: "Week", icon: <CalendarDays className="h-4 w-4" /> },
                      { value: "month", label: "Month", icon: <LayoutGrid className="h-4 w-4" /> },
                    ]}
                  />
                  {view === "day" && (
                    <div className="flex items-center gap-1.5">
                      <StepButton dir="prev" label="Previous day" onClick={() => goDay(-1)} />
                      <span className="min-w-[112px] text-center text-sm font-extrabold tabular-nums" aria-live="polite">
                        {shortDay(selectedDate)}
                      </span>
                      <StepButton dir="next" label="Next day" onClick={() => goDay(1)} />
                    </div>
                  )}
                </div>
              </div>

              {strandedSession && (
                <StillClockedIn session={strandedSession} now={now} pending={clock.clockPending} onClockOut={clock.clockOut} />
              )}

              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={view} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
                  {view === "day" && (
                    <DayView
                      selectedDate={selectedDate}
                      todayKey={todayKey}
                      sessionsByDay={sessionsByDay}
                      activeSession={activeSession}
                      hideClock={!!strandedSession}
                      clockPending={clock.clockPending}
                      onClockIn={clock.clockIn}
                      onClockOut={clock.clockOut}
                      onDeleteSession={clock.deleteSession}
                      onSaveNote={clock.saveNote}
                    />
                  )}
                  {view === "week" && (
                    <WeekView todayKey={todayKey} sessionsByDay={sessionsByDay} activeSession={activeSession} onOpenDay={openDay} />
                  )}
                  {view === "month" && <MonthView todayKey={todayKey} sessionsByDay={sessionsByDay} onOpenDay={openDay} />}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          <aside
            aria-label="Hours summary"
            className="shrink-0 border-t-2 border-dashed border-[var(--sf-ink)]/10 bg-white px-4 py-7 sm:px-8 lg:w-[340px] lg:overflow-y-auto lg:border-l-2 lg:border-t-0 lg:px-6"
          >
            <SummaryPanel todayKey={todayKey} sessionsByDay={sessionsByDay} activeSession={activeSession} />
          </aside>
        </div>
      )}
    </div>
  );
}

/** A session today's card can't close: left open on an earlier day, or running on a weekend. */
function StillClockedIn({
  session,
  now,
  pending,
  onClockOut,
}: {
  session: ClockSession;
  now: Date;
  pending: boolean;
  onClockOut: () => Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  const since = `${shortDay(dateFromKey(centralDateKey(session.clockInAt)))} at ${centralTime(session.clockInAt)}`;
  const hours = Math.max(0, now.getTime() - new Date(session.clockInAt).getTime()) / 3_600_000;

  return (
    <section className="mb-5 flex flex-col gap-4 rounded-[28px] bg-[var(--sf-peach)] px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="sf-display text-2xl leading-tight">Still clocked in</h2>
        <p className="mt-1 text-[15px] font-semibold text-[var(--sf-soft)]">Since {since}. Clock out to finish that session.</p>
      </div>
      <button type="button" onClick={() => setConfirming(true)} disabled={pending} className={`${btnCoralSm} shrink-0`}>
        {pending ? <Spinner /> : <LogOut className="h-4 w-4" aria-hidden="true" />}
        Clock Out
      </button>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => void onClockOut().then(() => setConfirming(false))}
        title="Clock out now?"
        body={`This logs ${formatDuration(hours)}, from ${since} until now. If that isn't right, clock out anyway and ask an admin to correct the time.`}
        confirmLabel="Clock Out"
        busyLabel="Clocking out…"
        busy={pending}
      />
    </section>
  );
}
