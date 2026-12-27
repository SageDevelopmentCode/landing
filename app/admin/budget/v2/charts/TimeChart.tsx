"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { ChartFrame, niceTicks, useWidth } from "./ChartFrame";
import { usd, usdShort } from "../theme";

export type Series = { id: string; label: string; color: string };
export type TimePoint = {
  key: string;
  /** Short axis label: "Nov", "3". */
  label: string;
  /** Tooltip heading: "November 2026". */
  title: string;
  /** Cents per series id. */
  values: Record<string, number>;
  /** Outside the chosen period: shown faintly for context. */
  faded?: boolean;
  /** Extra tooltip line, e.g. "Expenses not imported yet". */
  note?: string;
};

type Mode = "grouped" | "stacked" | "mirror" | "line";

const PAD = { top: 12, right: 8, bottom: 26, left: 46 };

/**
 * Money over time. `grouped` and `stacked` columns, `mirror` (first series up, second down), or a `line`.
 * One tab stop: arrow keys move between points, Enter opens one.
 */
export function TimeChart({
  label,
  points,
  series,
  mode,
  onSelect,
  selectVerb = "Show",
  height = 240,
  keyHeading = "Month",
}: {
  label: string;
  points: TimePoint[];
  series: Series[];
  mode: Mode;
  onSelect?: (key: string) => void;
  /** What choosing a point does, for screen readers: "Show", "Open". */
  selectVerb?: string;
  height?: number;
  keyHeading?: string;
}) {
  const [ref, width] = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const [cursor, setCursor] = useState(0);
  const hits = useRef<(HTMLButtonElement | null)[]>([]);

  const value = (p: TimePoint, id: string) => p.values[id] ?? 0;
  const tops = points.map((p) =>
    mode === "stacked" ? series.reduce((s, x) => s + value(p, x.id), 0) : Math.max(0, ...series.map((x) => (mode === "mirror" && x !== series[0] ? 0 : value(p, x.id)))),
  );
  const lows = points.map((p) =>
    mode === "mirror" ? -Math.max(0, ...series.slice(1).map((x) => value(p, x.id))) : Math.min(0, ...series.map((x) => value(p, x.id))),
  );
  const ticks = niceTicks(Math.min(0, ...lows), Math.max(0, ...tops));
  const low = ticks[0];
  const high = ticks[ticks.length - 1];
  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = height - PAD.top - PAD.bottom;
  const band = points.length > 0 ? plotW / points.length : 0;
  const y = (v: number) => PAD.top + ((high - v) / (high - low)) * plotH;
  const mid = (i: number) => PAD.left + band * (i + 0.5);
  const every = Math.max(1, Math.ceil(32 / Math.max(band, 1)));
  const tabStop = Math.min(cursor, Math.max(0, points.length - 1));

  const onKeyDown = (e: KeyboardEvent, i: number) => {
    const to = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: points.length - 1 }[e.key];
    if (to === undefined || to < 0 || to >= points.length) return;
    e.preventDefault();
    setCursor(to);
    hits.current[to]?.focus();
  };

  const describe = (p: TimePoint) =>
    `${p.title}: ${series.map((s) => `${s.label} ${usd(value(p, s.id))}`).join(", ")}${p.note ? `. ${p.note}` : ""}`;

  const columns = (p: TimePoint, i: number) => {
    if (mode === "line") return null;
    if (mode === "grouped") {
      const gap = 2;
      const w = Math.min(22, Math.max(2, (band * 0.7 - gap * (series.length - 1)) / series.length));
      const start = mid(i) - (w * series.length + gap * (series.length - 1)) / 2;
      return series.map((s, k) => <Bar key={s.id} x={start + k * (w + gap)} w={w} from={y(0)} to={y(value(p, s.id))} color={s.color} />);
    }
    const w = Math.min(36, Math.max(2, band * 0.66));
    if (mode === "mirror") {
      return series.map((s, k) => <Bar key={s.id} x={mid(i) - w / 2} w={w} from={y(0)} to={y(k === 0 ? value(p, s.id) : -value(p, s.id))} color={s.color} />);
    }
    let level = 0;
    const visible = series.filter((s) => value(p, s.id) > 0);
    return visible.map((s, k) => {
      const from = y(level);
      level += value(p, s.id);
      const to = y(level);
      const last = k === visible.length - 1;
      // A 2px gap separates segments; tiny ones keep at least a sliver.
      return <Bar key={s.id} x={mid(i) - w / 2} w={w} from={from} to={last ? to : Math.min(from - 0.5, to + 2)} color={s.color} rounded={last} />;
    });
  };

  const shown = active === null ? null : points[active];

  return (
    <ChartFrame
      label={label}
      legend={series.length > 1 ? series : undefined}
      table={{
        head: [keyHeading, ...series.map((s) => s.label)],
        rows: points.map((p) => ({ key: p.key, cells: [p.title, ...series.map((s) => usd(value(p, s.id)))] })),
      }}
    >
      <div ref={ref} className="relative min-w-0" style={{ height }} onPointerLeave={() => setActive(null)}>
        {width > 0 ? (
          <svg width={width} height={height} aria-hidden="true" className="absolute inset-0">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="#2b2a26" strokeOpacity={t === 0 ? 0.35 : 0.08} />
                <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fontWeight={600} fill="#5b5850">
                  {usdShort(mode === "mirror" ? Math.abs(t) : t)}
                </text>
              </g>
            ))}
            {active !== null ? (
              <rect x={PAD.left + band * active} y={PAD.top} width={band} height={plotH} fill="#2b2a26" fillOpacity={0.05} rx={6} />
            ) : null}
            {points.map((p, i) => (
              <g key={p.key} opacity={p.faded ? 0.3 : 1}>
                {columns(p, i)}
              </g>
            ))}
            {mode === "line"
              ? series.map((s) => (
                  <g key={s.id}>
                    <polyline
                      points={points.map((p, i) => `${mid(i)},${y(value(p, s.id))}`).join(" ")}
                      fill="none"
                      stroke={s.color}
                      strokeWidth={2}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                    {points.map((p, i) =>
                      i === active || (points.length <= 24 && !p.faded) ? (
                        <circle key={p.key} cx={mid(i)} cy={y(value(p, s.id))} r={4} fill={s.color} stroke="#fff" strokeWidth={2} />
                      ) : null,
                    )}
                  </g>
                ))
              : null}
            {points.map((p, i) =>
              i % every === 0 ? (
                <text key={p.key} x={mid(i)} y={height - 8} textAnchor="middle" fontSize={11} fontWeight={p.faded ? 600 : 800} fill={p.faded ? "#77736a" : "#2b2a26"}>
                  {p.label}
                </text>
              ) : null,
            )}
          </svg>
        ) : null}
        <div className="absolute flex" style={{ left: PAD.left, right: PAD.right, top: PAD.top, bottom: 0 }}>
          {points.map((p, i) => (
            <button
              key={p.key}
              ref={(el) => {
                hits.current[i] = el;
              }}
              type="button"
              tabIndex={i === tabStop ? 0 : -1}
              aria-label={onSelect ? `${selectVerb} ${describe(p)}` : describe(p)}
              onPointerEnter={() => setActive(i)}
              onFocus={() => {
                setActive(i);
                setCursor(i);
              }}
              onBlur={() => setActive(null)}
              onKeyDown={(e) => onKeyDown(e, i)}
              onClick={() => onSelect?.(p.key)}
              className={`h-full min-w-0 flex-1 rounded-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-[var(--sf-sky)] ${onSelect ? "cursor-pointer" : "cursor-default"}`}
            />
          ))}
        </div>
        {shown && active !== null ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 z-10 w-max max-w-[240px] rounded-2xl bg-[var(--sf-ink)] px-3.5 py-2.5 text-xs font-semibold text-white shadow-lg"
            style={mid(active) < width / 2 ? { left: mid(active) + band / 2 + 6 } : { right: width - mid(active) + band / 2 + 6 }}
          >
            <p className="mb-1 font-extrabold">{shown.title}</p>
            {series
              .filter((s) => series.length <= 2 || value(shown, s.id) !== 0)
              .map((s) => (
                <p key={s.id} className="flex items-center gap-2">
                  <span className="h-2 w-2 shrink-0 rounded-[2px] ring-1 ring-white/50" style={{ backgroundColor: s.color }} />
                  <span className="flex-1">{s.label}</span>
                  <span className="pl-3 tabular-nums">{usd(value(shown, s.id))}</span>
                </p>
              ))}
            {mode === "stacked" ? (
              <p className="mt-1 flex justify-between border-t border-white/20 pt-1 font-extrabold">
                <span>Total</span>
                <span className="tabular-nums">{usd(tops[active])}</span>
              </p>
            ) : null}
            {shown.note ? <p className="mt-1 text-[var(--sf-butter)]">{shown.note}</p> : null}
          </div>
        ) : null}
      </div>
    </ChartFrame>
  );
}

/** A column from the baseline with its far end rounded. */
function Bar({ x, w, from, to, color, rounded = true }: { x: number; w: number; from: number; to: number; color: string; rounded?: boolean }) {
  const h = Math.abs(to - from);
  if (h < 0.25) return null;
  const r = rounded ? Math.min(4, w / 2, h) : 0;
  const dir = to < from ? 1 : -1;
  const d = `M${x},${from} V${to + r * dir} Q${x},${to} ${x + r},${to} H${x + w - r} Q${x + w},${to} ${x + w},${to + r * dir} V${from} Z`;
  return <path d={d} fill={color} />;
}
