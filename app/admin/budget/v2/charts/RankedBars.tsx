"use client";

import { useState, type ReactNode } from "react";
import { linkSoft } from "@/app/parent/_garden/ui";
import { percent, usd } from "../theme";

export type RankedRow = {
  key: string;
  label: string;
  cents: number;
  color?: string;
  /** Small line under the name: "12 payments · every month". */
  detail?: ReactNode;
  onSelect?: () => void;
};

/** Names, bars and amounts, biggest first. The numbers are always visible, so it needs no tooltip. */
export function RankedBars({
  label,
  rows,
  total,
  color,
  limit = 8,
}: {
  label: string;
  rows: RankedRow[];
  /** What the shares are a percentage of. */
  total: number;
  color: string;
  limit?: number;
}) {
  const [all, setAll] = useState(false);
  const max = Math.max(1, ...rows.map((r) => r.cents));
  const shown = all ? rows : rows.slice(0, limit);

  return (
    <div className="flex flex-col gap-1">
      <ul aria-label={label} className="flex flex-col gap-0.5">
        {shown.map((r) => {
          const body = (
            <>
              <span className="flex min-w-0 items-baseline justify-between gap-3">
                <span className="min-w-0 truncate text-sm font-bold">{r.label}</span>
                <span className="shrink-0 text-sm font-extrabold tabular-nums">
                  {usd(r.cents)}
                  <span className="ml-2 inline-block w-9 text-right text-xs font-bold text-[var(--sf-soft)]">{percent(r.cents, total)}</span>
                </span>
              </span>
              <span className="mt-1.5 block h-2 rounded-full bg-[var(--sf-ink)]/[0.06]">
                <span className="block h-full min-w-[3px] rounded-full" style={{ width: `${Math.max(0, r.cents / max) * 100}%`, backgroundColor: r.color ?? color }} />
              </span>
              {r.detail ? <span className="mt-1 block text-xs font-semibold text-[var(--sf-soft)]">{r.detail}</span> : null}
            </>
          );
          return (
            <li key={r.key}>
              {r.onSelect ? (
                <button
                  type="button"
                  onClick={r.onSelect}
                  className="block min-h-11 w-full rounded-xl px-2 py-2 text-left transition hover:bg-[var(--sf-cream)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer"
                >
                  {body}
                </button>
              ) : (
                <div className="px-2 py-2">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
      {rows.length > limit ? (
        <button type="button" className={`${linkSoft} min-h-11 self-start px-2 text-sm`} onClick={() => setAll((v) => !v)}>
          {all ? "Show fewer" : `Show all ${rows.length}`}
        </button>
      ) : null}
    </div>
  );
}
