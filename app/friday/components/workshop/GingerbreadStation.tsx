"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import GingerbreadBuddy, { type BuddyPart } from "./GingerbreadBuddy";
import { FELTS } from "./data";

const PIECES: { part: BuddyPart; label: string }[] = [
  { part: "eyes", label: "Eyes" },
  { part: "smile", label: "Smile" },
  { part: "buttons", label: "Buttons" },
  { part: "icing", label: "Icing" },
];

/** Sew each piece onto a plain felt gingerbread man until he comes to life. */
export default function GingerbreadStation({ done, onDone }: { done: boolean; onDone: () => void }) {
  const [sewn, setSewn] = useState<BuddyPart[]>([]);
  const complete = sewn.length === PIECES.length;

  useEffect(() => {
    if (complete && !done) onDone();
  }, [complete, done, onDone]);

  const toggle = (part: BuddyPart) =>
    setSewn((prev) => (prev.includes(part) ? prev.filter((p) => p !== part) : [...prev, part]));

  return (
    <div className="flex flex-1 flex-col items-center">
      <div className="flex aspect-[300/250] w-full max-w-[320px] items-end justify-center">
        <GingerbreadBuddy felt={FELTS[0]} parts={["stitches", ...sewn]} dancing={complete} className="h-full" />
      </div>
      <div className="mt-auto grid min-h-[104px] w-full max-w-[260px] grid-cols-2 content-end gap-2" role="group" aria-label="Pieces to sew on">
        {PIECES.map(({ part, label }) => {
          const on = sewn.includes(part);
          return (
            <button
              key={part}
              type="button"
              aria-pressed={on}
              aria-label={`Sew on the ${label.toLowerCase()}`}
              onClick={() => toggle(part)}
              className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border-2 text-base font-extrabold transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#A65F2B]/40 ${
                on ? "border-[#85471A] bg-[#85471A] text-white" : "border-dashed border-[#85471A]/60 bg-white text-[#85471A]"
              }`}
            >
              {on ? <Check className="h-4 w-4" strokeWidth={3.5} aria-hidden /> : <span aria-hidden>🧵</span>}
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
