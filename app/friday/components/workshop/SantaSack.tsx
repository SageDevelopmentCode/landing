"use client";

import { useEffect, useRef, useState } from "react";
import { Backpack, Check, Droplets, Footprints, Gift, Sandwich, Shirt, SprayCan, Sun, type LucideIcon } from "lucide-react";
import { Reveal, WordsReveal } from "@/app/_garden/motion";
import { BG, EVENT, snowConfetti } from "./data";
import { Present, WorkshopPill } from "./ui";

const PACKING_LIST: { icon: LucideIcon; item: string }[] = [
  { icon: Footprints, item: "Closed-toe shoes" },
  { icon: Sun, item: "Sun hat or cap" },
  { icon: SprayCan, item: "Sunscreen (applied before drop-off)" },
  { icon: Droplets, item: "Water bottle, labeled" },
  { icon: Sandwich, item: "Snack + lunch from home" },
  { icon: Shirt, item: "Old clothes for outdoor play" },
  { icon: Backpack, item: "Small backpack for paintings & creations" },
  { icon: Gift, item: "Optional Santa hat or holiday colors" },
];

/** Where each item's present lands: left %, top %, width %, tilt, colors (back row first). */
const PRESENTS: [number, number, number, number, string, string][] = [
  [22, 13, 24, -14, "#1F6B4F", "#F7C653"],
  [54, 11, 24, 12, "#2F6F96", "#FFFFFF"],
  [38, 2, 25, 3, "#C8283C", "#F7C653"],
  [12, 25, 22, -20, "#F7C653", "#C8283C"],
  [66, 24, 22, 18, "#FFB9C3", "#C8283C"],
  [29, 22, 24, -5, "#A984D1", "#FFFFFF"],
  [48, 22, 24, 8, "#5FAE84", "#C8283C"],
  [39, 14, 22, -3, "#FFFFFF", "#C8283C"],
];

function Sack({ packed }: { packed: Set<number> }) {
  return (
    <div className="relative aspect-[340/360] w-full" aria-hidden>
      <svg viewBox="0 0 340 360" className="absolute inset-0 h-full w-full">
        <ellipse cx="170" cy="342" rx="138" ry="14" fill="#123C31" opacity="0.14" />
        <ellipse cx="170" cy="140" rx="112" ry="26" fill="#5E0E1B" />
      </svg>
      {PRESENTS.map(([left, top, width, tilt, color, ribbon], i) =>
        packed.has(i) ? (
          <div key={i} className="sw-drop absolute" style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, "--r": `${tilt}deg` } as React.CSSProperties}>
            <Present color={color} ribbon={ribbon} className="w-full" />
          </div>
        ) : null,
      )}
      <svg viewBox="0 0 340 360" className="absolute inset-0 h-full w-full">
        <path d="M60 140 C20 200 2 336 72 344 H268 C338 336 320 200 280 140 C240 170 100 170 60 140 Z" fill="#C8283C" />
        <path d="M92 184 C70 230 66 290 84 324 M250 186 C272 232 274 290 258 324 M130 178 C122 200 120 222 124 240" fill="none" stroke="#8E1628" strokeWidth="6" strokeLinecap="round" opacity="0.55" />
        <path d="M58 138 C100 168 240 168 282 138" fill="none" stroke="#fff" strokeWidth="24" strokeLinecap="round" />
        <path d="M170 212 l12 25 28 3 -21 19 6 28 -25 -14 -25 14 6 -28 -21 -19 28 -3 Z" fill="#F7C653" />
      </svg>
    </div>
  );
}

export default function SantaSack() {
  const [packed, setPacked] = useState<Set<number>>(new Set());
  const total = PACKING_LIST.length;
  const allPacked = packed.size === total;

  const toggle = (index: number) =>
    setPacked((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });

  // Celebrate the moment the last present lands.
  const wasAllPacked = useRef(false);
  useEffect(() => {
    if (allPacked && !wasAllPacked.current) void snowConfetti({ y: 0.7 });
    wasAllPacked.current = allPacked;
  }, [allPacked]);

  return (
    <section className="py-24 lg:py-28" style={{ backgroundColor: BG.snow }}>
      <div className="mx-auto max-w-7xl px-6 sm:px-10 lg:px-16">
        <div className="grid items-center gap-12 lg:grid-cols-[380px_1fr] lg:gap-16">
          <div className="text-center lg:order-2 lg:text-left">
            <WorkshopPill tone="pine">🎒 Packing List</WorkshopPill>
            <WordsReveal text="Pack the Sack" className="sf-display mt-5 text-5xl text-[var(--sf-ink)] md:text-7xl" />
            <p className="mt-4 text-lg leading-relaxed text-[var(--sf-soft)]">
              Tap each item to check it off. Don&apos;t forget anything for {EVENT.title}!
            </p>
            <Reveal className="mt-8 grid gap-3 text-left sm:grid-cols-2" stagger={0.05} y={30}>
              {PACKING_LIST.map(({ icon: Icon, item }, i) => {
                const isPacked = packed.has(i);
                // Reveal (GSAP) animates this plain wrapper; the button keeps its CSS transitions.
                return (
                  <div key={item} className="h-full">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={isPacked}
                      onClick={() => toggle(i)}
                      className={`flex h-full w-full cursor-pointer items-center gap-4 rounded-[22px] border-2 p-3.5 text-left font-extrabold transition-all duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1F6B4F]/35 ${
                        isPacked
                          ? "border-[#1F6B4F] bg-[#D6EEDF] text-[#17513C]"
                          : "border-[var(--sf-ink)]/10 bg-white text-[var(--sf-ink)] hover:-translate-y-0.5 hover:border-[#C8283C]/50"
                      }`}
                    >
                      <span
                        className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl transition-all duration-300 ${
                          isPacked ? "-rotate-6 bg-[#1F6B4F] text-white" : "bg-[#FFDDE1] text-[#A81D31]"
                        }`}
                        aria-hidden
                      >
                        {isPacked ? <Check className="h-6 w-6" strokeWidth={3.5} /> : <Icon className="h-6 w-6" />}
                      </span>
                      <span className={isPacked ? "line-through decoration-2 decoration-[#1F6B4F]/60" : ""}>{item}</span>
                    </button>
                  </div>
                );
              })}
            </Reveal>
          </div>

          <div className="mx-auto w-full max-w-[340px] text-center lg:order-1">
            <Sack packed={packed} />
            <p className="sf-display mt-4 text-3xl text-[var(--sf-ink)]" aria-live="polite">
              {packed.size} / {total} packed
            </p>
            <p className="sf-hand mt-1 text-2xl text-[#8E1628]">{allPacked ? "All packed! See you Friday." : "fill it to the brim!"}</p>
          </div>
        </div>

        <p className="mx-auto mt-14 w-fit rounded-[28px] bg-[#123C31] px-6 py-3 text-center font-bold text-white">
          Questions? Text or call us:{" "}
          <a href="tel:+15126775872" className="whitespace-nowrap text-[#F7C653] underline underline-offset-4">
            (512) 677-5872
          </a>
        </p>
      </div>
    </section>
  );
}
