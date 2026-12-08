"use client";

import { useCallback, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Reveal, WordsReveal } from "@/app/_garden/motion";
import GingerbreadStation from "./GingerbreadStation";
import OrnamentStation from "./OrnamentStation";
import SlimeStation from "./SlimeStation";
import { ADDRESS, BG, CRAFTS, EVENT, MAPS_URL, snowConfetti, type CraftId } from "./data";
import { Present, WorkshopPill, btnBerry } from "./ui";

const HOW_TO: Record<CraftId, string> = {
  slime: "grab it and stretch it!",
  ornament: "pick a paint, then tap!",
  gingerbread: "sew him to life!",
};
const GAMES = { slime: SlimeStation, ornament: OrnamentStation, gingerbread: GingerbreadStation };

function Gear({ running, className = "" }: { running: boolean; className?: string }) {
  return (
    <svg viewBox="-50 -50 100 100" className={`sw-gear ${className}`} data-running={running} aria-hidden>
      {[0, 45, 90, 135].map((a) => (
        <rect key={a} x="-9" y="-48" width="18" height="96" rx="5" fill="#E0AC3B" transform={`rotate(${a})`} />
      ))}
      <circle r="35" fill="#F7C653" />
      <circle r="13" fill="#7A4A2C" />
    </svg>
  );
}

/** Each finished craft sends its present down the line. */
function ConveyorBelt({ finished }: { finished: CraftId[] }) {
  const reduced = useReducedMotion();
  const running = finished.length > 0;
  return (
    <div className="relative mx-auto mt-10 max-w-4xl" aria-hidden>
      <div className="relative flex h-24 items-end overflow-hidden px-6 sm:h-28">
        {finished.map((id, i) => {
          const craft = CRAFTS.find((c) => c.id === id)!;
          return (
            <motion.div
              key={id}
              className="absolute bottom-0 w-20 sm:w-24"
              initial={reduced ? false : { left: "-20%" }}
              animate={{ left: `${[70, 44, 18][i]}%` }}
              transition={{ duration: 1.8, ease: "easeOut" }}
            >
              <Present color={craft.color} ribbon={id === "ornament" ? "#FFD3D9" : "#F7C653"} className="w-full" />
            </motion.div>
          );
        })}
      </div>
      {/* A new key per present replays the belt and gears for one delivery. */}
      <div key={`belt-${finished.length}`} className="sw-belt h-7 rounded-full border-4 border-[#2A332F]" data-running={running} />
      <Gear key={`left-${finished.length}`} running={running} className="absolute -bottom-7 left-4 h-16 w-16" />
      <Gear key={`right-${finished.length}`} running={running} className="absolute -bottom-7 right-4 h-16 w-16" />
    </div>
  );
}

