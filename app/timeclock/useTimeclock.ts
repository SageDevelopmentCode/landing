"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  clockInByUserId,
  clockOutByUserId,
  deleteSessionByUserId,
  getTeacherSessionsByUserId,
  updateSessionNoteByUserId,
} from "@/app/actions/timeclock";
import type { ClockSession, SessionsByDay, TimeclockTeacher } from "@/app/actions/timeclock";
import { useToast } from "@/app/_garden/toast";
import { centralDateKey, centralTime } from "@/app/lib/central-date";
import { formatDuration, sessionDurationHours } from "@/app/lib/clock-utils";

const CHECK_CONNECTION = "Please check your connection and try again.";

function findSession(days: SessionsByDay, id: string): ClockSession | undefined {
  return Object.values(days).flat().find((s) => s.id === id);
}

function patchSession(days: SessionsByDay, id: string, patch: Partial<ClockSession>): SessionsByDay {
  return Object.fromEntries(
    Object.entries(days).map(([key, list]) => [key, list.map((s) => (s.id === id ? { ...s, ...patch } : s))]),
  );
}

function removeSession(days: SessionsByDay, id: string): SessionsByDay {
  return Object.fromEntries(
    Object.entries(days)
      .map(([key, list]) => [key, list.filter((s) => s.id !== id)] as const)
      .filter(([, list]) => list.length > 0),
  );
}

/** One employee's sessions, and every change the kiosk can make to them. */
export function useTimeclock(teacher: TimeclockTeacher, code: string) {
  const toast = useToast();
  const [sessionsByDay, setSessionsByDay] = useState<SessionsByDay>({});
  const [status, setStatus] = useState<"loading" | "error" | "ready">("loading");
  const [clockPending, setClockPending] = useState(false);
  const busy = useRef(false);

  const load = useCallback(async () => {
    try {
      setSessionsByDay(await getTeacherSessionsByUserId(teacher.id, code));
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, [teacher.id, code]);

  useEffect(() => {
    void load();
  }, [load]);

  const retry = useCallback(() => {
    setStatus("loading");
    void load();
  }, [load]);

  const activeSession = useMemo(
    () => Object.values(sessionsByDay).flat().find((s) => !s.clockOutAt) ?? null,
    [sessionsByDay],
  );

  async function runClockAction(action: () => Promise<void>, errorTitle: string) {
    if (busy.current) return;
    busy.current = true;
    setClockPending(true);
    try {
      await action();
    } catch {
      toast.show({ tone: "error", title: errorTitle, message: CHECK_CONNECTION });
    } finally {
      busy.current = false;
      setClockPending(false);
    }
  }

  const clockIn = () =>
    runClockAction(async () => {
      if (activeSession) return;
      const session = await clockInByUserId(teacher.id, teacher.full_name, code);
      if (!session) {
        setSessionsByDay(await getTeacherSessionsByUserId(teacher.id, code));
        throw new Error("Clock in was not saved");
      }
      const key = centralDateKey(session.clockInAt);
      setSessionsByDay((prev) =>
        findSession(prev, session.id) ? prev : { ...prev, [key]: [...(prev[key] ?? []), session] },
      );
      toast.show({ tone: "success", title: "Clocked in", message: `Since ${centralTime(session.clockInAt)}` });
    }, "Couldn't clock you in");

  const clockOut = () =>
    runClockAction(async () => {
      if (!activeSession) return;
      const clockOutAt = await clockOutByUserId(activeSession.id, teacher.id, teacher.full_name, code);
      if (!clockOutAt) {
        setSessionsByDay(await getTeacherSessionsByUserId(teacher.id, code));
        throw new Error("Clock out was not saved");
      }
      setSessionsByDay((prev) => patchSession(prev, activeSession.id, { clockOutAt }));
      toast.show({
        tone: "success",
        title: "Clocked out",
        message: `${formatDuration(sessionDurationHours({ ...activeSession, clockOutAt }))} logged`,
      });
    }, "Couldn't clock you out");

  /** Resolves true once the session is gone, so the dialog knows when to close. */
  async function deleteSession(id: string): Promise<boolean> {
    try {
      if (!(await deleteSessionByUserId(id, teacher.id, code))) throw new Error("Not deleted");
      setSessionsByDay((prev) => removeSession(prev, id));
      toast.show({ tone: "success", title: "Session deleted" });
      return true;
    } catch {
      toast.show({ tone: "error", title: "Couldn't delete the session", message: CHECK_CONNECTION });
      return false;
    }
  }

  async function saveNote(id: string, note: string, previous: string): Promise<void> {
    setSessionsByDay((prev) => patchSession(prev, id, { note }));
    try {
      if (!(await updateSessionNoteByUserId(id, note, teacher.id, code))) throw new Error("Not saved");
      toast.show({ tone: "success", title: "Note saved" });
    } catch {
      setSessionsByDay((prev) => patchSession(prev, id, { note: previous }));
      toast.show({
        tone: "error",
        title: "Couldn't save the note",
        message: CHECK_CONNECTION,
        action: { label: "Try again", onClick: () => void saveNote(id, note, previous) },
      });
    }
  }

  return { sessionsByDay, activeSession, status, retry, clockPending, clockIn, clockOut, deleteSession, saveNote };
}
