"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { linkSoft } from "@/app/parent/_garden/ui";

export type Legend = { label: string; color: string }[];
export type ChartTable = { head: string[]; rows: { key: string; cells: string[] }[] };

/** Legend, the chart, and the same numbers as a table one tap away. */
export function ChartFrame({
  label,
  legend,
  table,
  children,
}: {
  /** What the chart shows, for screen readers: "Money in and out by month". */
  label: string;
  legend?: Legend;
  table: ChartTable;
  children: ReactNode;
}) {
  const [asTable, setAsTable] = useState(false);
  return (
    <figure aria-label={label} className="m-0 flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-[var(--sf-soft)]">
          {(legend ?? []).map((l) => (
            <li key={l.label} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: l.color }} aria-hidden="true" />
              {l.label}
            </li>
          ))}
        </ul>
        <button type="button" className={`${linkSoft} min-h-9 text-xs`} aria-pressed={asTable} onClick={() => setAsTable((v) => !v)}>
          {asTable ? "Show chart" : "Show as table"}
          <span className="sr-only">: {label}</span>
        </button>
      </div>
      {asTable ? (
        <div className="max-h-80 overflow-auto rounded-2xl ring-1 ring-[var(--sf-ink)]/[0.08]" tabIndex={0} role="region" aria-label={`${label}, table`}>
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-[var(--sf-cream)] text-xs font-extrabold text-[var(--sf-soft)]">
              <tr>
                {table.head.map((h, i) => (
                  <th key={h} scope="col" className={`whitespace-nowrap px-3 py-2 ${i === 0 ? "text-left" : "text-right"}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r) => (
                <tr key={r.key} className="border-t border-[var(--sf-ink)]/[0.06]">
                  {r.cells.map((c, i) =>
                    i === 0 ? (
                      <th key={i} scope="row" className="whitespace-nowrap px-3 py-2 text-left font-bold">
                        {c}
                      </th>
                    ) : (
                      <td key={i} className="whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums">
                        {c}
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        children
      )}
    </figure>
  );
}

/** Real pixel width of an element, so SVG text keeps its size at every screen width. */
export function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Round axis steps covering `min`..`max`, always including 0. */
export function niceTicks(min: number, max: number, target = 4): number[] {
  const low = Math.min(0, min);
  const high = Math.max(0, max);
  if (low === high) return [0, 100];
  const rough = (high - low) / target;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? rough;
  const ticks: number[] = [];
  for (let i = Math.floor(low / step); i <= Math.ceil(high / step); i++) ticks.push(i * step);
  return ticks;
}