export default function CraftStations({ price, onReserve }: { price: number; onReserve: () => void }) {
  const [finished, setFinished] = useState<CraftId[]>([]);
  const all = finished.length === CRAFTS.length;

  const finish = useCallback((id: CraftId) => {
    setFinished((prev) => (prev.includes(id) ? prev : [...prev, id]));
    void snowConfetti({ y: 0.65 });
  }, []);
  const finishSlime = useCallback(() => finish("slime"), [finish]);
  const finishOrnament = useCallback(() => finish("ornament"), [finish]);
  const finishGingerbread = useCallback(() => finish("gingerbread"), [finish]);
  const onDone = { slime: finishSlime, ornament: finishOrnament, gingerbread: finishGingerbread };

  const shift = [
    { term: "Drop-off", value: EVENT.dropOff },
    { term: "Pick-up", value: EVENT.pickUp },
    { term: "Entry", value: `$${price} per child` },
    { term: "Ages", value: EVENT.ages },
  ];

  return (
    <section id="what-we-do" className="scroll-mt-20 py-24 lg:py-28" style={{ backgroundColor: BG.blush }}>
      <div className="mx-auto max-w-7xl px-4 sm:px-10 lg:px-16">
        <div className="mx-auto max-w-3xl text-center">
          <WorkshopPill>🎅🏽 This Friday’s Theme</WorkshopPill>
          <WordsReveal text="Three Crafts. Five Merry Hours." className="sf-display mt-5 text-5xl text-[var(--sf-ink)] md:text-7xl" />
          <p className="sf-hand mt-3 text-2xl text-[#8E1628] sm:text-3xl">elves in training: give each one a try!</p>
        </div>

        <div className="sw-wood mt-14 rounded-[40px] p-3 pt-10 shadow-[inset_0_10px_0_rgba(255,255,255,0.1),0_14px_0_0_#5C3519,0_50px_60px_-40px_rgba(60,30,10,0.7)] sm:p-8 sm:pt-12">
          <Reveal className="grid grid-cols-1 gap-x-6 gap-y-12 lg:grid-cols-3" stagger={0.12} y={50}>
            {CRAFTS.map((craft) => {
              const Game = GAMES[craft.id];
              const isDone = finished.includes(craft.id);
              return (
                <article key={craft.id} className="relative flex flex-col rounded-[30px] bg-white p-3 pt-9 sm:p-4 sm:pt-9 text-center">
                  <span
                    className="sf-display absolute -top-5 left-1/2 -translate-x-1/2 -rotate-1 whitespace-nowrap rounded-xl px-5 py-2 text-lg text-white shadow-[0_4px_0_0_rgba(0,0,0,0.25)]"
                    style={{ backgroundColor: craft.color }}
                  >
                    {craft.station}
                  </span>
                  <div className="relative flex flex-1 flex-col rounded-[22px] px-2 pb-5 pt-3 sm:px-3" style={{ backgroundColor: craft.tint }}>
                    <p className="sf-hand text-xl" style={{ color: craft.color }}>
                      {HOW_TO[craft.id]}
                    </p>
                    <Game done={isDone} onDone={onDone[craft.id]} />
                    {isDone && (
                      <span
                        className="sw-stamp sf-display pointer-events-none absolute -right-2 top-8 grid h-20 w-20 place-items-center rounded-full border-[3px] border-dashed border-white/80 text-sm leading-none text-white shadow-lg"
                        style={{ backgroundColor: craft.color }}
                        aria-hidden
                      >
                        Elf
                        <br />
                        approved
                      </span>
                    )}
                  </div>
                  <h3 className="sf-display mt-5 text-2xl text-[var(--sf-ink)]">{craft.title}</h3>
                  <p className="mx-auto mb-3 mt-2 max-w-[19rem] leading-relaxed lg:min-h-[3.3rem] text-[var(--sf-soft)]">{craft.desc}</p>
                </article>
              );
            })}
          </Reveal>
        </div>

        <ConveyorBelt finished={finished} />
        <p className="sf-display mt-12 text-center text-2xl text-[var(--sf-ink)]" aria-live="polite">
          {all ? "All three wrapped! You’re an official elf. 🎉" : `${finished.length} of ${CRAFTS.length} crafts wrapped`}
        </p>

        <div className="mt-20 grid items-center gap-12 lg:grid-cols-[1fr_420px]">
          <Reveal className="text-center lg:text-left">
            <p className="sf-display text-4xl leading-tight text-[var(--sf-ink)] md:text-5xl">
              All activities included.
              <br />
              <span className="text-[#C8283C]">No enrollment required.</span>
            </p>
            <p className="mt-4 text-lg leading-relaxed text-[var(--sf-soft)]">
              A one-time drop-in for ages {EVENT.ages}. Spots are limited.
            </p>
            <div className="mt-7">
              <button type="button" onClick={onReserve} className={btnBerry}>
                Join the Workshop →
              </button>
            </div>
          </Reveal>

          <div
            className="relative mx-auto w-full max-w-[420px] rounded-[28px] bg-[#fffdf8] p-7 pt-9 shadow-[0_30px_60px_-35px_rgba(142,22,40,0.6)] transition-transform duration-300 hover:!rotate-0"
            style={{ rotate: "1.5deg" }}
          >
            <span className="absolute -top-3 left-1/2 h-7 w-24 -translate-x-1/2 -rotate-2 rounded-sm bg-[#1F6B4F]" aria-hidden />
            <p className="sf-hand text-center text-3xl text-[#8E1628]">The elf shift</p>
            <p className="mt-1 text-center text-sm font-extrabold text-[var(--sf-soft)]">{EVENT.weekdayDate}</p>
            <dl className="mt-5 space-y-2.5">
              {shift.map((row) => (
                <div key={row.term} className="flex items-baseline gap-2">
                  <dt className="font-extrabold text-[var(--sf-ink)]">{row.term}</dt>
                  <span className="mb-1 flex-1 border-b-2 border-dotted border-[var(--sf-ink)]/20" aria-hidden />
                  <dd className="sf-display text-lg text-[#A81D31]">{row.value}</dd>
                </div>
              ))}
              <div className="pt-2">
                <dt className="font-extrabold text-[var(--sf-ink)]">Where</dt>
                <dd className="mt-0.5">
                  <a
                    href={MAPS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-[#17513C] underline decoration-[#F7C653] decoration-[3px] underline-offset-4 hover:decoration-[#C8283C]"
                  >
                    {ADDRESS} ↗
                  </a>
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
