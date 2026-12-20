"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import { StatTiles } from "../_garden/filters";
import { StatusPill, tintFor, type Tint } from "../_garden/status";
import { useNotify } from "../_garden/feedback";

/** "Mar 4, 2026, 3:15 PM": the date + time format every Marketing table uses. */
export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** Section title inside the Marketing shell (the left nav already says "Marketing"). */
export function MarketingHeader({
  title,
  subtitle,
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="sf-display text-[2rem] leading-[1] sm:text-[2.6rem]">{title}</h1>
        {subtitle ? <p className="mt-2 text-[15px] font-semibold text-[var(--sf-soft)]">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

/** Read-only count tiles (RSVPs, Adults…). */
export function MarketingStats({
  label,
  stats,
}: {
  label: string;
  stats: { label: string; value: number | string; tint?: Tint; emoji?: string }[];
}) {
  return (
    <StatTiles
      label={label}
      tiles={stats.map((s) => ({ value: s.label, label: s.label, count: s.value, tint: s.tint ?? "mint", emoji: s.emoji }))}
    />
  );
}

/** White empty card ("No RSVPs yet.") with an optional action under it. */
export function MarketingEmpty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex min-h-[240px] flex-col items-center justify-center gap-4 rounded-[28px] bg-white p-8 text-center ring-1 ring-[var(--sf-ink)]/[0.06]">
      <span className="text-4xl" aria-hidden="true">🌱</span>
      <p className="text-[15px] font-semibold text-[var(--sf-soft)]">{children}</p>
      {action}
    </div>
  );
}

const RSVP_STATUS_TINT: Record<string, Tint> = { pending: "butter" };

/** RSVP status as stored ("pending" butter, anything else mint). */
export function RsvpStatusPill({ status }: { status: string }) {
  return <StatusPill tint={tintFor(RSVP_STATUS_TINT, status, "mint")} size="xs">{status}</StatusPill>;
}

/**
 * Keeps the last selected record while a sheet animates closed, so its content stays and focus returns.
 * `const shown = useLatched(selected)` → render the sheet with `isOpen={!!selected}` and `shown`'s data.
 */
export function useLatched<T>(value: T | null): T | null {
  const [shown, setShown] = useState<T | null>(value);
  if (value && value !== shown) setShown(value);
  return shown;
}

type SendResult = { success: boolean; error?: string };

/**
 * State for one "Send X" email button: sending / sent (resets after 3 s) / error, plus a toast
 * naming the email and the recipient, with **Try again** on failure.
 * `run(() => sendX(...), "Reminder 1", "Ava R.")`; `reset()` clears sent / error when another record opens.
 */
export function useEmailSend(fallbackError = "Failed to send email") {
  const notify = useNotify();
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Mirrors the old `if (sending || sent) return` guard without waiting for a re-render.
  const busy = useRef(false);
  const inFlight = useRef(false);

  const reset = useCallback(() => {
    setSent(false);
    setError(null);
    if (!inFlight.current) busy.current = false;
  }, []);

  async function run(action: () => Promise<SendResult>, what: string, who: string): Promise<void> {
    if (busy.current) return;
    busy.current = true;
    inFlight.current = true;
    setSending(true);
    setError(null);
    let result: SendResult;
    try {
      result = await action();
    } catch (e) {
      result = { success: false, error: e instanceof Error ? e.message : fallbackError };
    }
    inFlight.current = false;
    setSending(false);
    if (result.success) {
      setSent(true);
      setTimeout(() => {
        setSent(false);
        busy.current = false;
      }, 3000);
    } else {
      busy.current = false;
      setError(result.error ?? fallbackError);
    }
    notify(result.success ? {} : { error: result.error ?? fallbackError }, {
      success: `${what} sent · ${who}`,
      error: `Couldn't send ${what} · ${who}`,
      retry: () => run(action, what, who),
    });
  }

  return { sending, sent, error, reset, run };
}
