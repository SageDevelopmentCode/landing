"use client";

import { useRef, useState, type RefObject } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { LightString, Sleigh, Snowfall } from "./Scenery";
import { BG, CRAFT_LIST, EVENT, type BuddyChoice } from "./data";
import { btnGold } from "./ui";

export function MobileReserveBar({
  price,
  onReserve,
  formRef,
}: {
  price: number;
  onReserve: () => void;
  formRef: RefObject<HTMLDivElement | null>;
}) {
  // Keeps the bar from sitting on top of the form and its pay button.
  const formVisible = useInView(formRef, { margin: "0px 0px -120px 0px" });
  return (
    <motion.div
      className="fixed inset-x-3 bottom-3 z-40 lg:hidden"
      initial={{ y: 120 }}
      animate={{ y: formVisible ? 120 : 0 }}
      transition={{ type: "spring", stiffness: 240, damping: 28 }}
      style={{ pointerEvents: formVisible ? "none" : "auto" }}
    >
      <div className="flex items-center justify-between gap-3 rounded-[24px] border-2 border-white/25 bg-[#0B2A22] py-3 pl-5 pr-3 text-white shadow-[0_20px_40px_-15px_rgba(0,0,0,0.6)]">
        <div className="min-w-0">
          <p className="truncate text-sm font-extrabold">🎅🏽 Santa’s Workshop</p>
          <p className="text-sm font-bold text-white/80">{`${EVENT.shortDate} · $${price} drop-in`}</p>
        </div>
        <button
          type="button"
          onClick={onReserve}
          tabIndex={formVisible ? -1 : undefined}
          className="min-h-11 shrink-0 cursor-pointer rounded-full bg-[#F7C653] px-5 text-base font-extrabold text-[#3A2500] shadow-[0_4px_0_0_#B5821B] active:translate-y-0.5 active:shadow-[0_1px_0_0_#B5821B]"
        >
          Reserve →
        </button>
      </div>
    </motion.div>
  );
}

/** Flies the sleigh in along an arc once `active`; the buddy dances when it lands. */
export function FlyingSleigh({
  buddy,
  active,
  className = "",
}: {
  buddy: BuddyChoice;
  active: boolean;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const [landed, setLanded] = useState(false);
  return (
    <motion.div
      className={className}
      // Same start for everyone so server and client HTML match; reduced motion then jumps straight to landed.
      initial={{ x: "-110vw", y: -60, rotate: -10 }}
      animate={
        reduced
          ? { x: 0, y: 0, rotate: 0 }
          : active
            ? { x: ["-110vw", "-30vw", "0vw"], y: [-60, -90, 0], rotate: [-10, 6, 0] }
            : undefined
      }
      transition={reduced ? { duration: 0 } : { duration: 2.2, ease: "easeOut", times: [0, 0.6, 1] }}
      onAnimationComplete={() => setLanded(true)}
      aria-hidden
    >
      <Sleigh buddy={buddy} dancing={landed && !reduced} className="w-full" />
    </motion.div>
  );
}

export default function SleighFinale({
  buddy,
  price,
  onReserve,
}: {
  buddy: BuddyChoice;
  price: number;
  onReserve: () => void;
}) {
  // Watch the section, not the sleigh: the sleigh starts off-screen, so it can never be "in view" itself.
  const sectionRef = useRef<HTMLElement>(null);
  const arrived = useInView(sectionRef, { once: true, margin: "-140px" });

  return (
    <section ref={sectionRef} className="relative overflow-hidden pb-32 pt-28 text-white lg:pb-32" style={{ backgroundColor: BG.night }}>
      <LightString className="absolute inset-x-0 top-0" wire="#061A15" />
      <Snowfall count={28} />
      <div className="relative mx-auto max-w-4xl px-6 text-center sm:px-10">
        <FlyingSleigh buddy={buddy} active={arrived} className="mx-auto w-72 sm:w-96" />
        <h2 className="sf-display mt-8 text-5xl md:text-7xl">Don&apos;t miss {EVENT.title}.</h2>
        <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-white/90">
          December 11 is one day. Spots are limited. Reserve your child&apos;s spot now and join us for{" "}
          {`${CRAFT_LIST} at Sage Field.`}
        </p>
        <div className="mt-8">
          <button type="button" onClick={onReserve} className={btnGold}>
            {`Reserve Spot · $${price} →`}
          </button>
        </div>
        <p className="sf-hand mt-5 text-2xl text-[#FFD98A]">{`One Friday. $${price}. No commitment.`}</p>
      </div>
    </section>
  );
}
