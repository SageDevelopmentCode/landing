import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export const WEEKLY_GOAL = 40;

const TAG_TINTS = {
  mint: "bg-[var(--sf-mint)] text-[var(--sf-sage-deep)]",
  butter: "bg-[var(--sf-butter)] text-[#7a5b00]",
  white: "bg-white text-[var(--sf-sage-deep)]",
  muted: "bg-[var(--sf-ink)]/[0.06] text-[var(--sf-soft)]",
} as const;

/** Small status or duration label. */
export function Tag({ tint, children }: { tint: keyof typeof TAG_TINTS; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-extrabold tabular-nums ${TAG_TINTS[tint]}`}>
      {children}
    </span>
  );
}

/** The "on the clock" dot. */
export function LiveDot() {
  return <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-[var(--sf-sage)] motion-reduce:animate-none" aria-hidden="true" />;
}

export function StepButton({ dir, label, onClick, disabled }: { dir: "prev" | "next"; label: string; onClick: () => void; disabled?: boolean }) {
  const Icon = dir === "prev" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white text-[var(--sf-ink)] shadow-[0_3px_0_0_rgba(43,42,38,0.12)] ring-1 ring-[var(--sf-ink)]/10 transition hover:-translate-y-0.5 hover:bg-[var(--sf-butter)] focus-visible:bg-[var(--sf-butter)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 disabled:hover:bg-white"
    >
      <Icon className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}

/** The month as Monday-first calendar cells, padded with nulls to whole weeks. */
export function getMonthDays(year: number, month: number): (Date | null)[] {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const offset = firstDay === 0 ? 6 : firstDay - 1;
  const cells: (Date | null)[] = Array(offset).fill(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function isWeekend(date: Date): boolean {
  return date.getDay() === 0 || date.getDay() === 6;
}

export const shortDay = (date: Date) => date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
export const plural = (n: number, word: string) => `${n} ${word}${n !== 1 ? "s" : ""}`;
