"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Clock, LogIn, LogOut, Pencil, Trash2 } from "lucide-react";
import type { ClockSession, SessionsByDay } from "@/app/actions/timeclock";
import { btnPop, btnSage } from "@/app/_garden/ui";
import { centralDateKey, centralTime } from "@/app/lib/central-date";
import { ElapsedTimer, formatDuration, getDayTotalHours, sessionDurationHours, toISOKey } from "@/app/lib/clock-utils";
import ConfirmDialog from "@/app/parent/_garden/ConfirmDialog";
import { Spinner, cardBase } from "@/app/parent/_garden/ui";
import { LiveDot, Tag } from "./shared";

const busyBtn = "disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0";

type SaveNote = (id: string, note: string, previous: string) => Promise<void>;

export default function DayView({
  selectedDate,
  todayKey,
  sessionsByDay,
  activeSession,
  hideClock,
  clockPending,
  onClockIn,
  onClockOut,
  onDeleteSession,
  onSaveNote,
}: {
  selectedDate: Date;
  todayKey: string;
  sessionsByDay: SessionsByDay;
  activeSession: ClockSession | null;
  /** An older session is still open, so today's clock would do nothing. */
  hideClock: boolean;
  clockPending: boolean;
  onClockIn: () => void;
  onClockOut: () => void;
  onDeleteSession: (id: string) => Promise<boolean>;
  onSaveNote: SaveNote;
}) {
  const [deleting, setDeleting] = useState<ClockSession | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const selectedKey = toISOKey(selectedDate);
  const isToday = selectedKey === todayKey;
  const isPast = selectedKey < todayKey;
  const daySessions = sessionsByDay[selectedKey] ?? [];
  const dayTotalHours = getDayTotalHours(daySessions);
  const running = activeSession && centralDateKey(activeSession.clockInAt) === selectedKey ? activeSession : null;

  async function confirmDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    const deleted = await onDeleteSession(deleting.id);
    setDeleteBusy(false);
    if (deleted) setDeleting(null);
  }

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        <motion.section
          key={selectedKey}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          className={`${cardBase} flex flex-col gap-6 p-5 sm:p-8`}
        >
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="sf-display text-3xl leading-none">{selectedDate.toLocaleDateString("en-US", { weekday: "long" })}</h2>
              {isToday && <Tag tint="butter">Today</Tag>}
              {dayTotalHours > 0 && (
                <Tag tint="mint">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {formatDuration(dayTotalHours)}
                </Tag>
              )}
            </div>
            <p className="sf-hand mt-2 text-xl leading-none text-[var(--sf-sage-deep)]">
              {selectedDate.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
            </p>
          </div>

          {isToday && !hideClock && (
            <div
              className={`flex flex-col gap-5 rounded-[28px] px-6 py-6 transition-colors sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-7 ${
                running ? "bg-[var(--sf-mint)]" : "bg-[var(--sf-butter)]/55"
              }`}
            >
              {running ? (
                <div>
                  <p className="flex items-center gap-2 text-sm font-extrabold text-[var(--sf-sage-deep)]">
                    <LiveDot />
                    Clocked in
                  </p>
                  <p className="sf-display mt-1.5 text-5xl leading-none tabular-nums sm:text-6xl">
                    <ElapsedTimer clockInAt={running.clockInAt} />
                  </p>
                  <p className="mt-2 text-sm font-bold text-[var(--sf-soft)]">Since {centralTime(running.clockInAt)}</p>
                </div>
              ) : (
                <div>
                  <p className="sf-display text-3xl leading-none">Not clocked in</p>
                  <p className="mt-2 text-[15px] font-semibold text-[var(--sf-soft)]">
                    {daySessions.some((s) => !!s.clockOutAt) ? "Clock in again to log more time" : "Tap Clock In to start tracking"}
                  </p>
                </div>
              )}
              <button
                type="button"
                onClick={running ? onClockOut : onClockIn}
                disabled={clockPending}
                aria-busy={clockPending || undefined}
                className={`${running ? btnPop : btnSage} ${busyBtn} shrink-0 !py-5 !text-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)]`}
              >
                {clockPending ? (
                  <Spinner className="h-5 w-5" />
                ) : running ? (
                  <LogOut className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <LogIn className="h-5 w-5" aria-hidden="true" />
                )}
                {running ? "Clock Out" : "Clock In"}
              </button>
            </div>
          )}

          {isPast && daySessions.length === 0 && (
            <p className="rounded-[24px] bg-[var(--sf-sky)]/45 px-6 py-5 text-[15px] font-semibold text-[var(--sf-soft)]">
              No sessions logged for this day.
            </p>
          )}

          {daySessions.length > 0 && (
            <div>
              <h3 className="mb-3 text-base font-extrabold">Sessions</h3>
              <ul className="flex flex-col gap-3">
                {daySessions.map((s) => (
                  <SessionRow key={s.id} session={s} onDelete={() => setDeleting(s)} onSaveNote={onSaveNote} />
                ))}
              </ul>
            </div>
          )}
        </motion.section>
      </AnimatePresence>

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
        title="Delete this session?"
        body={deleting ? `${sessionRange(deleting)} will be removed from your hours. This can't be undone.` : undefined}
        confirmLabel="Delete"
        busyLabel="Deleting…"
        busy={deleteBusy}
      />
    </>
  );
}

