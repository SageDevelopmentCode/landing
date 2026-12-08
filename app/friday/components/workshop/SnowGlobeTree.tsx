"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { WordsReveal } from "@/app/_garden/motion";
import { useReplay } from "../thankful/hooks";
import { BG, snowConfetti } from "./data";
import { WorkshopPill } from "./ui";

/** Ornament hooks on the tree, as percentages of the globe. */
const SLOTS: [number, number][] = [
  [50, 23],
  [37, 38],
  [63, 38],
  [37, 54],
  [63, 54],
  [24, 69.5],
  [50, 70],
  [76, 69.5],
];
const BAUBLES = ["#C8283C", "#F7C653", "#8CCBEA", "#FFB9C3", "#A984D1"];
const IDEAS = [
  { word: "toy train", emoji: "🚂" },
  { word: "teddy bear", emoji: "🧸" },
  { word: "race car", emoji: "🏎️" },
  { word: "robot", emoji: "🤖" },
  { word: "dollhouse", emoji: "🏠" },
  { word: "kite", emoji: "🪁" },
  { word: "paint set", emoji: "🎨" },
  { word: "dinosaur", emoji: "🦕" },
];
const MAX_WORD = 14;

type Hung = { id: number; word: string; emoji: string; slot: number };

export default function SnowGlobeTree() {
  const reduced = useReducedMotion();
  const shake = useReplay(2500);
  const [hung, setHung] = useState<Hung[]>([]);
  const [draft, setDraft] = useState("");
  const nextId = useRef(0);
  const full = hung.length === SLOTS.length;

  useEffect(() => {
    if (full) void snowConfetti({ y: 0.5 });
  }, [full]);

  const hang = (raw: string, emoji: string) => {
    const word = raw.trim().slice(0, MAX_WORD);
    if (!word) return;
    const id = nextId.current++;
    setHung((prev) => {
      const slot = SLOTS.findIndex((_, i) => !prev.some((o) => o.slot === i));
      return slot < 0 ? prev : [...prev, { id, word, emoji, slot }];
    });
  };

  return (
    <section className="relative overflow-hidden py-24 text-white lg:py-28" style={{ backgroundColor: BG.berry }}>
      <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-6 sm:px-10 lg:grid-cols-[0.95fr_1.05fr] lg:px-16">
        <div>
          <WorkshopPill tone="gold">🎄 Trim the tree</WorkshopPill>
          <WordsReveal text="What would you make in the workshop?" className="sf-display mt-5 text-5xl md:text-6xl" />
          <p className="sf-hand mt-3 text-2xl text-[#FFD98A]">pick one (or dream up your own) and hang it on the tree!</p>

          <div className="mt-8 flex flex-wrap gap-2.5">
            {IDEAS.map((idea) => (
              <button
                key={idea.word}
                type="button"
                disabled={full}
                onClick={() => hang(idea.word, idea.emoji)}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-2 border-white/30 bg-white/10 px-4 text-base font-extrabold transition-all duration-200 hover:-translate-y-0.5 hover:border-[#F7C653] hover:bg-white/15 active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#F7C653]/50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <span aria-hidden>{idea.emoji}</span>
                {idea.word}
              </button>
            ))}
          </div>

          <form
            className="mt-5 flex gap-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              hang(draft, "🎁");
              setDraft("");
            }}
          >
            <label htmlFor="sw-idea" className="sr-only">
              Something you would make in the workshop
            </label>
            <input
              id="sw-idea"
              value={draft}
              maxLength={MAX_WORD}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="I’d make a…"
              autoComplete="off"
              disabled={full}
              className="min-w-0 flex-1 rounded-full border-2 border-transparent bg-white px-5 py-3 font-bold text-[var(--sf-ink)] placeholder:text-[var(--sf-ink)]/55 focus:border-[#F7C653] focus:outline-none focus:ring-4 focus:ring-[#F7C653]/40 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={full || !draft.trim()}
              className="shrink-0 cursor-pointer rounded-full bg-[#F7C653] px-6 py-3 font-extrabold text-[#3A2500] shadow-[0_5px_0_0_#B5821B] transition-all hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_1px_0_0_#B5821B] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#F7C653]/50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Hang it
            </button>
          </form>

          <div className="mt-5 flex min-h-11 flex-wrap items-center gap-x-5 gap-y-2">
            <p className="font-bold text-white/90" aria-live="polite">
              {full ? "The star is lit! What a tree." : `${hung.length} of ${SLOTS.length} ornaments hung`}
            </p>
            {hung.length > 0 && (
              <button
                type="button"
                onClick={() => setHung([])}
                className="min-h-11 cursor-pointer font-extrabold underline decoration-[#F7C653] decoration-[3px] underline-offset-4 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/40"
              >
                Start over
              </button>
            )}
          </div>
        </div>

        <div className={`mx-auto w-full max-w-[520px] ${shake.on ? "sw-shaken" : ""}`}>
          <div className="sw-globe-rock">
            <div className="relative aspect-square overflow-hidden rounded-full border-[10px] border-white/35 bg-[linear-gradient(#0F3A4A,#2F7F93_70%)] shadow-[inset_0_0_60px_rgba(255,255,255,0.25),0_30px_60px_-30px_rgba(0,0,0,0.7)]">
              <svg viewBox="0 0 500 500" className="absolute inset-0 h-full w-full" aria-hidden>
                <ellipse cx="250" cy="470" rx="290" ry="86" fill="#fff" />
                <ellipse cx="120" cy="446" rx="120" ry="30" fill="#E4F0F2" />
                <rect x="230" y="392" width="40" height="44" rx="4" fill="#7A4A2C" />
                <path d="M250 246 L394 398 Q372 412 346 400 Q322 414 298 402 Q274 416 250 403 Q226 416 202 402 Q178 414 154 400 Q128 412 106 398 Z" fill="#17513C" />
                <path d="M250 164 L356 298 Q334 312 310 299 Q280 314 250 301 Q220 314 190 299 Q166 312 144 298 Z" fill="#1F6B4F" />
                <path d="M250 84 L324 200 Q300 214 278 202 Q250 215 222 202 Q200 214 176 200 Z" fill="#2C8460" />
                {full && <circle className="sw-glow" cx="250" cy="76" r="62" fill="#FFE9A8" />}
                <path
                  d="M250 42 L260 65 L285 67 L266 84 L272 108 L250 95 L228 108 L234 84 L215 67 L240 65 Z"
                  fill={full ? "#FFD75E" : "#D3DEDD"}
                  stroke={full ? "#E0AC3B" : "#A9BBB9"}
                  strokeWidth="4"
                  strokeLinejoin="round"
                  style={{ transition: "fill 0.5s" }}
                />
              </svg>

              <AnimatePresence>
                {hung.map((item) => {
                  const [x, y] = SLOTS[item.slot];
                  return (
                    <motion.div
                      key={item.id}
                      className="absolute flex flex-col items-center"
                      style={{ left: `${x}%`, top: `${y}%`, x: "-50%" }}
                      initial={reduced ? false : { scale: 0, y: -50, opacity: 0 }}
                      animate={{ scale: 1, y: 0, opacity: 1 }}
                      exit={reduced ? { opacity: 0 } : { y: 160, opacity: 0, rotate: item.slot % 2 ? 120 : -120 }}
                      transition={{ type: "spring", stiffness: 220, damping: 14, opacity: { duration: 0.35 } }}
                    >
                      <span
                        className="grid h-9 w-9 place-items-center rounded-full text-lg shadow-[inset_-3px_-4px_0_rgba(0,0,0,0.15)] sm:h-12 sm:w-12 sm:text-2xl"
                        style={{ backgroundColor: BAUBLES[item.slot % BAUBLES.length] }}
                        aria-hidden
                      >
                        {item.emoji}
                      </span>
                      <span className="-mt-1 max-w-[76px] truncate rounded-md bg-white px-1 text-xs font-extrabold text-[var(--sf-ink)] sm:max-w-[120px] sm:px-1.5 sm:text-sm">
                        {item.word}
                      </span>
                    </motion.div>
                  );
                })}
              </AnimatePresence>

              <div className="pointer-events-none absolute inset-0" aria-hidden>
                {Array.from({ length: 34 }).map((_, i) => (
                  <span
                    key={i}
                    className="sw-flake"
                    style={
                      {
                        "--x": `${(i * 29 + 9) % 94}%`,
                        "--y": `${(i * 41 + 5) % 88}%`,
                        "--s": `${4 + (i % 4) * 2}px`,
                        "--dur": `${3 + (i % 5) * 0.7}s`,
                        "--delay": `${-(i % 7) * 0.6}s`,
                        "--fx": `${(i % 2 ? 1 : -1) * (60 + ((i * 31) % 120))}px`,
                        "--fy": `${-40 - ((i * 23) % 130)}px`,
                      } as React.CSSProperties
                    }
                  />
                ))}
                <span className="absolute left-[11%] top-[17%] h-[26%] w-[8%] rotate-[28deg] rounded-full bg-white/40" />
              </div>
            </div>
            <div className="relative mx-auto -mt-7 w-[74%]">
              <div className="h-7 rounded-t-[20px] bg-[#F7C653]" aria-hidden />
              <div className="sw-wood grid place-items-center rounded-b-[26px] py-4">
                <button
                  type="button"
                  onClick={shake.play}
                  className="min-h-11 cursor-pointer rounded-full bg-white px-6 text-base font-extrabold text-[#8E1628] shadow-[0_4px_0_0_rgba(0,0,0,0.3)] transition-all hover:-translate-y-0.5 active:translate-y-1 active:shadow-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/60"
                >
                  ❄️ Shake the globe
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
