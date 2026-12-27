"use client";

import type { BridgeStep } from "@/app/lib/budget/money-v2/analyze";
import { ChartFrame } from "./ChartFrame";
import { IN_COLOR, OUT_COLOR, RESULT_COLOR, usd } from "../theme";

const COLOR = { in: IN_COLOR, out: OUT_COLOR, result: RESULT_COLOR };

/** Money in, step by step, down to what's left. Each bar starts where the last one ended. */
export function Bridge({ steps, onSelect }: { steps: BridgeStep[]; onSelect: (step: BridgeStep) => void }) {
  const min = Math.min(0, ...steps.flatMap((s) => [s.from, s.to]));
  const max = Math.max(1, ...steps.flatMap((s) => [s.from, s.to]));
  const at = (v: number) => ((v - min) / (max - min)) * 100;

  return (
    <ChartFrame
      label="From money in to what's left"
      legend={[
        { label: "Money in", color: IN_COLOR },
        { label: "Money out", color: OUT_COLOR },
        { label: "What's left", color: RESULT_COLOR },
      ]}
      table={{ head: ["Step", "Amount"], rows: steps.map((s) => ({ key: s.id, cells: [s.label, usd(s.cents)] })) }}
    >
      <ol className="flex flex-col gap-1">
        {steps.map((s) => {
          const left = at(Math.min(s.from, s.to));
          const size = at(Math.max(s.from, s.to)) - left;
          const row = (
            <>
              <span className={`min-w-0 truncate text-left text-sm ${s.kind === "result" ? "font-extrabold" : "font-semibold"}`}>{s.label}</span>
              <span className="relative col-span-2 row-start-2 h-5 sm:col-span-1 sm:row-start-auto">
                <span className="absolute inset-y-0 w-px bg-[var(--sf-ink)]/30" style={{ left: `${at(0)}%` }} />
                <span
                  className="absolute inset-y-0 min-w-[3px] rounded-[4px]"
                  style={{ left: `${left}%`, width: `${size}%`, backgroundColor: COLOR[s.kind] }}
                />
              </span>
              <span className={`text-right text-sm tabular-nums ${s.kind === "result" ? "font-extrabold" : "font-bold"}`}>{usd(s.cents)}</span>
            </>
          );
          const grid = "grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-xl px-2 py-1.5 sm:grid-cols-[170px_minmax(0,1fr)_96px]";
          return (
            <li key={s.id} className={s.kind === "result" ? "rounded-xl bg-[var(--sf-cream)]" : ""}>
              {s.kind === "result" ? (
                <div className={grid}>{row}</div>
              ) : (
                <button
                  type="button"
                  onClick={() => onSelect(s)}
                  className={`${grid} transition hover:bg-[var(--sf-cream)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] cursor-pointer`}
                >
                  {row}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </ChartFrame>
  );
}