function sessionRange(s: ClockSession): string {
  return s.clockOutAt ? `${centralTime(s.clockInAt)} – ${centralTime(s.clockOutAt)}` : `The session started at ${centralTime(s.clockInAt)}`;
}

function SessionRow({ session, onDelete, onSaveNote }: { session: ClockSession; onDelete: () => void; onSaveNote: SaveNote }) {
  const [draft, setDraft] = useState<string | null>(null);

  function finishNote() {
    if (draft !== null && draft !== session.note) void onSaveNote(session.id, draft, session.note);
    setDraft(null);
  }

  return (
    <li className="flex items-center gap-3 rounded-[22px] border-l-[6px] border-[var(--sf-sage)]/60 bg-[var(--sf-cream)] py-3 pl-4 pr-3 sm:pl-5">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-base font-extrabold tabular-nums">
            {centralTime(session.clockInAt)}
            {session.clockOutAt && <> &ndash; {centralTime(session.clockOutAt)}</>}
          </span>
          {session.clockOutAt ? (
            <Tag tint="mint">{formatDuration(sessionDurationHours(session))}</Tag>
          ) : (
            <Tag tint="mint">
              <LiveDot />
              Active
            </Tag>
          )}
        </div>
        {session.clockOutAt &&
          (draft !== null ? (
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={finishNote}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
              }}
              autoFocus
              aria-label="Session note"
              placeholder="Add a note..."
              className="mt-1.5 min-h-11 w-full rounded-2xl border-2 border-[var(--sf-ink)]/15 bg-white px-3 text-base focus:border-[var(--sf-sage)] focus:outline-none focus:ring-4 focus:ring-[var(--sf-mint)]"
            />
          ) : (
            <button
              type="button"
              onClick={() => setDraft(session.note)}
              className="flex min-h-11 max-w-full cursor-pointer items-center gap-1.5 rounded-xl text-left text-sm font-semibold text-[var(--sf-soft)] transition hover:text-[var(--sf-ink)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)]"
            >
              <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{session.note || "Add a note…"}</span>
            </button>
          ))}
      </div>
      <button
        type="button"
        onClick={onDelete}
        aria-label={`Delete session, ${centralTime(session.clockInAt)}`}
        className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--sf-soft)] transition hover:bg-[var(--sf-coral)]/25 hover:text-[#b0483c] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-coral)]/40"
      >
        <Trash2 className="h-[18px] w-[18px]" aria-hidden="true" />
      </button>
    </li>
  );
}
