"use client";

import { useEffect, useState } from "react";
import { FRIDAY_PAGE_EVENT_COUNTDOWN_ISO } from "@/shared/marketing/friday-page-event";

type Parts = { days: number; hours: number; mins: number; secs: number };

function remaining(): Parts {
  const diff = Math.max(0, new Date(FRIDAY_PAGE_EVENT_COUNTDOWN_ISO).getTime() - Date.now());
  return {
    days: Math.floor(diff / 86400000),
    hours: Math.floor((diff % 86400000) / 3600000),
    mins: Math.floor((diff % 3600000) / 60000),
    secs: Math.floor((diff % 60000) / 1000),
  };
}

const BAUBLES = ["#C8283C", "#1F6B4F", "#A65F2B", "#2F6F96"];

/** Countdown to drop-off, shown on four hanging ornaments. */
export default function Countdown({ className = "" }: { className?: string }) {
  const [parts, setParts] = useState<Parts | null>(null);

  useEffect(() => {
    const tick = () => setParts(remaining());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);

  const units: [number | undefined, string][] = [
    [parts?.days, "days"],
    [parts?.hours, "hrs"],
    [parts?.mins, "min"],
    [parts?.secs, "sec"],
  ];

  return (
    <div className={className}>
      <p className="sf-hand text-xl text-[var(--sf-soft)]">until the workshop doors open…</p>
      <div className="mt-2 flex gap-3" role="timer" aria-live="off">
        {units.map(([value, label], i) => (
          <div key={label} className="sw-hang flex flex-col items-center" style={{ animationDelay: `${i * -0.8}s` }}>
            <span className="h-2 w-px bg-[var(--sf-ink)]/40" aria-hidden />
            <span className="h-2 w-4 rounded-t-md bg-[#E0AC3B]" aria-hidden />
            <span
              className="sf-display grid h-14 w-14 place-items-center overflow-hidden rounded-full text-2xl text-white shadow-[inset_-6px_-7px_0_rgba(0,0,0,0.16),inset_6px_6px_0_rgba(255,255,255,0.14)] sm:h-16 sm:w-16 sm:text-3xl"
              style={{ backgroundColor: BAUBLES[i] }}
            >
              <span key={value} className="sw-tick tabular-nums">
                {value === undefined ? "--" : String(value).padStart(2, "0")}
              </span>
            </span>
            <span className="mt-1.5 text-sm font-extrabold text-[var(--sf-soft)]">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
