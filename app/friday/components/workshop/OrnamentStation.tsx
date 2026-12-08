"use client";

import { useEffect, useId, useState } from "react";

const PAINTS = [
  { name: "Berry red", color: "#D93248" },
  { name: "Evergreen", color: "#2C8460" },
  { name: "Star gold", color: "#F7C653" },
  { name: "Frosty blue", color: "#8CCBEA" },
  { name: "Sugarplum", color: "#A984D1" },
];

/** Painted bands from top to bottom (later shapes sit on top of earlier ones). */
const ZONES = [
  { name: "top", d: "M40 30 H260 V124 H40 Z" },
  { name: "bottom", d: "M40 154 H260 V250 H40 Z" },
  { name: "middle band", d: "M40 100 L62 118 L84 100 L106 118 L128 100 L150 118 L172 100 L194 118 L216 100 L238 118 L260 100 V178 L238 160 L216 178 L194 160 L172 178 L150 160 L128 178 L106 160 L84 178 L62 160 L40 178 Z" },
  { name: "star", d: "M150 108 L159 128 L181 130 L164 145 L169 167 L150 155 L131 167 L136 145 L119 130 L141 128 Z" },
];
const BLANKS = ["#FFFFFF", "#FFFFFF", "#EFF4F2", "#FFFFFF"];

/** Pick a paint, then tap (or brush across) the ornament. */
export default function OrnamentStation({ done, onDone }: { done: boolean; onDone: () => void }) {
  const clip = `sw-orn${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [paint, setPaint] = useState(0);
  const [zones, setZones] = useState<(string | null)[]>(() => ZONES.map(() => null));
  const painted = zones.every(Boolean);

  useEffect(() => {
    if (painted && !done) onDone();
  }, [painted, done, onDone]);

  const brush = (i: number) => setZones((prev) => prev.map((color, j) => (j === i ? PAINTS[paint].color : color)));

  return (
    <div className="flex flex-1 flex-col items-center">
      <svg viewBox="0 0 300 250" className="w-full max-w-[320px] select-none overflow-visible" role="group" aria-label="Ornament to paint">
        <defs>
          <clipPath id={clip}>
            <circle cx="150" cy="138" r="90" />
          </clipPath>
        </defs>
        <path d="M150 2 V32" stroke="#17513C" strokeWidth="3" aria-hidden />
        <circle cx="150" cy="30" r="9" fill="none" stroke="#D9A02F" strokeWidth="5" aria-hidden />
        <rect x="131" y="37" width="38" height="18" rx="5" fill="#F7C653" aria-hidden />
        <circle cx="150" cy="138" r="95" fill="#17513C" aria-hidden />
        <g clipPath={`url(#${clip})`}>
          {ZONES.map((zone, i) => (
            <path
              key={zone.name}
              d={zone.d}
              role="button"
              tabIndex={0}
              aria-label={`Paint the ${zone.name} ${PAINTS[paint].name.toLowerCase()}`}
              className="sw-zone"
              fill={zones[i] ?? BLANKS[i]}
              stroke={zones[i] ? "#fff" : "#8FB5A3"}
              strokeWidth="3"
              strokeDasharray={zones[i] ? undefined : "7 6"}
              strokeLinejoin="round"
              onClick={() => brush(i)}
              onPointerEnter={(e) => {
                if (e.buttons === 1) brush(i);
              }}
              onPointerDown={(e) => e.currentTarget.releasePointerCapture?.(e.pointerId)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" && e.key !== " ") return;
                e.preventDefault();
                brush(i);
              }}
            />
          ))}
          <path d="M72 190 Q150 262 232 178 V260 H72 Z" fill="#000" opacity="0.07" pointerEvents="none" />
        </g>
        <path d="M86 108 Q98 74 130 64" fill="none" stroke="#fff" strokeWidth="11" strokeLinecap="round" opacity="0.75" pointerEvents="none" />
        {done && (
          <g fill="#FFF3C4" stroke="#E0AC3B" strokeWidth="1.5" pointerEvents="none" aria-hidden>
            {[
              [92, 86],
              [206, 84],
              [228, 150],
              [80, 158],
              [196, 206],
              [112, 208],
            ].map(([x, y], i) => (
              <g key={x} transform={`translate(${x} ${y})`}>
                <path className="sw-sparkle" style={{ animationDelay: `${i * -0.3}s` }} d="M0 -10 L3 -3 L10 0 L3 3 L0 10 L-3 3 L-10 0 L-3 -3 Z" />
              </g>
            ))}
          </g>
        )}
      </svg>

      <div className="mt-auto flex min-h-[104px] flex-col items-center justify-end gap-2">
        <p className="text-sm font-extrabold text-[#17513C]">{PAINTS[paint].name}</p>
        <div className="flex gap-1 rounded-full bg-[#E9C9A2] p-2 sm:gap-2" role="group" aria-label="Paint colors">
          {PAINTS.map((option, i) => (
            <button
              key={option.name}
              type="button"
              aria-pressed={paint === i}
              aria-label={option.name}
              onClick={() => setPaint(i)}
              className={`h-11 w-11 cursor-pointer max-[359px]:h-9 max-[359px]:w-9 rounded-full border-4 transition-transform duration-200 hover:scale-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#17513C]/50 ${
                paint === i ? "-translate-y-1 border-[var(--sf-ink)]" : "border-white/80"
              }`}
              style={{ backgroundColor: option.color }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
